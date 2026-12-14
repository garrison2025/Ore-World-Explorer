import fs from 'node:fs';
import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
const browser=await chromium.launch({executablePath:process.env.CHROME,headless:true,args:['--no-sandbox']});
try{
 const page=await browser.newPage();
 await page.goto('http://127.0.0.1:8765/');
 const run=async (dimension,source)=>page.evaluate(({dimension,source})=>new Promise(resolve=>{
   const worker=new Worker('/research/browser-worker.mjs',{type:'module'});
   const finish=r=>{clearTimeout(timer);worker.terminate();resolve(r);};
   const timer=setTimeout(()=>finish({ok:false,error:'worker timeout'}),90000);
   worker.onmessage=e=>finish(e.data);
   worker.onerror=e=>finish({ok:false,error:e.message});
   worker.postMessage({seed:'0',dimension,source});
 }),{dimension,source});
 const rows=[];
 for(const dimension of ['overworld','nether']){
   let r=await run(dimension,'official');
   if(!r.ok){console.log('OFFICIAL_BROWSER_DATA_FAILED',dimension,r.error);r=await run(dimension,'fixture');}
   assert.ok(r.ok,r.error);
   assert.equal(r.crossOriginIsolated,false);
   const expected=JSON.parse(fs.readFileSync('results/browser-node/'+dimension+'/prediction.json','utf8'));
   const key=p=>JSON.stringify(p);
   assert.deepEqual(r.points.map(key).sort(),expected.points.map(key).sort(),'Node/Chromium coordinate mismatch');
   const {points,...summary}=r;
   rows.push({...summary,count:points.length,coordinateDifferences:0});
   console.log('BROWSER_REPORT',JSON.stringify(rows.at(-1)));
 }
 fs.writeFileSync('results/browser.json',JSON.stringify(rows,null,2));
}finally{await browser.close();}
