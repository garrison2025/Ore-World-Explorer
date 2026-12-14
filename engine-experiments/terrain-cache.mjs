// This adapter is exclusively for the upstream decorator's newRecord interface.
// Its returned object deliberately contains only blocks and heightmap, the two fields
// consumed by the pinned implementation. Each instance belongs to ONE immutable world
// (seed/version/dimension/structures profile). Never share between worlds.
export function terrainCache(cg,budgetBytes=16*1024*1024){
 if(!Number.isSafeInteger(budgetBytes)||budgetBytes<0||budgetBytes>64*1024*1024)throw Error('invalid cache budget');
 const entries=new Map();let bytes=0,hits=0,misses=0,evictions=0,peakBytes=0;
 const generate=cg.generateChunkNoFeatures.bind(cg);
 const generator={...cg,generateChunkNoFeatures(cx,cz,opts){
   if(opts?.keepChunk!==false)throw Error('cache adapter only supports decorator records');
   if(!Number.isSafeInteger(cx)||!Number.isSafeInteger(cz))throw Error('invalid chunk');
   // Beardifier presence is profile-specific; the callback itself is recreated by the
   // upstream structure generator. A fresh cache instance is mandatory for profile changes.
   const key=cx+','+cz+','+Boolean(opts.beardifier);
   let s=entries.get(key);
   if(s){hits++;entries.delete(key);entries.set(key,s);return {blocks:s.blocks.slice(),heightmap:s.heightmap.slice(),veinSources:s.veinSources?new Map(s.veinSources):undefined};}
   misses++;
   const c=generate(cx,cz,opts);
   if(!(c.blocks instanceof Uint16Array)||!(c.heightmap instanceof Int32Array)||c.heightmap.length!==256)throw Error('upstream record contract changed');
   const size=c.blocks.byteLength+c.heightmap.byteLength+(c.veinSources?.size??0)*64;
   if(size<=budgetBytes){
     while(bytes+size>budgetBytes&&entries.size){const first=entries.keys().next().value;bytes-=entries.get(first).size;entries.delete(first);evictions++;}
     s={blocks:c.blocks.slice(),heightmap:c.heightmap.slice(),veinSources:c.veinSources?new Map(c.veinSources):undefined,size};entries.set(key,s);bytes+=size;peakBytes=Math.max(peakBytes,bytes);
   }
   return {blocks:c.blocks,heightmap:c.heightmap,veinSources:c.veinSources};
 }};
 return {generator,stats:()=>({hits,misses,evictions,entries:entries.size,bytes,peakBytes,budgetBytes})};
}
