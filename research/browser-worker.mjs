import {readJarFiles} from '/seedcraft/demo/jar.js';
import {createChunkGenerator} from '/seedcraft/demo/vanilla/chunkgen.js';
import {createDecorator} from '/seedcraft/demo/vanilla/decorate.js';
import {createStructureGenerator} from '/seedcraft/demo/vanilla/structures/index.js';
import {createPlacer} from '/seedcraft/demo/vanilla/structures/place.js';
import {gunzipSync} from '/seedcraft/demo/inflate.js';
import {parseNBT} from '/seedcraft/demo/nbt.js';
self.onmessage=async({data:{seed,dimension,source}})=>{
 try{
 const t0=performance.now();
 let files, delivery;
 if(source==='official'){
   const result=await readJarFiles({version:'26.3',match:/^data\/minecraft\//,tag:'ore-e02-26-3'});
   files=result.files; delivery=result.source;
 }else{
   const response=await fetch('/fixture.json');
   if(!response.ok)throw Error('fixture '+response.status);
   const fixture=await response.json();
   files=new Map(Object.entries(fixture).map(([k,v])=>[k,Uint8Array.from(atob(v),c=>c.charCodeAt(0))]));
   delivery='ci-only-local-fixture';
 }
 const dataMs=Math.round(performance.now()-t0),decoder=new TextDecoder(),jsons=new Map();
 const raw=p=>{const v=files.get('data/'+p);if(!v)throw Error('missing '+p);return v;};
 const loader={json(p){if(!jsons.has(p))jsons.set(p,JSON.parse(decoder.decode(raw(p))));return jsons.get(p);}};
 const t=performance.now();
 const cg=createChunkGenerator(seed,loader,{dimension});
 const deco=createDecorator(cg,loader,{mode:'shared',cacheChunks:96,hot:32,finalsCache:4});
 const templates=id=>{const [ns,p]=id.split(':');return parseNBT(gunzipSync(raw(ns+'/structure/'+p+'.nbt')));};
 const sg=createStructureGenerator({seed,loader,generator:cg.gen,biomeSource:cg.biomes,templates,dimension});
 deco.setTemplatePlacer(createPlacer(sg,deco.B));
 const selected=new Set((dimension==='overworld'?['diamond_ore','deepslate_diamond_ore']:['ancient_debris']).map(s=>'minecraft:'+s));
 const points=[];
 for(let cx=-2;cx<=2;cx++)for(let cz=-2;cz<=2;cz++){
   const c=deco.decorateChunk(cx,cz);
   for(let i=0;i<c.blocks.length;i++){const block=c.states[c.blocks[i]];if(selected.has(block))points.push([cx*16+i%16,c.minY+Math.floor(i/256),cz*16+(Math.floor(i/16)%16),block]);}
 }
 if(deco.K.missing?.size)throw Error('Unimplemented: '+[...deco.K.missing.keys()].join(','));
 self.postMessage({ok:true,seed,dimension,delivery,dataMs,elapsedMs:Math.round(performance.now()-t),points,crossOriginIsolated:self.crossOriginIsolated});
 }catch(e){self.postMessage({ok:false,error:String(e.stack??e)});}
};
