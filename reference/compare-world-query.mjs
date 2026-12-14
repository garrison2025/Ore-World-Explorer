import fs from 'node:fs';
import assert from 'node:assert/strict';
import {reader,consensus} from './strict-save.mjs';
const [upstream,queryPath,...worlds]=process.argv.slice(2);
assert.equal(worlds.length,2);
const q=JSON.parse(fs.readFileSync(queryPath,'utf8'));
const {metadata,checkedChunk,regionDir}=await reader(upstream);
const [x0,z0,x1,z1]=q.range.split(',').map(Number);
const biomeRefs=[],structureRefs=[],mismatches=[];
const predBiomes=new Set(q.points.map(p=>JSON.stringify(p)));
const startKey=(cx,cz,id)=>JSON.stringify([cx,cz,id]);
const predStarts=new Set(q.starts.map(s=>startKey(s.cx,s.cz,s.id)));
assert.equal(predStarts.size,q.starts.length);assert.ok(predStarts.size>0);
assert.equal(predBiomes.size,(x1-x0+1)*(z1-z0+1)*16);
for(const world of worlds){
 const m=metadata(world);for(const k of ['seed','version','structures'])assert.equal(m[k],q[k]);
 const dir=regionDir(world,q.dimension),biomes=new Set(),starts=new Set(),counts={};
 for(let cx=x0;cx<=x1;cx++)for(let cz=z0;cz<=z1;cz++){
   const c=checkedChunk(dir,cx,cz,m.dataVersion);
   for(let z=2;z<16;z+=4)for(let x=2;x<16;x+=4){
     const biome=c.biomeAt(x,q.y,z);assert.match(biome,/^minecraft:/);
     biomes.add(JSON.stringify([cx*16+x,q.y,cz*16+z,biome]));
   }
   const entries=c.raw.structures?.starts;
   if(!entries||typeof entries!=='object'||Array.isArray(entries))throw Error('Unsupported structure start storage: '+Object.keys(c.raw).join(','));
   for(const [id,st] of Object.entries(entries)){
     if(st.id==='INVALID'||st.id==='minecraft:invalid')continue;
     // A missing id in the 26.4 codec must not be guessed. Inventory the actual
     // keys and scalar fields (no original NBT content) and fail closed.
     if(typeof st.id!=='string'){
       console.log('STRUCTURE_STORAGE_SCHEMA',JSON.stringify({version:q.version,dimension:q.dimension,cx,cz,entryKey:id,keys:Object.keys(st),fields:Object.fromEntries(Object.entries(st).map(([k,v])=>[k,Array.isArray(v)?{type:'array',length:v.length}:ArrayBuffer.isView(v)?{type:v.constructor.name,length:v.length}:v&&typeof v==='object'?{type:'object',keys:Object.keys(v)}:{type:typeof v,value:typeof v==='bigint'?v.toString():v}]))}));
       throw Error('Unsupported structure start codec');
     }
     assert.match(st.id,/^minecraft:/);assert.equal(st.id,id);
     assert.equal(st.ChunkX,cx);assert.equal(st.ChunkZ,cz);
     assert.ok(Array.isArray(st.Children)&&st.Children.length>0);
     const k=startKey(cx,cz,id);starts.add(k);counts[k]=st.Children.length;
   }
 }
 biomeRefs.push(biomes);structureRefs.push(starts);
 mismatches.push({missingStarts:[...starts].filter(k=>!predStarts.has(k)),extraStarts:[...predStarts].filter(k=>!starts.has(k)),pieceCountDifferences:q.starts.filter(s=>counts[startKey(s.cx,s.cz,s.id)]!==undefined&&counts[startKey(s.cx,s.cz,s.id)]!==s.pieceCount).map(s=>({id:s.id,cx:s.cx,cz:s.cz,predicted:s.pieceCount,reference:counts[startKey(s.cx,s.cz,s.id)]}))});
}
const report={version:q.version,seed:q.seed,dimension:q.dimension,range:q.range,y:q.y,selection:q.selection,biomes:consensus(predBiomes,biomeRefs),starts:consensus(predStarts,structureRefs),mismatches,scope:'stored biome samples and structure start chunks only; not /locate exact coordinate or structure piece geometry'};
console.log('OFFICIAL_WORLD_QUERY_REPORT',JSON.stringify(report));
fs.writeFileSync(queryPath.replace('world-query.json','world-query-accuracy.json'),JSON.stringify(report,null,2));
