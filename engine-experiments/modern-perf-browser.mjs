import fs from 'node:fs';
import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
const browser=await chromium.launch({executablePath:process.env.CHROME,headless:true,args:['--no-sandbox']});
try{
 const page=await browser.newPage();
 await page.goto('http://127.0.0.1:8765/');
 const version=process.env.VERSION;
 const seed=process.env.SEED??'0', range=process.env.RANGE??'-2,-2,2,2';
 const repeats=Number(process.env.REPEATS??3);
 const slowdown=Number(process.env.CPU_SLOWDOWN??1);
 if(slowdown>1){const cdp=await page.context().newCDPSession(page);await cdp.send('Emulation.setCPUThrottlingRate',{rate:slowdown});}
 const run=async (dimension,source)=>page.evaluate(({dimension,source,version,seed,range})=>new Promise(resolve=>{
   const start=performance.now();
   const worker=new Worker('/engine-experiments/cached-browser-worker.mjs',{type:'module'});
   const finish=r=>{clearTimeout(timer);worker.terminate();resolve({...r,wallMs:Math.round(performance.now()-start)});};
   const timer=setTimeout(()=>finish({ok:false,error:'worker timeout'}),90000);
   worker.onmessage=e=>finish(e.data);
   worker.onerror=e=>finish({ok:false,error:e.message});
   worker.postMessage({seed,dimension,source,version,range});
 }),{dimension,source,version,seed,range});
 const rows=[];
 const pct=(a,p)=>a.slice().sort((x,y)=>x-y)[Math.ceil(a.length*p)-1];
 for(const dimension of ['overworld','nether']){
   for(let repeat=-1;repeat<repeats;repeat++){
   let r=await run(dimension,'official');
   if(!r.ok && process.env.ALLOW_FIXTURE==='true'){console.log('OFFICIAL_BROWSER_DATA_FAILED',dimension,r.error);r=await run(dimension,'fixture');}
   assert.ok(r.ok,r.error);
   assert.equal(r.crossOriginIsolated,false);
   const expected=JSON.parse(fs.readFileSync('results/browser-node/'+dimension+'/prediction.json','utf8'));
   const key=p=>JSON.stringify(p);
   assert.deepEqual(r.points.map(key).sort(),expected.points.map(key).sort(),'Node/Chromium coordinate mismatch');
   const {points,...summary}=r;
   rows.push({...summary,repeat,range,slowdown,count:points.length,coordinateDifferences:0});
   console.log('BROWSER_REPORT',JSON.stringify(rows.at(-1)));
   }
   const warm=rows.filter(r=>r.dimension===dimension&&r.repeat>=0);
   assert.equal(warm.length,repeats);
   const first=rows.find(r=>r.dimension===dimension&&r.repeat===-1);
   console.log('MODERN_PERF_SUMMARY',JSON.stringify({version,dimension,n:warm.length,first,wallP50:pct(warm.map(r=>r.wallMs),.5),wallP95:pct(warm.map(r=>r.wallMs),.95),computeP50:pct(warm.map(r=>r.elapsedMs),.5),computeP95:pct(warm.map(r=>r.elapsedMs),.95),dataP95:pct(warm.map(r=>r.dataMs),.95),warmDelivery:[...new Set(warm.map(r=>r.delivery))],coordinateDifferences:0,scope:'new worker per query; warmed browser data cache; first query separately; not 30 cold network downloads or physical mobile'}));
 }
 fs.writeFileSync('results/browser.json',JSON.stringify(rows,null,2));
}finally{await browser.close();}
