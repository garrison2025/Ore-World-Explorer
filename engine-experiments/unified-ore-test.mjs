import fs from 'node:fs';
import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
import {observedVeinSegments} from './vein-segments.mjs';
const browser=await chromium.launch({executablePath:process.env.CHROME,headless:true,args:['--no-sandbox']});
try{
 const ctx=await browser.newContext(),page=await ctx.newPage();
 const external=[];
 ctx.on('request',r=>{if(!r.url().startsWith('http://127.0.0.1:8765/'))external.push(r.url());});
 let blocked=false;
 await ctx.route('**/*',route=>blocked&&!route.request().url().startsWith('http://127.0.0.1:8765/')?route.abort():route.continue());
 await page.goto('http://127.0.0.1:8765/');
 await page.setContent('<input type="file" id="jar">');
 await page.locator('#jar').setInputFiles(process.env.JAR_PATH);
 const pin=JSON.parse(fs.readFileSync('results/pin.json','utf8'));
 const version=process.env.VERSION,seed=process.env.SEED;
 const specs={
  iron:{dimension:'overworld',range:'50,99,54,103'},
  pan:{dimension:'overworld',range:'51,99,55,103'},
  copper:{dimension:'overworld',range:'-65,60,-61,64'},
  nether:{dimension:'nether',range:'-2,-2,2,2'}
 };
 const truth=Object.fromEntries(Object.keys(specs).map(k=>[k,JSON.parse(fs.readFileSync('results/'+k+'/prediction.json','utf8'))]));
 const sorted=a=>a.map(p=>JSON.stringify(p)).sort();
 const start=()=>page.evaluate(()=>{window.w?.terminate();window.w=new Worker('/engine-experiments/unified-ore-worker.mjs',{type:'module'});});
 const run=(id,name,source,opts={})=>page.evaluate(({id,pin,seed,version,spec,source,opts})=>new Promise(resolve=>{
   const w=window.w,t=performance.now(),partials=[];
   const timer=setTimeout(()=>finish({type:'error',error:'timeout'}),120000);
   function finish(r){clearTimeout(timer);w.onmessage=null;w.onerror=null;resolve({...r,wallMs:Math.round(performance.now()-t),partials});}
   w.onerror=e=>finish({type:'error',error:e.message});
   w.onmessage=e=>{const m=e.data;if(m.id!==id)return;
     if(m.type==='data-progress')return;
     if(m.type==='partial'){partials.push(m);if(opts.cancel&&partials.length===1)w.postMessage({type:'cancel',id});}
     else finish(m);
   };
   const file=source==='local'?(opts.bad?new File(['invalid'],'bad.jar'):document.querySelector('#jar').files[0]):null;
   w.postMessage({id,type:'query',seed,version,pin,source,file,...spec});
 }),{id,pin,seed,version,spec:specs[name],source,opts});
 const rows=[];
 function check(name,r,stage,source,hits){
   assert.equal(r.type,'complete',r.error);
   const ref=truth[name];
   assert.deepEqual(sorted(r.points),sorted(ref.points),'ore parity');
   assert.deepEqual(sorted(r.veinPoints),sorted(ref.veinPoints),'vein parity');
   assert.deepEqual(sorted(r.partials.flatMap(p=>p.points)),sorted(ref.points),'partial ore parity');
   assert.deepEqual(sorted(r.partials.flatMap(p=>p.veinPoints)),sorted(ref.veinPoints),'partial vein parity');
   assert.equal(r.partials.length,25);
   assert.deepEqual(r.partials.map(p=>p.completedChunks),Array.from({length:25},(_,i)=>i+1));
   assert.ok(r.partials.every(p=>p.totalChunks===25));
   const segments=specs[name].dimension==='overworld'?observedVeinSegments(ref.veinPoints,ref.range.split(',').map(Number)):[];
   assert.deepEqual(r.segments,segments,'segment parity');
   assert.equal(r.delivery,source);
   if(hits!==undefined)assert.equal(r.hits,hits);
   const row={version,name,stage,source,wallMs:r.wallMs,firstMs:r.firstMs,hits:r.hits,reused:r.reused,points:r.points.length,veinPoints:r.veinPoints.length,segments:r.segments.length,parity:true};
   rows.push(row);console.log('UNIFIED_REPORT',JSON.stringify(row));
 }
 await start();
 blocked=true;let before=external.length;
 const miss=await run('miss','iron','cache-only');assert.equal(miss.type,'error');assert.match(miss.error,/cache unavailable/i);
 check('iron',await run('local','iron','local'),'local','local',0);
 check('iron',await run('repeat','iron','cache-only'),'repeat','session',25);
 check('pan',await run('pan','pan','cache-only'),'pan','session',20);
 check('iron',await run('back','iron','cache-only'),'back','session',25);
 check('copper',await run('copper','copper','cache-only'),'copper','session',0);
 check('nether',await run('nether','nether','cache-only'),'dimension-switch','cache',0);
 assert.equal(external.length,before,'unexpected external request');
 // Same-world invalid local input must not bypass verification through session reuse.
 const bad=await run('bad','nether','local',{bad:true});assert.equal(bad.type,'error');assert.match(bad.error,/does not match/i);
 check('iron',await run('recovery','iron','cache-only'),'recovery','cache',0);
 // Clear actual IndexedDB, then test cold direct official source and fresh cache-only restart.
 await page.evaluate(()=>new Promise((resolve,reject)=>{
  window.w.terminate();window.w=null;
  const q=indexedDB.deleteDatabase('ore-world-pinned-data-e32');q.onsuccess=()=>resolve();q.onerror=()=>reject(q.error);q.onblocked=()=>reject(Error('DB blocked'));
 }));
 await start();blocked=false;before=external.length;
 check('copper',await run('official','copper','official'),'official-cold','official',0);
 const officialRequests=external.length-before;assert.ok(officialRequests>0);
 await start();blocked=true;before=external.length;
 check('copper',await run('cached','copper','cache-only'),'cache-restart','cache',0);
 assert.equal(external.length,before);
 console.log('UNIFIED_SUMMARY',JSON.stringify({version,queries:rows.length,officialRequests,localCacheExternalRequests:0,cacheMissRejected:true,badJarRejected:true,parity:true}));
 fs.writeFileSync('results/unified.json',JSON.stringify(rows,null,2));
}finally{await browser.close();}
