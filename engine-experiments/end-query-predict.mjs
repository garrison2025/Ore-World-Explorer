import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import {pathToFileURL} from 'node:url';
import {worldQuery} from './world-query.mjs';
const [upstream,dataDir,seed,dimension,outDir]=process.argv.slice(2);
process.env.TOOLS_DIR=path.resolve(dataDir);
const imp=p=>import(pathToFileURL(path.join(upstream,p)).href);
const {fileLoader}=await imp('tools/vtest/loader.mjs');
const {createChunkGenerator}=await imp('demo/vanilla/chunkgen.js');
const {createStructureGenerator}=await imp('demo/vanilla/structures/index.js');
const {parseNBT}=await imp('demo/nbt.js');
const loader=fileLoader(),cg=createChunkGenerator(seed,loader,{dimension});
const templates=id=>{const [ns,p]=id.split(':');return parseNBT(zlib.gunzipSync(fs.readFileSync(path.join(dataDir,'vanilla/data',ns,'structure',p+'.nbt'))));};
const sg=createStructureGenerator({seed,loader,generator:cg.gen,biomeSource:cg.biomes,templates,dimension});
if(dimension!=='end')throw Error('End only');
const ys=[32,64,112];
const target='end_city';
if(!target||!/^[a-z_]+$/.test(target))throw Error('Explicit target required');
const matches=id=>id==='minecraft:'+target||id.startsWith('minecraft:'+target+'_');
// Select a structure-positive window deterministically, not a random held-out sample.
let found=null;
for(let radius=64;radius<=128&&!found;radius++){
 for(let cx=-radius;cx<=radius&&!found;cx++)for(let cz=-radius;cz<=radius&&!found;cz++){
   if(Math.max(Math.abs(cx),Math.abs(cz))!==radius)continue;
   const starts=sg.startsInChunk(cx,cz);
   if(starts.some(s=>matches(s.structure)))found=[cx,cz];
 }
}
if(!found)throw Error('No structure-positive window within search bound');
const [cx,cz]=found,range=[cx-2,cz-2,cx+2,cz+2].join(',');
fs.mkdirSync(outDir,{recursive:true});
for(const y of ys){
 const q=worldQuery(cg,sg,range,y);
 if(!q.starts.some(s=>matches(s.id)))throw Error('Target missing in selected window');
 const report={version:cg.gen.version,seed,dimension,structures:true,selection:'target-positive predicted '+target+' window; not independent random sampling',...q};
 fs.writeFileSync(path.join(outDir,'world-query-'+y+'.json'),JSON.stringify(report,null,2));
 console.log('WORLD_QUERY_SELECTION',JSON.stringify({version:report.version,dimension,seed,range,y,target,points:q.points.length,starts:q.starts.map(s=>({id:s.id,cx:s.cx,cz:s.cz,pieceCount:s.pieceCount}))}));
}

const [a,b,c,d]=range.split(',').map(Number),chunks=[];for(let cx=a;cx<=c;cx++)for(let cz=b;cz<=d;cz++)chunks.push({cx,cz});fs.writeFileSync(path.join(outDir,'prediction.json'),JSON.stringify({dimension:'end',range,chunks}));
