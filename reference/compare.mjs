// Independent reference is the saved official server chunk, not the prediction.
import fs from 'node:fs';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
const [upstream,world,predictionPath,mode='compare',outPath]=process.argv.slice(2);
const {readChunk}=await import(pathToFileURL(path.resolve(upstream,'tools/anvil.mjs')).href);
const p=JSON.parse(fs.readFileSync(predictionPath,'utf8'));
const dim=p.dimension==='overworld'?'overworld':'the_nether';
if(!['overworld','nether'].includes(p.dimension)||p.version!=='26.3'||p.structures!==false||p.mode!=='shared')throw Error('Unexpected test profile');
const modern=path.join(world,'dimensions/minecraft',dim,'region');
const old=path.join(world,...(dim==='overworld'?[]:['DIM-1']),'region');
const dir=fs.existsSync(modern)?modern:old;
const minY=dim==='overworld'?-64:0,maxY=dim==='overworld'?320:128;
const allowed=new Set((dim==='overworld'?['diamond_ore','deepslate_diamond_ore']:['ancient_debris']).map(x=>'minecraft:'+x));
const [x0,z0,x1,z1]=p.range.split(',').map(Number);
const expectChunks=new Set();
for(let x=x0;x<=x1;x++)for(let z=z0;z<=z1;z++)expectChunks.add(x+','+z);
const observed=new Set(p.chunks.map(c=>c.cx+','+c.cz));
if(observed.size!==expectChunks.size||p.chunks.length!==expectChunks.size||[...expectChunks].some(x=>!observed.has(x)))throw Error('Incomplete prediction chunks');
const reference=new Set(),missing=[];
for(const row of p.chunks){
 const {cx,cz}=row;const c=readChunk(dir,cx,cz);
 if(!c||c.status!=='minecraft:full'||c.raw.xPos!==cx||c.raw.zPos!==cz){missing.push([cx,cz]);continue;}
 if(mode==='ready')continue;
 for(let y=minY;y<maxY;y++)for(let z=0;z<16;z++)for(let x=0;x<16;x++){
   const id=c.blockAt(x,y,z);
   if(allowed.has(id))reference.add(JSON.stringify([cx*16+x,y,cz*16+z,id]));
 }
}
if(missing.length){console.log('MISSING_REFERENCE_CHUNKS',JSON.stringify(missing));process.exit(2);}
if(mode==='ready'){console.log('REFERENCE_READY',p.dimension,observed.size);process.exit(0);}
if(mode!=='compare'||!outPath)throw Error('Missing output');
const predicted=new Set();
for(const point of p.points){
 const [x,y,z,id]=point;
 if(![x,y,z].every(Number.isSafeInteger)||y<minY||y>=maxY||!allowed.has(id)||!expectChunks.has(Math.floor(x/16)+','+Math.floor(z/16)))throw Error('Invalid point');
 const key=JSON.stringify(point);if(predicted.has(key))throw Error('Duplicate point');predicted.add(key);
}
const score=(filter=()=>true)=>{
 const a=[...predicted].filter(filter),b=[...reference].filter(filter);
 const tp=a.filter(x=>reference.has(x)).length,fp=a.length-tp,fn=b.length-tp;
 return {tp,fp,fn,predicted:a.length,reference:b.length,precision:a.length?tp/a.length:null,recall:b.length?tp/b.length:null};
};
const report={version:p.version,seed:p.seed,dimension:p.dimension,structures:p.structures,chunks:p.chunks.length,range:p.range,aggregate:score(),byBlock:Object.fromEntries([...allowed].map(id=>[id,score(k=>JSON.parse(k)[3]===id)])),predictionMs:p.elapsedMs,fpExamples:[...predicted].filter(x=>!reference.has(x)).slice(0,20).map(JSON.parse),fnExamples:[...reference].filter(x=>!predicted.has(x)).slice(0,20).map(JSON.parse)};
fs.writeFileSync(outPath,JSON.stringify(report,null,2));console.log('REFERENCE_REPORT',JSON.stringify(report));
