import {loadPinned} from '/engine-experiments/pinned-data-source.mjs';
import {validateWorldQuery,sampleWorldChunk} from '/engine-experiments/world-query.mjs';
import {createChunkGenerator} from '/seedcraft/demo/vanilla/chunkgen.js';
import {createStructureGenerator} from '/seedcraft/demo/vanilla/structures/index.js';
import {gunzipSync} from '/seedcraft/demo/inflate.js';
import {parseNBT} from '/seedcraft/demo/nbt.js';
import {locateStructures,locateBiome,sampleRegion} from './wide-search.mjs';
import {createMapChunkCache} from './map-chunk-cache.mjs';
let session=null,active=null;
const yieldTask=()=>new Promise(r=>setTimeout(r,0));
self.onmessage=async({data:m})=>{
 if(m.type==='cancel'){if(active?.id===m.id)active.cancelled=true;return;}
 const {id,seed,version,dimension,pin,source,file,range,y}=m,surface=m.surface===true;
 if(active){self.postMessage({id,type:'error',error:'worker busy'});return;}
 const token={id,cancelled:false};active=token;const start=performance.now();
 try{
  if(typeof id!=='string'||typeof seed!=='string'||!(/^-?\d+$/.test(seed))||BigInt.asIntN(64,BigInt(seed))!==BigInt(seed)||!['1.21.11','26.3','26.4'].includes(version)||!['overworld','nether','end'].includes(dimension)||pin?.version!==version||!['official','cache-only','local'].includes(source)||!/^[a-f0-9]{40}$/.test(pin.sha1)||!/^[a-f0-9]{64}$/.test(pin.inventoryHash))throw Error('Invalid world query');
  if(surface&&dimension!=='overworld')throw Error('Base terrain surface sampling is Overworld only');
  if(source==='local'&&!(file instanceof Blob))throw Error('Local JAR required');
  const key=JSON.stringify([seed,version,dimension,pin.sha1,pin.inventoryHash]);
  const reused=source!=='local'&&session?.key===key;
  if(!reused){
    session=null;
    const pack=await loadPinned({pin,mode:source,file,onProgress:(loaded,total)=>self.postMessage({id,type:'data-progress',loaded,total})});
    const files=pack.files,decoder=new TextDecoder(),jsons=new Map();
    const raw=p=>{const v=files.get('data/'+p);if(!v)throw Error('missing '+p);return v;};
    let loader={version,json(p){if(!jsons.has(p))jsons.set(p,JSON.parse(decoder.decode(raw(p))));return jsons.get(p);}};
    if(version==='1.21.11'){const {legacyLoader}=await import('/seedcraft/demo/vanilla/legacy/data.js');loader=legacyLoader(loader);loader.version=version;}
    const cg=createChunkGenerator(seed,loader,{dimension});
    if(cg.gen.version!==version)throw Error('Version mismatch');
    const templates=id=>{if(typeof id!=='string'||!/^minecraft:[a-z0-9_/-]+$/.test(id))throw Error('Invalid vanilla template ID');const [ns,p]=id.split(':'),rel=ns+'/structure/'+p+'.nbt';/* The independently verified complete selective inventory proves vanilla template absence. Upstream StructureTemplateManager.getOrCreate uses an empty template in this case. If a pinned file is missing, raw still fails closed. */if(!Object.hasOwn(pin.files,'data/'+rel))return null;return parseNBT(gunzipSync(raw(rel)));};
    const sg=createStructureGenerator({seed,loader,generator:cg.gen,biomeSource:cg.biomes,templates,dimension});
    session={key,cg,sg,source:pack.source,cached:pack.cached===true,tiles:createMapChunkCache()};
  }
  if(m.wide){const {cg,sg}=session;const opts={surface,cancelled:()=>token.cancelled,progress:(done,total)=>self.postMessage({id,type:'partial',done,total})};const w=m.wide;const result=w.kind==='structure'?await locateStructures(sg,w.target,w.origin,w.radius,opts):w.kind==='biome'?await locateBiome(cg,w.target,w.origin,w.radius,y,opts):w.kind==='region'?await sampleRegion(cg,w.origin,w.radius,y,opts):null;if(!result||token.cancelled){session=null;self.postMessage({id,type:'cancelled'});return;}self.postMessage({id,type:'complete',version,dimension,seed,wide:result,cached:session.cached,elapsedMs:Math.round(performance.now()-start)});return;}
  const {cg,sg}=session,[x0,z0,x1,z1]=validateWorldQuery(cg,range,y),points=[],starts=[];
  // Smaller per-query bound until structure caches are profiled on physical devices.
  const total=(x1-x0+1)*(z1-z0+1);
  if(total>100)throw Error('Research browser range limited to 100 chunks');
  let done=0,cacheHits=0;
  for(let cx=x0;cx<=x1;cx++)for(let cz=z0;cz<=z1;cz++){
    if(token.cancelled){session=null;self.postMessage({id,type:'cancelled',done,total});return;}
    const tile=session.tiles.get(cx,cz,surface?'surface':y,(x,z)=>sampleWorldChunk(cg,sg,x,z,y,surface));const q=tile.value;cacheHits+=Number(tile.hit);
    points.push(...q.points);starts.push(...q.starts);
    self.postMessage({id,type:'partial',...q,done:++done,total});
    await yieldTask();
  }
  if(token.cancelled){session=null;self.postMessage({id,type:'cancelled',done,total});return;}
  self.postMessage({id,type:'complete',version,dimension,seed,range,y,surface,points,starts,cacheHits,cacheSize:session.tiles.size,source:reused?'session':session.source,cached:session.cached,reused,elapsedMs:Math.round(performance.now()-start),sampleSpacing:4,biomeSemantics:surface?'base-terrain-surface-biome-samples-before-decoration':version==='26.4'?'stored-block-biome-samples':'stored-quart-biome-samples',structureSemantics:'generated starts inside searched rectangle; marker is center of start chunk; not nearest globally'});
 }catch(e){session=null;self.postMessage({id,type:'error',error:String(e.stack??e)});}
 finally{active=null;}
};
