import fs from 'node:fs';
import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
const browser=await chromium.launch({executablePath:process.env.CHROME,headless:true,args:['--no-sandbox']});
try{
 const page=await browser.newPage();await page.goto('http://127.0.0.1:8765/');
 const seed=process.env.SEED,range=process.env.RANGE;
 const [x0,z0,x1,z1]=range.split(',').map(Number);
 const cx=Math.floor((x0+x1)/2),cz=Math.floor((z0+z1)/2);
 const ranges={one:[cx,cz,cx,cz],nine:[cx-1,cz-1,cx+1,cz+1]};
 const reference=JSON.parse(fs.readFileSync('results/browser-node/overworld/prediction.json','utf8'));
 const key=p=>JSON.stringify(p);
 const truth=Object.fromEntries(Object.entries(ranges).map(([k,[a,b,c,d]])=>[k,reference.points.filter(p=>Math.floor(p[0]/16)>=a&&Math.floor(p[0]/16)<=c&&Math.floor(p[2]/16)>=b&&Math.floor(p[2]/16)<=d).map(key).sort()]));
 const run=async name=>page.evaluate(({seed,range})=>new Promise(resolve=>{
   const start=performance.now();
   const worker=new Worker('/engine-experiments/cached-browser-worker.mjs',{type:'module'});
   const finish=r=>{clearTimeout(timer);worker.terminate();resolve({...r,wallMs:Math.round(performance.now()-start)});};
   const timer=setTimeout(()=>finish({ok:false,error:'timeout'}),90000);
   worker.onmessage=e=>finish(e.data);
   worker.onerror=e=>finish({ok:false,error:e.message});
   worker.postMessage({seed,dimension:'overworld',source:'official',version:'1.21.11',range});
 }),{seed,range:ranges[name].join(',')});
 function summarize(name,r,repeat){
   assert.ok(r.ok,r.error);
   const a=new Set(r.points.map(key)),b=new Set(truth[name]);
   const missing=truth[name].filter(x=>!a.has(x)).length,extra=[...a].filter(x=>!b.has(x)).length;
   return {name,repeat,wallMs:r.wallMs,computeMs:r.elapsedMs,dataMs:r.dataMs,delivery:r.delivery,missing,extra,duplicates:r.points.length-a.size,seed,range:ranges[name]};
 }
 const cold=summarize('one',await run('one'),-1);
 console.log('RANGE_FIRST_LOAD',JSON.stringify(cold));
 const rows=[];
 for(let i=0;i<30;i++){
   for(const name of (i%2?['nine','one']:['one','nine'])){
      const row=summarize(name,await run(name),i);rows.push(row);console.log('RANGE_RESULT',JSON.stringify(row));
   }
 }
 const p95=a=>a.sort((a,b)=>a-b)[Math.ceil(a.length*.95)-1];
 for(const name of ['one','nine']){
   const r=rows.filter(x=>x.name===name);
   console.log('RANGE_SUMMARY',JSON.stringify({name,case:process.env.CASE,n:r.length,wallP95:p95(r.map(x=>x.wallMs)),computeP95:p95(r.map(x=>x.computeMs)),coordinateDifferenceRuns:r.filter(x=>x.missing||x.extra||x.duplicates).length,firstLoad:cold}));
 }
 fs.writeFileSync('results/range.json',JSON.stringify({cold,rows},null,2));
}finally{await browser.close();}
