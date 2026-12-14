// Fresh mountain-region selection, independent of predicted ore counts.
import path from 'node:path';
import {pathToFileURL} from 'node:url';
const [root,data,seed]=process.argv.slice(2);
process.env.TOOLS_DIR=path.resolve(data);
const imp=p=>import(pathToFileURL(path.resolve(root,p)).href);
const {fileLoader}=await imp('tools/vtest/loader.mjs');
const {createChunkGenerator}=await imp('demo/vanilla/chunkgen.js');
const {searchRange,spiralLength}=await imp('demo/vanilla/biome-locate.js');
const cg=createChunkGenerator(seed,fileLoader(),{dimension:'overworld'});
const b=cg.biomes;
const mountain=new Set(['windswept_hills','windswept_gravelly_hills','windswept_forest','meadow','grove','snowy_slopes','jagged_peaks','frozen_peaks','stony_peaks','cherry_grove']);
const wanted=new Set(b.names.map((n,i)=>mountain.has(n.replace(/^minecraft:/,''))?i:-1).filter(i=>i>=0));
if(!wanted.size)throw Error('No eligible biome IDs');
const hit=searchRange(b.getNoiseBiomeId,wanted,0,160,0,0,spiralLength(256),{radius:8192,step:32,stepY:32,minY:63,maxY:319});
if(!hit)throw Error('No mountain biome found within fixed radius');
const cx=Math.floor(hit.x/16),cz=Math.floor(hit.z/16);
console.log(JSON.stringify({seed,biome:b.names[hit.biome],hit,range:[cx-4,cz-4,cx+5,cz+5].join(',')}));
