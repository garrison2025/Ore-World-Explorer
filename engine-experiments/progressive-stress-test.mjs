import fs from 'node:fs';
import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
const browser=await chromium.launch({executablePath:process.env.CHROME,headless:true,args:['--no-sandbox']});
try{
 const page=await browser.newPage();await page.goto('http://127.0.0.1:8765/');
 await page.evaluate(()=>{window.w=new Worker('/engine-experiments/progressive-browser-worker.mjs',{type:'module'});});
 const specs=JSON.parse(fs.readFileSync('results/specs.json','utf8'));
 const truth=specs.map((s,i)=>JSON.parse(fs.readFileSync('results/ref-'+i+'/prediction.json','utf8')).points.map(p=>JSON.stringify(p)).sort());
 const run=(id,p)=>page.evaluate(({id,p})=>new Promise(resolve=>{
   let parts=[];const t=performance.now(),w=window.w;
   const timer=setTimeout(()=>finish({type:'error',error:'timeout'}),120000);
   function finish(m){clearTimeout(timer);w.onmessage=null;w.onerror=null;resolve({...m,wallMs:Math.round(performance.now()-t),partials:parts});}
   w.onerror=e=>finish({type:'error',error:e.message});
   w.onmessage=e=>{const m=e.data;if(m.id!==id)return;if(m.type==='partial')parts.push(m);else finish(m);};
   w.postMessage({...p,id,type:'query'});
 }),{id,p});
 const rows=[];
 let prev=null;
 for(let i=0;i<100;i++){
   // Five requests in one world then switch version/dimension. Alternate query windows.
   const group=Math.floor(i/5)%6, idx=group*2+(i%5===0?0:1);
   const p=specs[idx],world=JSON.stringify([p.seed,p.version,p.dimension]);
   const r=await run('q-'+i,p);
   assert.equal(r.type,'complete',r.error);
   assert.deepEqual(r.points.map(x=>JSON.stringify(x)).sort(),truth[idx]);
   assert.deepEqual(r.partials.flatMap(x=>x.points.map(y=>JSON.stringify(y))).sort(),truth[idx]);
   assert.equal(r.reused,prev===world);
   if(!r.reused)assert.equal(r.hits,0);
   assert.ok(r.cache.peakBytes<=32*1024*1024);
   assert.ok(r.finalEntries<=64);
   prev=world;
   const row={i,version:p.version,dimension:p.dimension,range:p.range,reused:r.reused,hits:r.hits,wallMs:r.wallMs,firstMs:r.firstMs,peakTerrainBytes:r.cache.peakBytes,finalEntries:r.finalEntries,parity:true};
   rows.push(row);console.log('STRESS_REPORT',JSON.stringify(row));
 }
 for(const p of [{...specs[0],seed:'9223372036854775808'},{...specs[0],range:'0,0,10,10'},{...specs[0],version:'unknown'},{...specs[0],dimension:'end'}]){
  const r=await run('invalid-'+JSON.stringify(p),p);assert.equal(r.type,'error');assert.equal(r.partials.length,0);
 }
 const recovery=await run('recover',specs[0]);
 assert.equal(recovery.type,'complete',recovery.error);assert.deepEqual(recovery.points.map(x=>JSON.stringify(x)).sort(),truth[0]);assert.equal(recovery.reused,false);
 const summary={queries:rows.length,parity:rows.every(r=>r.parity),worldSwitches:rows.filter(r=>!r.reused).length,cacheReuses:rows.filter(r=>r.reused).length,invalidRejected:4,recovery:true,peakTerrainBytes:Math.max(...rows.map(r=>r.peakTerrainBytes)),maxFinalEntries:Math.max(...rows.map(r=>r.finalEntries))};
 console.log('STRESS_SUMMARY',JSON.stringify(summary));fs.writeFileSync('results/stress.json',JSON.stringify({summary,rows},null,2));
}finally{await browser.close();}
