import fs from 'node:fs';
import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
const browser=await chromium.launch({executablePath:process.env.CHROME,headless:true,args:['--no-sandbox']});
try{
 const page=await browser.newPage();await page.goto('http://127.0.0.1:8765/');
 const seed=process.env.SEED,range=process.env.RANGE;
 const [x0,z0,x1,z1]=range.split(',').map(Number);
 const pan=[x0+1,z0,x1+1,z1].join(',');
 const params={seed,version:'1.21.11',dimension:'overworld'};
 const key=p=>JSON.stringify(p);
 const truth={};
 for(const name of ['base','pan','other'])truth[name]=JSON.parse(fs.readFileSync('results/'+name+'/prediction.json','utf8')).points.map(key).sort();
 const start=()=>page.evaluate(()=>{window.w?.terminate();window.w=new Worker('/engine-experiments/progressive-browser-worker.mjs',{type:'module'});});
 const run=async (id,p,cancel=false)=>page.evaluate(({id,p,cancel})=>new Promise(resolve=>{
  const w=window.w,start=performance.now(),partials=[];
  const timer=setTimeout(()=>finish({type:'error',error:'timeout'}),120000);
  function finish(m){clearTimeout(timer);w.onmessage=null;w.onerror=null;resolve({...m,wallMs:Math.round(performance.now()-start),partials});}
  w.onerror=e=>finish({type:'error',error:e.message});
  w.onmessage=e=>{const m=e.data;if(m.id!==id)return;
    if(m.type==='partial'){partials.push({cx:m.cx,cz:m.cz,points:m.points,ms:Math.round(performance.now()-start)});if(cancel&&partials.length===1)w.postMessage({type:'cancel',id});}
    else finish(m);
  };
  w.postMessage({...p,id,type:'query'});
 }),{id,p,cancel});
 const check=(name,r,repeat)=>{
  assert.equal(r.type,'complete',r.error);
  const actual=r.points.map(key).sort();
  const expected=truth[name==='repeat'||name==='back'?'base':name];
  assert.deepEqual(actual,expected,'Final coordinates differ');
  assert.deepEqual(r.partials.flatMap(x=>x.points.map(key)).sort(),expected,'Partial coordinates differ');
  assert.equal(new Set(r.partials.map(x=>x.cx+','+x.cz)).size,25);
  assert.equal(r.partials.length,25);
  const summary={case:process.env.CASE,name,repeat,wallMs:r.wallMs,firstMs:r.partials[0].ms,workerMs:r.elapsedMs,setupMs:r.setupMs,hits:r.hits,reused:r.reused,delivery:r.delivery,cache:r.cache,finalEntries:r.finalEntries,coordinates:actual.length,parity:true};
  console.log('PROGRESSIVE_REPORT',JSON.stringify(summary));return summary;
 };
 const rows=[];
 for(let i=0;i<3;i++){
  await start();
  for(const [name,p] of [['base',{...params,range}],['repeat',{...params,range}],['pan',{...params,range:pan}],['back',{...params,range}],['other',{...params,seed:'123456789',range}]]){
   rows.push(check(name,await run(name+i,p),i));
  }
 }
 await start();
 const cancelled=await run('cancel',{...params,range},true);
 assert.equal(cancelled.type,'cancelled',cancelled.error);
 assert.ok(cancelled.partials.length<25);
 const restarted=check('base',await run('restart',{...params,range}),3);
 assert.equal(restarted.reused,false);
 console.log('CANCEL_REPORT',JSON.stringify({type:cancelled.type,partials:cancelled.partials.length,wallMs:cancelled.wallMs,restartParity:restarted.parity}));
 fs.writeFileSync('results/progressive.json',JSON.stringify({rows,restarted},null,2));
}finally{await browser.close();}
