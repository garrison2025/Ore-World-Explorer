import {oreBlockId} from '../engine-experiments/ore-id.mjs';
// CLI: node reference/compare-existing.mjs upstream prediction.json official-version.json output.json world1 [world2 ...]
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {reader,consensus,sha256} from './strict-save.mjs';
const [upstream,predPath,versionPath,outPath,...worlds]=process.argv.slice(2);
if(!worlds.length)throw Error('Provide authorized existing vanilla saves; this command does not start Minecraft.');
const resolved=worlds.map(w=>fs.realpathSync(w));
if(new Set(resolved).size!==resolved.length)throw Error('Duplicate save folders are not independent references');
const p=JSON.parse(fs.readFileSync(predPath,'utf8'));
const ver=JSON.parse(fs.readFileSync(versionPath,'utf8'));
if(!['1.21.11','26.3','26.4'].includes(p.version)||![ver.id,ver.name].includes(p.version)||!Number.isSafeInteger(ver.world_version))throw Error('Official version.json mismatch');
if(!['overworld','nether'].includes(p.dimension)||typeof p.structures!=='boolean'||!['shared','isolated'].includes(p.mode)||!Array.isArray(p.oreIds)||!p.oreIds.length)throw Error('Missing declared prediction profile');
const ids=new Set(p.oreIds);
const [minY,maxY]=p.dimension==='overworld'?[-64,320]:[0,256];
const ranges=p.range.split(',').map(Number);
if(ranges.length!==4||!ranges.every(Number.isSafeInteger))throw Error('Invalid range');
const [x0,z0,x1,z1]=ranges;
if(x1<x0||z1<z0||(x1-x0+1)*(z1-z0+1)>100)throw Error('Invalid bounded range');
const expected=new Set();
for(let x=x0;x<=x1;x++)for(let z=z0;z<=z1;z++)expected.add(x+','+z);
assert.equal(p.chunks.length,expected.size);
assert.deepEqual(new Set(p.chunks.map(c=>c.cx+','+c.cz)),expected);
const predicted=new Set();
for(const point of p.points){
 const [x,y,z,id]=point;
 if(point.length!==4||![x,y,z].every(Number.isSafeInteger)||y<minY||y>=maxY||!ids.has(id)||!expected.has(Math.floor(x/16)+','+Math.floor(z/16)))throw Error('Invalid predicted point');
 const k=JSON.stringify(point);if(predicted.has(k))throw Error('Duplicate prediction');predicted.add(k);
}
const {metadata,checkedChunk,regionDir}=await reader(upstream);
const refs=[],provenance=[],diagnostics=[];
for(const world of resolved){
 const m=metadata(world);
 for(const k of ['seed','version','structures'])assert.equal(m[k],p[k],k+' mismatch');
 assert.equal(m.dataVersion,ver.world_version,'world data version mismatch');
 const dir=regionDir(world,p.dimension),actual=new Set(),regions=new Map(),normalizedStates={};
 for(const {cx,cz} of p.chunks){
   const file=path.join(dir,'r.'+Math.floor(cx/32)+'.'+Math.floor(cz/32)+'.mca');
   if(!regions.has(file))regions.set(file,sha256(file));
   const c=checkedChunk(dir,cx,cz,m.dataVersion);
   for(let y=minY;y<maxY;y++)for(let z=0;z<16;z++)for(let x=0;x<16;x++){
     const state=c.blockAt(x,y,z),id=oreBlockId(state);
     if(ids.has(id)){if(state!==id)normalizedStates[state]=(normalizedStates[state]??0)+1;actual.add(JSON.stringify([cx*16+x,y,cz*16+z,id]));}
   }
 }
 const focus=k=>JSON.parse(k)[3].includes('emerald_ore');
 diagnostics.push({fp:[...predicted].filter(k=>focus(k)&&!actual.has(k)).map(JSON.parse),fn:[...actual].filter(k=>focus(k)&&!predicted.has(k)).map(JSON.parse)});
 const hashes=[...regions.values()].sort(); 
 provenance.push({...m,regionHashes:hashes,normalizedStates});refs.push(actual);
}
const filter=(s,id)=>new Set([...s].filter(k=>JSON.parse(k)[3]===id));
const report={version:p.version,seed:p.seed,dimension:p.dimension,structures:p.structures,mode:p.mode,range:p.range,referenceKind:'existing-save; pristine and independent creation require documented provenance',provenance,identicalRegionSets:provenance.some((a,i)=>provenance.slice(0,i).some(b=>JSON.stringify(a.regionHashes)===JSON.stringify(b.regionHashes))),neighborOrder:p.neighborOrder??'xz',diagnostics,aggregate:consensus(predicted,refs),byBlock:Object.fromEntries([...ids].map(id=>[id,consensus(filter(predicted,id),refs.map(r=>filter(r,id)))]))};
fs.writeFileSync(outPath,JSON.stringify(report,null,2));console.log('SAVE_REFERENCE_REPORT',JSON.stringify(report));
