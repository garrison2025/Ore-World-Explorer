// Independent, read-only validation of already existing authorized world saves.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';

// 26.1 renamed generate_features and moved the settings to a separate file.
export function parseMetadata(D,S,modern){
   if(!D||typeof S?.seed!=='bigint')throw Error('Missing world settings');
   const flag=modern?S.generate_structures:S.generate_features;
   if(![0,1].includes(flag))throw Error('Missing structure flag');
   if(S.bonus_chest===1)throw Error('Bonus chest profile unsupported');
   const g=S.dimensions?.['minecraft:overworld']?.generator;
   const n=S.dimensions?.['minecraft:the_nether']?.generator;
   if(g?.type!=='minecraft:noise'||g.settings!=='minecraft:overworld'||g.biome_source?.type!=='minecraft:multi_noise'||g.biome_source?.preset!=='minecraft:overworld'||n?.type!=='minecraft:noise'||n.settings!=='minecraft:nether'||n.biome_source?.type!=='minecraft:multi_noise'||n.biome_source?.preset!=='minecraft:nether')throw Error('Unsupported non-default world generator');
   const e=S.dimensions?.['minecraft:the_end']?.generator;
   if(e?.type!=='minecraft:noise'||e.settings!=='minecraft:end'||e.biome_source?.type!=='minecraft:the_end')throw Error('Unsupported End generator');
   if(D.WasModded===1||D.Version?.Snapshot===1||(D.DataPacks?.Enabled??[]).some(x=>x!=='vanilla')||(D.enabled_features??[]).some(x=>x!=='minecraft:vanilla'))throw Error('Modded, snapshot or non-vanilla data pack');
   const rawVersion=D.Version?.Name;
   const version=typeof rawVersion==='string'&&/^26\.\d+\.0$/.test(rawVersion)?rawVersion.slice(0,-2):rawVersion;
   if(!version||!Number.isSafeInteger(D.DataVersion??D.Version.Id))throw Error('Missing version metadata');
   if(modern!==version.startsWith('26.'))throw Error('Version/settings format mismatch');
   return {seed:S.seed.toString(),version,dataVersion:D.DataVersion??D.Version.Id,structures:Boolean(flag)};
}
export async function reader(upstream){
 const mod=p=>import(pathToFileURL(path.resolve(upstream,p)).href);
 const {readChunk}=await mod('tools/anvil.mjs');
 const {parseNBT}=await mod('demo/nbt.js');
 const readDat=p=>parseNBT(zlib.gunzipSync(fs.readFileSync(p),{maxOutputLength:32*1024*1024}));
 function metadata(world){
   const D=readDat(path.join(world,'level.dat')).Data;
   if(!D)throw Error('Missing level metadata');
   const f=path.join(world,'data/minecraft/world_gen_settings.dat');
   const modern=fs.existsSync(f);
   return parseMetadata(D,modern?readDat(f).data:D.WorldGenSettings,modern);
 }
 function checkedChunk(dir,cx,cz,dataVersion){
   const f=path.join(dir,'r.'+Math.floor(cx/32)+'.'+Math.floor(cz/32)+'.mca');
   const region=fs.readFileSync(f);
   if(region.length<8192||region.length%4096!==0)throw Error('Invalid region length');
   const i=((cx&31)+(cz&31)*32)*4,sector=region.readUIntBE(i,3),count=region[i+3],offset=sector*4096;
   if(sector<2||count<1||offset+count*4096>region.length)throw Error('Missing or truncated chunk '+cx+','+cz);
   const len=region.readUInt32BE(offset),codec=region[offset+4];
   if(len<2||len+4>count*4096||![1,2,3].includes(codec))throw Error('Unsupported external/LZ4 or malformed chunk');
   // readChunk is pinned upstream. Reject inconsistent palettes before its block accessor can interpret them.
   const c=readChunk(dir,cx,cz);
   if(!c||c.status!=='minecraft:full'||c.raw.xPos!==cx||c.raw.zPos!==cz||c.raw.DataVersion!==dataVersion)throw Error('Chunk not FULL, coordinate or data version mismatch: '+cx+','+cz);
   const seen=new Set();
   for(const s of c.raw.sections??[]){
     if(!Number.isInteger(s.Y)||seen.has(s.Y))throw Error('Invalid section index');
     seen.add(s.Y);
     const b=s.block_states;
     if(!b)continue;
     const p=b.palette;
     if(!Array.isArray(p)||p.length<1||p.length>4096)throw Error('Invalid block palette');
     if(p.length>1){
       const bits=Math.max(4,Math.ceil(Math.log2(p.length))),per=Math.floor(64/bits);
       if(!(b.data instanceof BigInt64Array)||b.data.length!==Math.ceil(4096/per))throw Error('Invalid block state packing');
       const mask=(1n<<BigInt(bits))-1n;
       for(let k=0;k<4096;k++){
         if(Number((BigInt.asUintN(64,b.data[Math.floor(k/per)])>>BigInt(k%per*bits))&mask)>=p.length)throw Error('Invalid palette index');
       }
     }
   }
   if(!seen.size)throw Error('Missing sections');
   return c;
 }
 function regionDir(world,dimension){
   if(dimension!=='end')throw Error('End only');const dim='the_end';
   const modern=path.join(world,'dimensions/minecraft',dim,'region');
   return fs.existsSync(modern)?modern:path.join(world,'DIM1','region');
 }
 return {metadata,checkedChunk,regionDir};
}
export function metrics(pred,actual){
 let tp=0;for(const p of pred)if(actual.has(p))tp++;
 return {tp,fp:pred.size-tp,fn:actual.size-tp,predicted:pred.size,reference:actual.size,precision:pred.size?tp/pred.size:null,recall:actual.size?tp/actual.size:null};
}
export function consensus(pred,references){
 if(!references.length)throw Error('No independent references');
 const union=new Set(references.flatMap(r=>[...r]));
 const intersection=new Set([...references[0]].filter(k=>references.every(r=>r.has(k))));
 return {runs:references.map(r=>metrics(pred,r)),stablePresent:intersection.size,variable:union.size-intersection.size,
 stableMissed:[...intersection].filter(k=>!pred.has(k)).length,notInAnyReference:[...pred].filter(k=>!union.has(k)).length};
}
export function sha256(p){return createHash('sha256').update(fs.readFileSync(p)).digest('hex')}
