// Purposefully targeted challenge areas, not unbiased population accuracy estimates.
import fs from 'node:fs';import path from 'node:path';import {pathToFileURL} from 'node:url';
const [upstream,dataDir,seed,kind,out]=process.argv.slice(2);
process.env.TOOLS_DIR=path.resolve(dataDir);
const imp=p=>import(pathToFileURL(path.resolve(upstream,p)).href);
const {fileLoader}=await imp('tools/vtest/loader.mjs');
const {createChunkGenerator}=await imp('demo/vanilla/chunkgen.js');
const cg=createChunkGenerator(seed,fileLoader(),{dimension:'overworld'});
const candidates=[];
for(let i=0;i<160;i++){const x=32+((i*73+17)%193)-96,z=32+((i*127+53)%197)-98;candidates.push([x,z]);}
let found=null,checked=0;
for(const [cx,cz] of candidates){
 checked++;
 if(kind==='mountain'){
  const b=cg.biomes.getNoiseBiome(cx*4+2,30,cz*4+2);
  if(/(?:jagged_peaks|frozen_peaks|stony_peaks|windswept_hills|windswept_gravelly_hills|windswept_forest|meadow|grove|snowy_slopes|cherry_grove)$/.test(b)){found={cx,cz,biome:b};break;}
 }else{
  const c=cg.generateChunkNoFeatures(cx,cz,{keepChunk:false});
  const id='minecraft:raw_'+kind+'_block';let count=0;
  for(const v of c.blocks)if(c.states[v]===id)count++;
  if(count>0){found={cx,cz,rawBlockCount:count};break;}
 }
}
if(!found)throw Error('No targeted candidate after '+checked+' checks: '+kind);
const {cx,cz}=found,range=[cx-2,cz-2,cx+2,cz+2].join(',');
fs.writeFileSync(out,range);
console.log('TARGET_REPORT',JSON.stringify({seed,version:cg.gen.version,kind,checked,range,...found}));
