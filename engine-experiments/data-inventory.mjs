import {oreBlockId} from './ore-id.mjs';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {terrainCache} from './terrain-cache.mjs';
import path from 'node:path';
import zlib from 'node:zlib';
import {pathToFileURL,fileURLToPath} from 'node:url';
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
// Instrument actual file reads, including legacy loader's underlying paths.
const dataRoot=path.resolve(dataDir,'vanilla/data');
const records=new Map(),originalRead=fs.readFileSync;
fs.readFileSync=function(file,...args){
 let filename;
 try{filename=file instanceof URL?fileURLToPath(file):typeof file==='string'?path.resolve(file):null;}catch{}
 const inData=filename&&filename.startsWith(dataRoot+path.sep);
 if(!inData)return originalRead.call(this,file,...args);
 const name=path.relative(dataRoot,filename).split(path.sep).join('/');
 let rec=records.get(name);
 if(!rec){rec={path:name,reads:0,missing:0,bytes:null,sha256:null,source:'official Mojang client JAR',redistribution:'unverified; do not redistribute'};records.set(name,rec);}
 rec.reads++;
 try{
   const value=originalRead.call(this,file,...args);
   if(rec.sha256===null){
     const bytes=Buffer.isBuffer(value)?value:originalRead.call(this,file);
     rec.bytes=bytes.length;rec.sha256=createHash('sha256').update(bytes).digest('hex');
   }
   return value;
 }catch(e){rec.missing++;throw e;}
};
const loader=fileLoader();
const cg=createChunkGenerator(seed,loader,{dimension});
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
const points=[];
let decorationMs=0,scanMs=0,hashMs=0;
const start=performance.now();
const targets=[];for(let cx=x0;cx<=x1;cx++)for(let cz=z0;cz<=z1;cz++)targets.push([cx,cz]);
if(order==='reverse')targets.reverse();if(order==='zx')targets.sort((a,b)=>a[1]-b[1]||a[0]-b[0]);
for(const [cx,cz] of targets){
 const t=performance.now(),c=deco.decorateChunk(cx,cz);
 decorationMs+=performance.now()-t;const scanStart=performance.now();
 if(c.blocks.length!==c.height*256||!Array.isArray(c.states)) throw Error('invalid chunk');
 const counts={};
 for(let i=0;i<c.blocks.length;i++){
   const rawState=c.states[c.blocks[i]];
   const block=oreBlockId(rawState);
   if(!allowed.has(block))continue;
   if(rawState!==block){report.normalizedStates??={};report.normalizedStates[rawState]=(report.normalizedStates[rawState]??0)+1;}
   const x=cx*16+(i%16),z=cz*16+(Math.floor(i/16)%16),y=c.minY+Math.floor(i/256);
   points.push([x,y,z,block]);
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
fs.writeFileSync(path.join(outDir,'prediction.json'),JSON.stringify({...report,points},null,2));
console.log('PREDICTION_REPORT',JSON.stringify(report));
fs.readFileSync=originalRead;
const files=[...records.values()].sort((a,b)=>a.path.localeCompare(b.path));
const category=p=>p.split('/').slice(1,p.includes('/worldgen/')?3:p.includes('/tags/')?3:2).join('/');
const groups={};
for(const v of files){
 const k=category(v.path),g=groups[k]??={files:0,missing:0,bytes:0};
 if(v.sha256===null)g.missing++;else{g.files++;g.bytes+=v.bytes;}
}
const inventory={version:report.version,seed,dimension,range,source:report.source,scope:'observed reads only, not complete dependency closure or permission',groups,files};
fs.writeFileSync(path.join(outDir,'data-inventory.json'),JSON.stringify(inventory,null,2));
console.log('DATA_INVENTORY_SUMMARY',JSON.stringify({version:report.version,seed,dimension,range,groups,uniquePresent:files.filter(v=>v.sha256!==null).length,uniqueMissing:files.filter(v=>v.sha256===null).length}));
if(report.version!==report.source.version)throw Error('Version mismatch: '+report.version+' vs '+report.source.version);
