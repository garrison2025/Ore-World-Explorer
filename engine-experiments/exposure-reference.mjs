import {oreBlockId} from './ore-id.mjs';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {terrainCache} from './terrain-cache.mjs';
import path from 'node:path';
import zlib from 'node:zlib';
import {pathToFileURL} from 'node:url';
const [upstream, dataDir, seed, dimension, outDir, mode='shared', range='-1,-1,1,1', profile='no-structures', order='xz', budget='0'] = process.argv.slice(2);
if (!['overworld','nether'].includes(dimension) || !['shared','isolated'].includes(mode)) throw Error('unsupported experiment');
if (!/^-?\d+$/.test(seed) || BigInt(seed)!==BigInt.asIntN(64,BigInt(seed))) throw Error('seed invalid');
if (!['no-structures','structures'].includes(profile)||!['xz','reverse','zx'].includes(order)) throw Error('invalid profile or order');
const root = path.resolve(upstream);
const imp = p => import(pathToFileURL(path.join(root,p)).href);
process.env.TOOLS_DIR=path.resolve(dataDir);
const {fileLoader}=await imp('tools/vtest/loader.mjs');
const {createChunkGenerator}=await imp('demo/vanilla/chunkgen.js');
const {createDecorator}=await imp('demo/vanilla/decorate.js');
const {createStructureGenerator}=await imp('demo/vanilla/structures/index.js');
const {createPlacer}=await imp('demo/vanilla/structures/place.js');
const {parseNBT}=await imp('demo/nbt.js');
const loader=fileLoader();
const cg=createChunkGenerator(seed,loader,{dimension});
// Research observer, synchronous and scoped to one no-features generation.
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
// Maintain the same bounded cache, including cloned provenance maps per record.
const cache=terrainCache(cg,Number(budget)*1024*1024);
let terrainMs=0,terrainCalls=0;
const original=cache.generator.generateChunkNoFeatures;
cache.generator.generateChunkNoFeatures=function(...args){
 const t=performance.now();
 try{return original.apply(this,args);}
 finally{terrainMs+=performance.now()-t;terrainCalls++;}
};
const deco=createDecorator(cache.generator,loader,{mode,cacheChunks:96,hot:32,finalsCache:4});
const templates=id=>{const [ns,p]=id.split(':');return parseNBT(zlib.gunzipSync(fs.readFileSync(path.join(dataDir,'vanilla/data',ns,'structure',p+'.nbt'))));};
const sg=createStructureGenerator({seed,loader,generator:cg.gen,biomeSource:cg.biomes,templates,dimension});
deco.setTemplatePlacer(createPlacer(sg,deco.B));
if(profile==='structures')deco.setStructures({sg,placer:createPlacer(sg,deco.B)});
const selected=dimension==='overworld'?['diamond_ore','iron_ore','gold_ore','copper_ore','coal_ore','emerald_ore','redstone_ore','lapis_ore'].flatMap(s=>[s,'deepslate_'+s]).concat(['raw_iron_block','raw_copper_block']):['ancient_debris','nether_gold_ore','nether_quartz_ore'];
const allowed=new Set(selected.map(s=>'minecraft:'+s));
const [x0,z0,x1,z1]=range.split(',').map(Number);
if (![x0,z0,x1,z1].every(Number.isSafeInteger)||x1<x0||z1<z0||(x1-x0+1)*(z1-z0+1)>100) throw Error('invalid bounded rectangle');
fs.mkdirSync(outDir,{recursive:true});
const report={seed,dimension,mode,oreIds:[...allowed],version:cg.gen.version??process.env.VERSION,structures:profile==='structures',order,range,source:JSON.parse(fs.readFileSync(path.join(dataDir,'source.json'),'utf8')),chunks:[],counts:{},elapsedMs:0};
const points=[],veinPoints=[],section=[],finalChunks=new Map();
const sectionZ=Number(process.env.SECTION_Z);
if(!Number.isSafeInteger(sectionZ)||sectionZ<z0*16||sectionZ>z1*16+15)throw Error('SECTION_Z required');
let decorationMs=0,scanMs=0,hashMs=0;
const start=performance.now();
const targets=[];for(let cx=x0;cx<=x1;cx++)for(let cz=z0;cz<=z1;cz++)targets.push([cx,cz]);
if(order==='reverse')targets.reverse();if(order==='zx')targets.sort((a,b)=>a[1]-b[1]||a[0]-b[0]);
for(const [cx,cz] of targets){
 const t=performance.now(),c=deco.decorateChunk(cx,cz);
 decorationMs+=performance.now()-t;const scanStart=performance.now();
 finalChunks.set(cx+','+cz,{minY:c.minY,height:c.height,states:c.states.slice(),blocks:c.blocks.slice()});
 if(Math.floor(sectionZ/16)===cz)for(let x=0;x<16;x++)for(let y=0;y<c.height;y++)section.push([cx*16+x,c.minY+y,sectionZ,c.states[c.blocks[y*256+(sectionZ&15)*16+x]]]);
 if(c.blocks.length!==c.height*256||!Array.isArray(c.states)) throw Error('invalid chunk');
 const counts={};
 for(let i=0;i<c.blocks.length;i++){
   const rawState=c.states[c.blocks[i]];
   const block=oreBlockId(rawState);
   if(!allowed.has(block))continue;
   if(rawState!==block){report.normalizedStates??={};report.normalizedStates[rawState]=(report.normalizedStates[rawState]??0)+1;}
   const x=cx*16+(i%16),z=cz*16+(Math.floor(i/16)%16),y=c.minY+Math.floor(i/256);
   points.push([x,y,z,block]);
   if(c.veinSources?.get(i)===block)veinPoints.push([x,y,z,block]);
   counts[block]=(counts[block]??0)+1;
   report.counts[block]=(report.counts[block]??0)+1;
 }
 scanMs+=performance.now()-scanStart;const hashStart=performance.now();
 const digest=createHash('sha256');
 // Canonical block state names, not dynamically assigned numeric IDs.
 for(let i=0;i<c.blocks.length;i+=4096)digest.update(Array.from(c.blocks.subarray(i,i+4096),id=>c.states[id]).join('\n')+'\n');
 const row={cx,cz,ms:Math.round(performance.now()-t),counts,blockHash:digest.digest('hex')};
 hashMs+=performance.now()-hashStart;
 report.chunks.push(row);console.log('CHUNK',JSON.stringify(row));
}
if(deco.K.missing?.size) throw Error('Unimplemented feature types: '+[...deco.K.missing.keys()].join(','));
report.elapsedMs=Math.round(performance.now()-start);
report.timings={terrainMs,terrainCalls,decorationMs,scanMs,hashMs};
report.engineStats=deco.stats;report.terrainCache=cache.stats();report.oreBlocks=points.length;
report.peakRssBytes=process.resourceUsage().maxRSS*1024;
fs.writeFileSync(path.join(outDir,'prediction.json'),JSON.stringify({...report,points,veinPoints},null,2));
fs.writeFileSync(path.join(outDir,'section-reference.json'),JSON.stringify(section));
const exposure=points.map(p=>{
 const [x,y,z]=p;let unknown=false,exposed=false;
 for(const [dx,dy,dz] of [[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]]){
  const a=x+dx,b=y+dy,d=z+dz,c=finalChunks.get(Math.floor(a/16)+','+Math.floor(d/16));
  if(!c||b<c.minY||b>=c.minY+c.height){unknown=true;continue;}
  const id=c.states[c.blocks[(b-c.minY)*256+(d&15)*16+(a&15)]];
  if(['minecraft:air','minecraft:cave_air','minecraft:void_air'].includes(id.split('[')[0]))exposed=true;
 }
 return [...p,exposed?'exposed':unknown?'unknown':'buried'];
});
fs.writeFileSync(path.join(outDir,'exposure-reference.json'),JSON.stringify(exposure));
console.log('VEIN_SOURCE_REPORT',JSON.stringify({version:report.version,seed,range,total:veinPoints.length,byBlock:Object.fromEntries([...allowedVein].map(id=>[id,veinPoints.filter(p=>p[3]===id).length]))}));
console.log('PREDICTION_REPORT',JSON.stringify(report));
if(report.version!==report.source.version)throw Error('Version mismatch: '+report.version+' vs '+report.source.version);
