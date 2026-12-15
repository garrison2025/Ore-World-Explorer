import {sampleSurfaceAt} from './wide-search.mjs';
// Bounded map and structure query. A start chunk is NOT /locate's block coordinate.
export function validateWorldQuery(cg,range,y){
 const a=typeof range==='string'?range.split(',').map(Number):[];
 if(a.length!==4||!a.every(Number.isSafeInteger))throw Error('Invalid chunk rectangle');
 const [x0,z0,x1,z1]=a;
 if(x0>x1||z0>z1||(x1-x0+1)*(z1-z0+1)>1024||a.some(n=>Math.abs(n)>1874998))throw Error('Search rectangle out of bounds');
 if(!Number.isSafeInteger(y)||y<cg.gen.minY||y>=cg.gen.minY+cg.gen.height)throw Error('Y outside dimension');
 return a;
}
export function sampleWorldChunk(cg,sg,cx,cz,y,surface=false){
 const b=cg.biomes,points=[],starts=[];
 // The stored biome format changes in 26.4. Sample exact block positions every four blocks.
 if(surface&&cg.dimension!=='overworld')throw Error('Base terrain surface sampling is Overworld only');
 const modern=cg.gen.version==='26.4';
 const zoom=modern?b.chunkZoom(cx,cz):null;
 for(let z=2;z<16;z+=4)for(let x=2;x<16;x+=4){
   const bx=cx*16+x,bz=cz*16+z;
   if(surface){const sample=sampleSurfaceAt(cg,bx,bz);if(sample)points.push([bx,sample.y,bz,sample.id]);continue;}
   const biome=modern?b.names[zoom.idAt(bx,y,bz)]:b.storedBiome(Math.floor(bx/4),Math.floor(y/4),Math.floor(bz/4));
   if(typeof biome!=='string'||!biome.startsWith('minecraft:'))throw Error('Invalid biome ID');
   points.push([bx,y,bz,biome]);
 }
 for(const st of sg.startsInChunk(cx,cz)){
   if(st.cx!==cx||st.cz!==cz||typeof st.structure!=='string'||!st.pieces.length)throw Error('Invalid structure start');
   starts.push({id:st.structure,cx,cz,anchor:{x:cx*16+8,z:cz*16+8},anchorKind:'start-chunk-center-not-locate',pieceCount:st.pieces.length});
 }
 starts.sort((a,b)=>a.id.localeCompare(b.id));
 return {cx,cz,points,starts};
}
export function worldQuery(cg,sg,range,y){
 const [x0,z0,x1,z1]=validateWorldQuery(cg,range,y),points=[],starts=[];
 for(let cx=x0;cx<=x1;cx++)for(let cz=z0;cz<=z1;cz++){
  const q=sampleWorldChunk(cg,sg,cx,cz,y);
  points.push(...q.points);starts.push(...q.starts);
 }
 return {range,y,points,starts,sampleSpacing:4,biomeSemantics:cg.gen.version==='26.4'?'stored-block-biome-samples':'stored-quart-biome-samples',structureSemantics:'generated starts inside searched rectangle; marker is center of start chunk; not nearest globally'};
}
