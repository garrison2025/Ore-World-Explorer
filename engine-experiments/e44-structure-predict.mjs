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

// Reuse the full generator for actual starts. Placement candidates only select bounded test windows.
if(dimension!=='overworld')throw Error('E44 covers Overworld structure families');
const targets={ancient_city:'ancient_cities',stronghold:'strongholds',mineshaft:'mineshafts',pillager_outpost:'pillager_outposts',ruined_portal:'ruined_portals',woodland_mansion:'woodland_mansions'};
const compare=(a,b)=>Math.max(...a.map(Math.abs))-Math.max(...b.map(Math.abs))||Math.hypot(...a)-Math.hypot(...b)||a[0]-b[0]||a[1]-b[1];
for(const [target,setName] of Object.entries(targets)){
 const set=sg.sets.get('minecraft:'+setName);
 if(!set)throw Error('Missing structure set '+setName);
 const placement=set.placement;
 const candidates=[];
 if(placement.type==='concentric_rings'){
  // First ring only, resolved using the actual biome-preferred ring algorithm.
  for(const g of sg.state.ringPositions(placement).slice(0,placement.spread))candidates.push(g.resolve());
 }else if(placement.type==='random_spread'){
  // Enumerate one candidate per placement grid cell, not every chunk in the world.
  const bound=target==='woodland_mansion'?2048:256;
  const cells=Math.ceil(bound/placement.spacing);
  for(let gx=-cells;gx<=cells;gx++)for(let gz=-cells;gz<=cells;gz++){
   const p=placement.potentialChunk(sg.state.seed,gx*placement.spacing,gz*placement.spacing);
   if(Math.max(...p.map(Math.abs))<=bound)candidates.push(p);
  }
 }else throw Error('Unsupported placement type '+placement.type);
 candidates.sort(compare);
 const registeredIds=new Set(set.structures.map(s=>s.id));
 console.log('E44_REGISTERED_IDS',JSON.stringify({target,ids:[...registeredIds]}));
 const matches=id=>registeredIds.has(id);
 let found=null;
 for(const [cx,cz] of candidates){
  if(!placement.isStructureChunk(sg.state,cx,cz))continue;
  if(sg.startsInChunk(cx,cz).some(st=>matches(st.structure))){found=[cx,cz];break;}
 }
 if(!found)throw Error('No selected positive window for '+target+' within bounded candidates');
 const [cx,cz]=found,range=[cx-2,cz-2,cx+2,cz+2].join(','),dir=path.join(outDir,target);
 fs.mkdirSync(dir,{recursive:true});
 const q=worldQuery(cg,sg,range,64);
 if(!q.starts.some(s=>matches(s.id)))throw Error('Target absent from selected rectangle');
 const report={version:cg.gen.version,seed,dimension,structures:true,selection:'target-positive predicted '+target+' window; not independent random sampling',...q};
 fs.writeFileSync(path.join(dir,'world-query-64.json'),JSON.stringify(report,null,2));
 const chunks=[];for(let x=cx-2;x<=cx+2;x++)for(let z=cz-2;z<=cz+2;z++)chunks.push({cx:x,cz:z});
 fs.writeFileSync(path.join(dir,'prediction.json'),JSON.stringify({dimension,range,chunks}));
 console.log('E44_SELECTION',JSON.stringify({target,version:report.version,seed,range,points:q.points.length,starts:q.starts.map(s=>({id:s.id,cx:s.cx,cz:s.cz,pieceCount:s.pieceCount}))}));
}
