import fs from 'node:fs';
import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
const browser=await chromium.launch({executablePath:process.env.CHROME,headless:true,args:['--no-sandbox']});
try{
 const ctx=await browser.newContext(),page=await ctx.newPage();
 const external=[];
 ctx.on('request',r=>{if(!r.url().startsWith('http://127.0.0.1:8765/'))external.push(r.url());});
 await ctx.route('**/*',route=>route.request().url().startsWith('http://127.0.0.1:8765/')?route.continue():route.abort());
 await page.goto('http://127.0.0.1:8765/');
 await page.setContent('<input type="file" id="jar">');
 await page.locator('#jar').setInputFiles(process.env.JAR_PATH);
 await page.evaluate(()=>{window.w=new Worker('/engine-experiments/world-query-worker.mjs',{type:'module'});});
 const pin=JSON.parse(fs.readFileSync('results/pin.json','utf8'));
 const truth=Object.fromEntries(['overworld','nether'].map(d=>[d,JSON.parse(fs.readFileSync('results/'+d+'/world-query.json','utf8'))]));
 const run=(id,dimension,source,invalid=false)=>page.evaluate(({id,dimension,source,q,pin,invalid})=>new Promise(resolve=>{
   const w=window.w,t=performance.now(),partials=[];
   const timer=setTimeout(()=>finish({type:'error',error:'timeout'}),120000);
   function finish(r){clearTimeout(timer);w.onmessage=null;w.onerror=null;resolve({...r,wallMs:Math.round(performance.now()-t),partials});}
   w.onerror=e=>finish({type:'error',error:e.message});
   w.onmessage=e=>{const m=e.data;if(m.id!==id)return;if(m.type==='data-progress')return;if(m.type==='partial')partials.push(m);else finish(m);};
   w.postMessage({id,seed:q.seed,dimension,version:q.version,pin,source,range:q.range,y:invalid?9999:q.y,file:source==='local'?document.querySelector('#jar').files[0]:null});
 }),{id,dimension,source,q:truth[dimension],pin,invalid});
 const rows=[];
 function check(d,r,source){
  assert.equal(r.type,'complete',r.error);assert.equal(r.source,source);
  assert.deepEqual(r.points,truth[d].points);assert.deepEqual(r.starts,truth[d].starts);
  assert.deepEqual(r.partials.flatMap(x=>x.points),r.points);assert.deepEqual(r.partials.flatMap(x=>x.starts),r.starts);
  assert.equal(r.partials.length,25);
  assert.deepEqual(r.partials.map(x=>x.done),Array.from({length:25},(_,i)=>i+1));
  assert.equal(r.biomeSemantics,truth[d].biomeSemantics);assert.equal(r.structureSemantics,truth[d].structureSemantics);
  const row={version:pin.version,dimension:d,source,points:r.points.length,starts:r.starts.length,wallMs:r.wallMs,parity:true};
  rows.push(row);console.log('WORLD_BROWSER_REPORT',JSON.stringify(row));
 }
 check('overworld',await run('local','overworld','local'),'local');
 check('overworld',await run('repeat','overworld','cache-only'),'session');
 check('nether',await run('nether','nether','cache-only'),'cache');
 const invalid=await run('bad-y','nether','cache-only',true);assert.equal(invalid.type,'error');assert.equal(invalid.partials.length,0);
 check('overworld',await run('recovery','overworld','cache-only'),'cache');
 assert.equal(external.length,0);
 console.log('WORLD_BROWSER_SUMMARY',JSON.stringify({version:pin.version,queries:rows.length,parity:true,externalRequests:0,invalidYRejected:true}));
 fs.writeFileSync('results/world-browser.json',JSON.stringify(rows,null,2));
}finally{await browser.close();}
