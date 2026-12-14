import fs from 'node:fs';
import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';

const browser=await chromium.launch({executablePath:process.env.CHROME,headless:true,args:['--no-sandbox']});
try{
 const page=await browser.newPage();
 await page.goto('http://127.0.0.1:8765/');
 const seed=process.env.SEED??'0', range=process.env.RANGE??'-2,-2,2,2', version='1.21.11';
 const expected=JSON.parse(fs.readFileSync('results/browser-node/overworld/prediction.json','utf8'));
 const key=p=>JSON.stringify(p), truth=expected.points.map(key).sort();
 const run=async count=>page.evaluate(async({count,seed,range,version})=>{
   const [x0,z0,x1,z1]=range.split(',').map(Number);
   const width=x1-x0+1,n=Math.min(width,count),parts=[];
   for(let i=0;i<n;i++){
     const a=x0+Math.floor(i*width/n),b=x0+Math.floor((i+1)*width/n)-1;
     parts.push([a,z0,b,z1].join(','));
   }
   const start=performance.now();
   const rows=await Promise.all(parts.map(range=>new Promise(resolve=>{
     const worker=new Worker('/engine-experiments/cached-browser-worker.mjs',{type:'module'});
     const finish=r=>{clearTimeout(timer);worker.terminate();resolve(r);};
     const timer=setTimeout(()=>finish({ok:false,error:'timeout'}),90000);
     worker.onmessage=e=>finish(e.data);
     worker.onerror=e=>finish({ok:false,error:e.message});
     worker.postMessage({seed,dimension:'overworld',source:'official',version,range});
   })));
   return {count:n,hardwareConcurrency:navigator.hardwareConcurrency,wallMs:Math.round(performance.now()-start),parts,rows};
 },{count,seed,range,version});
 const verify=r=>{
   for(const x of r.rows)assert.ok(x.ok,x.error);
   const actual=r.rows.flatMap(x=>x.points.map(key)).sort();
   const a=new Set(actual),b=new Set(truth);
   const extra=actual.filter(x=>!b.has(x)).length,missing=truth.filter(x=>!a.has(x)).length;
   const duplicates=actual.length-a.size;
   return {workers:r.count,hardwareConcurrency:r.hardwareConcurrency,wallMs:r.wallMs,parts:r.parts,missing,extra,duplicates,parity:extra===0&&missing===0&&duplicates===0,workersMs:r.rows.map(x=>x.elapsedMs),delivery:r.rows.map(x=>x.delivery)};
 };
 const cold=verify(await run(1));
 assert.ok(cold.parity,'Serial baseline mismatch');
 console.log('PARALLEL_COLD',JSON.stringify(cold));
 const rows=[];
 for(let repeat=0;repeat<3;repeat++){
   for(const n of (repeat%2?[4,3,2,1]:[1,2,3,4])){
     const r={...verify(await run(n)),repeat,seed,range};
     rows.push(r);console.log('PARALLEL_RESULT',JSON.stringify(r));
   }
 }
 fs.writeFileSync('results/parallel.json',JSON.stringify(rows,null,2));
}finally{await browser.close();}
