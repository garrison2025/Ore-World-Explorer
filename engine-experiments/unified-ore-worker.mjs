import {validateWorldQuery,sampleWorldChunk} from '/engine-experiments/world-query.mjs';
import {createMapChunkCache} from '/engine-experiments/map-chunk-cache.mjs';
import {exposureSnapshot,resolveExposure} from '/engine-experiments/final-exposure.mjs';
import {finalSection} from '/engine-experiments/final-section.mjs';
import {terrainCache} from '/engine-experiments/terrain-cache.mjs';
import {oreBlockId} from '/engine-experiments/ore-id.mjs';
import {loadPinned} from '/engine-experiments/pinned-data-source.mjs';
import {observedVeinSegments} from '/engine-experiments/vein-segments.mjs';
import {createChunkGenerator} from '/seedcraft/demo/vanilla/chunkgen.js';
import {createDecorator} from '/seedcraft/demo/vanilla/decorate.js';
import {createStructureGenerator} from '/seedcraft/demo/vanilla/structures/index.js';
import {createPlacer} from '/seedcraft/demo/vanilla/structures/place.js';
import {gunzipSync} from '/seedcraft/demo/inflate.js';
import {parseNBT} from '/seedcraft/demo/nbt.js';
// Research worker. One immutable world session, ordinary worker, no shared buffers.
let session=null,active=null;
const yieldTask=()=>new Promise(r=>setTimeout(r,0));
async function open(seed,version,dimension,pin,source,file,key,id){
 const t=performance.now();
 const result=await loadPinned({pin,mode:source,file,onProgress:(loaded,total)=>self.postMessage({id,type:'data-progress',loaded,total})});
 const files=result.files,decoder=new TextDecoder(),jsons=new Map();
 const raw=p=>{const v=files.get('data/'+p);if(!v)throw Error('missing '+p);return v;};
 let loader={version,json(p){if(!jsons.has(p))jsons.set(p,JSON.parse(decoder.decode(raw(p))));return jsons.get(p);}};
 if(version==='1.21.11'){const {legacyLoader}=await import('/seedcraft/demo/vanilla/legacy/data.js');loader=legacyLoader(loader);loader.version=version;}
 const cg=createChunkGenerator(seed,loader,{dimension});
 if(cg.gen.version!==version)throw Error('version mismatch');
const allowedVein=new Set(['copper_ore','deepslate_copper_ore','iron_ore','deepslate_iron_ore','raw_copper_block','raw_iron_block'].map(x=>'minecraft:'+x));
const generate=cg.generateChunkNoFeatures.bind(cg);
cg.generateChunkNoFeatures=(cx,cz,opts)=>{
 const origins=new Map();
 if(globalThis.__veinTrace)throw Error('nested vein collector');
 globalThis.__veinTrace=(x,y,z,state)=>{
  const id=oreBlockId(state);
  if(!allowedVein.has(id)||Math.floor(x/16)!==cx||Math.floor(z/16)!==cz||y<cg.gen.minY||y>=cg.gen.minY+cg.gen.height)return;
  origins.set((y-cg.gen.minY)*256+(z&15)*16+(x&15),id);
 };
 try{
  const c=generate(cx,cz,opts);
  for(const [i,id] of origins)if(oreBlockId(c.states[c.blocks[i]])!==id)origins.delete(i);
  c.veinSources=origins;return c;
 }finally{delete globalThis.__veinTrace;}
};

 const cache=terrainCache(cg,32*1024*1024);
 const deco=createDecorator(cache.generator,loader,{mode:'isolated',order:'xz',cacheChunks:96,hot:32,finalsCache:4});
 const templates=id=>{if(typeof id!=='string'||!/^minecraft:[a-z0-9_/-]+$/.test(id))throw Error('Invalid vanilla template ID');const [ns,p]=id.split(':'),rel=ns+'/structure/'+p+'.nbt';/* The independently verified complete selective inventory proves vanilla template absence. Upstream StructureTemplateManager.getOrCreate uses an empty template in this case. If a pinned file is missing, raw still fails closed. */if(!Object.hasOwn(pin.files,'data/'+rel))return null;return parseNBT(gunzipSync(raw(rel)));};
 const sg=createStructureGenerator({seed,loader,generator:cg.gen,biomeSource:cg.biomes,templates,dimension});
 deco.setStructures({sg,placer:createPlacer(sg,deco.B)});
 const selected=new Set((dimension==='overworld'?['diamond_ore','iron_ore','gold_ore','copper_ore','coal_ore','emerald_ore','redstone_ore','lapis_ore'].flatMap(s=>[s,'deepslate_'+s]).concat(['raw_iron_block','raw_copper_block']):['ancient_debris','nether_gold_ore','nether_quartz_ore']).map(s=>'minecraft:'+s));
 return {key,cache,deco,selected,cg,sg,tiles:createMapChunkCache(),finals:new Map(),delivery:result.source,cached:result.cached===true,setupMs:Math.round(performance.now()-t)};
}
self.onmessage=async({data:m})=>{
 if(m.type==='cancel'){if(active?.id===m.id)active.cancelled=true;return;}
 const {id,seed,version,dimension,range,pin,source,file,sectionZ=null,includeExposure=false}=m;
 if(active){self.postMessage({id,type:'error',error:'worker busy'});return;}
 const token={id,cancelled:false};active=token;
 const started=performance.now();
 try{
  if(m.type==='world-layer'){
   if(dimension!=='overworld'||pin?.version!==version||m.surface===true||!/^[a-f0-9]{64}$/.test(pin.inventoryHash)||!/^[a-f0-9]{40}$/.test(pin.sha1))throw Error('invalid local map profile');
   const s=session,worldKey=JSON.stringify([seed,version,dimension,pin.sha1,pin.inventoryHash,'structures','isolated','xz']);
   if(s?.key!==worldKey)throw Error('Verified scan session unavailable');
   const {cg,sg}=s,y=m.y,[x0,z0,x1,z1]=validateWorldQuery(cg,range,y);
   const total=(x1-x0+1)*(z1-z0+1);
   if(total>100)throw Error('Research browser range limited to 100 chunks');
   let done=0,cacheHits=0;const points=[],starts=[];
   for(let cx=x0;cx<=x1;cx++)for(let cz=z0;cz<=z1;cz++){
    if(token.cancelled){session=null;self.postMessage({id,type:'cancelled',done,total});return;}
    const tile=s.tiles.get(cx,cz,y,(x,z)=>sampleWorldChunk(cg,sg,x,z,y));
    const q=tile.value;cacheHits+=Number(tile.hit);points.push(...q.points);starts.push(...q.starts);
    self.postMessage({id,type:'partial',...q,done:++done,total});
    await yieldTask();
   }
   if(token.cancelled){session=null;self.postMessage({id,type:'cancelled',done,total});return;}
   self.postMessage({id,type:'complete',version,dimension,seed,range,y,surface:false,points,starts,cacheHits,cacheSize:s.tiles.size,source:'session',cached:s.cached,reused:true,elapsedMs:Math.round(performance.now()-started),sampleSpacing:4,biomeSemantics:version==='26.4'?'stored-block-biome-samples':'stored-quart-biome-samples',structureSemantics:'generated starts inside searched rectangle; marker is center of start chunk; not nearest globally'});
   return;
  }
  if(typeof id!=='string'||typeof seed!=='string'||!(/^-?\d+$/.test(seed))||BigInt.asIntN(64,BigInt(seed))!==BigInt(seed)||!['1.21.11','26.3','26.4'].includes(version)||!['overworld','nether'].includes(dimension))throw Error('invalid request');
  const [x0,z0,x1,z1]=range.split(',').map(Number);
  if(![x0,z0,x1,z1].every(Number.isSafeInteger)||x1<x0||z1<z0||(x1-x0+1)*(z1-z0+1)>100)throw Error('invalid range');
  if(sectionZ!==null&&(!Number.isSafeInteger(sectionZ)||sectionZ<z0*16||sectionZ>z1*16+15))throw Error('invalid section Z');
  if(pin?.version!==version||!['official','local','cache-only'].includes(source)||!/^[a-f0-9]{64}$/.test(pin.inventoryHash)||!/^[a-f0-9]{40}$/.test(pin.sha1))throw Error('invalid pinned profile');
  if(source==='local'&&!(file instanceof Blob))throw Error('local JAR required');
  const worldKey=JSON.stringify([seed,version,dimension,pin.sha1,pin.inventoryHash,'structures','isolated','xz']);
  const reused=source!=='local'&&session?.key===worldKey;
  if(!reused){session=null;session=await open(seed,version,dimension,pin,source,file,worldKey,id);}
  const s=session,targets=[],points=[],veinPoints=[],sections=[],exposureChunks=[];let hits=0,firstMs=null;
  // Center-first only affects order of isolated requests; parity tested against xz.
  for(let cx=x0;cx<=x1;cx++)for(let cz=z0;cz<=z1;cz++)targets.push([cx,cz]);
  const mx=(x0+x1)/2,mz=(z0+z1)/2;
  targets.sort((a,b)=>(a[0]-mx)**2+(a[1]-mz)**2-((b[0]-mx)**2+(b[1]-mz)**2)||a[0]-b[0]||a[1]-b[1]);
  for(const [cx,cz] of targets){
   if(token.cancelled){session=null;self.postMessage({id,type:'cancelled',completed:points.length});return;}
   const k=cx+','+cz;let chunk=s.finals.get(k);
   const needsSection=sectionZ!==null&&Math.floor(sectionZ/16)===cz;
   if(chunk&&(!needsSection||chunk.section?.z===sectionZ)&&(!includeExposure||chunk.exposure)){hits++;s.finals.delete(k);}else{
    const c=s.deco.decorateChunk(cx,cz);chunk={points:[],veinPoints:[]};
    for(let i=0;i<c.blocks.length;i++){const b=oreBlockId(c.states[c.blocks[i]]);if(s.selected.has(b)){const p=[cx*16+i%16,c.minY+Math.floor(i/256),cz*16+Math.floor(i/16)%16,b];chunk.points.push(p);if(c.veinSources?.get(i)===b)chunk.veinPoints.push(p);}}
    if(needsSection)chunk.section=finalSection(c,cx,cz,sectionZ);
    if(includeExposure)chunk.exposure=exposureSnapshot(c,cx,cz,chunk.points);
   }
   s.finals.set(k,chunk);while(s.finals.size>64)s.finals.delete(s.finals.keys().next().value);
   points.push(...chunk.points);veinPoints.push(...chunk.veinPoints);if(needsSection)sections.push(chunk.section);if(includeExposure)exposureChunks.push(chunk.exposure);
   firstMs??=Math.round(performance.now()-started);
   self.postMessage({id,type:'partial',cx,cz,points:chunk.points,veinPoints:chunk.veinPoints,done:points.length,completedChunks:targets.indexOf(targets.find(t=>t[0]===cx&&t[1]===cz))+1,totalChunks:targets.length});
   await yieldTask();
  }
  if(token.cancelled){session=null;self.postMessage({id,type:'cancelled'});return;}
  if(s.deco.K.missing?.size)throw Error('unimplemented feature types');
  self.postMessage({id,type:'complete',worldLayer:true,points,veinPoints,exposure:includeExposure?resolveExposure(exposureChunks):[],sectionZ,sections:sections.sort((a,b)=>a.columns[0].x-b.columns[0].x),segments:dimension==='overworld'?observedVeinSegments(veinPoints,[x0,z0,x1,z1]):[],firstMs,elapsedMs:Math.round(performance.now()-started),reused,hits,targets:targets.length,cache:s.cache.stats(),finalEntries:s.finals.size,setupMs:reused?0:s.setupMs,delivery:reused?'session':s.delivery,cached:s.cached});
 }catch(e){session=null;self.postMessage({id,type:'error',error:String(e.stack??e)});}
 finally{active=null;}
};
