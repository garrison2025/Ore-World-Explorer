import {terrainCache} from '/engine-experiments/terrain-cache.mjs';
import {oreBlockId} from '/engine-experiments/ore-id.mjs';
import {readJarFiles} from '/seedcraft/demo/jar.js';
import {createChunkGenerator} from '/seedcraft/demo/vanilla/chunkgen.js';
import {createDecorator} from '/seedcraft/demo/vanilla/decorate.js';
import {createStructureGenerator} from '/seedcraft/demo/vanilla/structures/index.js';
import {createPlacer} from '/seedcraft/demo/vanilla/structures/place.js';
import {gunzipSync} from '/seedcraft/demo/inflate.js';
import {parseNBT} from '/seedcraft/demo/nbt.js';
// Research worker. One immutable world session, ordinary worker, no shared buffers.
let session=null,active=null;
const yieldTask=()=>new Promise(r=>setTimeout(r,0));
async function open(seed,version,dimension){
 const t=performance.now();
 const result=await readJarFiles({version,match:/^data\/minecraft\//,tag:'ore-e09-'+version.replaceAll('.','-')});
 const files=result.files,decoder=new TextDecoder(),jsons=new Map();
 const raw=p=>{const v=files.get('data/'+p);if(!v)throw Error('missing '+p);return v;};
 let loader={version,json(p){if(!jsons.has(p))jsons.set(p,JSON.parse(decoder.decode(raw(p))));return jsons.get(p);}};
 if(version==='1.21.11'){const {legacyLoader}=await import('/seedcraft/demo/vanilla/legacy/data.js');loader=legacyLoader(loader);loader.version=version;}
 const cg=createChunkGenerator(seed,loader,{dimension});
 if(cg.gen.version!==version)throw Error('version mismatch');
 const cache=terrainCache(cg,32*1024*1024);
 const deco=createDecorator(cache.generator,loader,{mode:'isolated',order:'xz',cacheChunks:96,hot:32,finalsCache:4});
 const templates=id=>{const [ns,p]=id.split(':');return parseNBT(gunzipSync(raw(ns+'/structure/'+p+'.nbt')));};
 const sg=createStructureGenerator({seed,loader,generator:cg.gen,biomeSource:cg.biomes,templates,dimension});
 deco.setStructures({sg,placer:createPlacer(sg,deco.B)});
 const selected=new Set((dimension==='overworld'?['diamond_ore','iron_ore','gold_ore','copper_ore','coal_ore','emerald_ore','redstone_ore','lapis_ore'].flatMap(s=>[s,'deepslate_'+s]).concat(['raw_iron_block','raw_copper_block']):['ancient_debris','nether_gold_ore','nether_quartz_ore']).map(s=>'minecraft:'+s));
 return {key:JSON.stringify([seed,version,dimension,'official','structures','isolated','xz']),cache,deco,selected,finals:new Map(),delivery:result.source,setupMs:Math.round(performance.now()-t)};
}
self.onmessage=async({data:m})=>{
 if(m.type==='cancel'){if(active?.id===m.id)active.cancelled=true;return;}
 const {id,seed,version,dimension,range}=m;
 if(active){self.postMessage({id,type:'error',error:'worker busy'});return;}
 const token={id,cancelled:false};active=token;
 const started=performance.now();
 try{
  if(typeof id!=='string'||typeof seed!=='string'||!(/^-?\d+$/.test(seed))||BigInt.asIntN(64,BigInt(seed))!==BigInt(seed)||!['1.21.11','26.3','26.4'].includes(version)||!['overworld','nether'].includes(dimension))throw Error('invalid request');
  const [x0,z0,x1,z1]=range.split(',').map(Number);
  if(![x0,z0,x1,z1].every(Number.isSafeInteger)||x1<x0||z1<z0||(x1-x0+1)*(z1-z0+1)>100)throw Error('invalid range');
  const worldKey=JSON.stringify([seed,version,dimension,'official','structures','isolated','xz']);
  const reused=session?.key===worldKey;
  if(!reused){session=null;session=await open(seed,version,dimension);}
  const s=session,targets=[],points=[];let hits=0,firstMs=null;
  // Center-first only affects order of isolated requests; parity tested against xz.
  for(let cx=x0;cx<=x1;cx++)for(let cz=z0;cz<=z1;cz++)targets.push([cx,cz]);
  const mx=(x0+x1)/2,mz=(z0+z1)/2;
  targets.sort((a,b)=>(a[0]-mx)**2+(a[1]-mz)**2-((b[0]-mx)**2+(b[1]-mz)**2)||a[0]-b[0]||a[1]-b[1]);
  for(const [cx,cz] of targets){
   if(token.cancelled){session=null;self.postMessage({id,type:'cancelled',completed:points.length});return;}
   const k=cx+','+cz;let chunk=s.finals.get(k);
   if(chunk){hits++;s.finals.delete(k);}else{
    const c=s.deco.decorateChunk(cx,cz);chunk=[];
    for(let i=0;i<c.blocks.length;i++){const b=oreBlockId(c.states[c.blocks[i]]);if(s.selected.has(b))chunk.push([cx*16+i%16,c.minY+Math.floor(i/256),cz*16+Math.floor(i/16)%16,b]);}
   }
   s.finals.set(k,chunk);while(s.finals.size>64)s.finals.delete(s.finals.keys().next().value);
   points.push(...chunk);
   firstMs??=Math.round(performance.now()-started);
   self.postMessage({id,type:'partial',cx,cz,points:chunk,done:points.length});
   await yieldTask();
  }
  if(token.cancelled){session=null;self.postMessage({id,type:'cancelled'});return;}
  if(s.deco.K.missing?.size)throw Error('unimplemented feature types');
  self.postMessage({id,type:'complete',points,firstMs,elapsedMs:Math.round(performance.now()-started),reused,hits,targets:targets.length,cache:s.cache.stats(),finalEntries:s.finals.size,setupMs:reused?0:s.setupMs,delivery:reused?'session':s.delivery});
 }catch(e){session=null;self.postMessage({id,type:'error',error:String(e.stack??e)});}
 finally{active=null;}
};
