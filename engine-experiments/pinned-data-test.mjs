import fs from 'node:fs';
import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
const browser=await chromium.launch({executablePath:process.env.CHROME,headless:true,args:['--no-sandbox']});
try{
 const ctx=await browser.newContext(),page=await ctx.newPage();
 const external=[];
 ctx.on('request',r=>{if(!r.url().startsWith('http://127.0.0.1:8765/'))external.push(r.url());});
 await page.goto('http://127.0.0.1:8765/');
 await page.setContent('<input type="file" id="jar">');
 await page.locator('#jar').setInputFiles(process.env.JAR_PATH);
 const pin=JSON.parse(fs.readFileSync('results/pin.json','utf8'));
 const version=process.env.VERSION,seed=process.env.SEED,range=process.env.RANGE;
 const expected=JSON.parse(fs.readFileSync('results/browser-node/overworld/prediction.json','utf8')).points.map(p=>JSON.stringify(p)).sort();
 // Load worker module graph while local server reachable, then block ONLY external HTTP.
 // Offline scenario deliberately preserves local static files (as a service worker would).
 let blocked=false;
 await ctx.route('**/*',route=>{
   if(blocked&&!route.request().url().startsWith('http://127.0.0.1:8765/'))return route.abort();
   return route.continue();
 });
 const run=async(source,clear=false,bad=false)=>page.evaluate(({source,clear,bad,pin,version,seed,range})=>new Promise(resolve=>{
   const w=new Worker('/engine-experiments/pinned-data-worker.mjs',{type:'module'}),t=performance.now();
   const timer=setTimeout(()=>finish({ok:false,error:'timeout'}),120000);
   function finish(r){clearTimeout(timer);w.terminate();resolve({...r,wallMs:Math.round(performance.now()-t)});}
   w.onmessage=e=>finish(e.data);w.onerror=e=>finish({ok:false,error:e.message});
   const file=source==='local'?(bad?new File(['invalid'],'bad.jar'):document.querySelector('#jar').files[0]):null;
   w.postMessage({seed,range,version,dimension:'overworld',source,clear,file,pin});
 }),{source,clear,bad,pin,version,seed,range});
 const check=(stage,r,source)=>{
   assert.ok(r.ok,r.error);assert.equal(r.delivery,source);
   assert.deepEqual(r.points.map(p=>JSON.stringify(p)).sort(),expected);
   console.log('PINNED_DATA_REPORT',JSON.stringify({stage,version,source:r.delivery,dataMs:r.dataMs,wallMs:r.wallMs,bytes:r.bytes,points:r.points.length,parity:true}));
 };
 assert.ok((await run('cache-only',true)).ok);
 blocked=true;let before=external.length;
 let miss=await run('cache-only');assert.equal(miss.ok,false);assert.match(miss.error,/cache unavailable/i);assert.equal(external.length,before);
 let bad=await run('local',false,true);assert.equal(bad.ok,false);assert.match(bad.error,/does not match/i);
 check('local-no-external',await run('local'),'local');
 check('cache-no-external',await run('cache-only'),'cache');
 assert.equal(external.length,before,'local/cache made external request');
 assert.ok((await run('cache-only',true)).ok);
 blocked=false;before=external.length;
 check('official-cold',await run('official'),'official');
 const officialRequests=external.length-before;assert.ok(officialRequests>0);
 blocked=true;before=external.length;
 check('official-cached-no-external',await run('official'),'cache');
 assert.equal(external.length,before,'cached official attempted network');
 console.log('PINNED_DATA_SUMMARY',JSON.stringify({version,officialRequests,externalRequestsLocalOrCache:0,cacheMissRejected:true,badJarRejected:true,parity:true,scope:'external HTTP blocked while static local code served; not full offline PWA or legal approval'}));
}finally{await browser.close();}
