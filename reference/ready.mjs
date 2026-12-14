import fs from 'node:fs';import path from 'node:path';import {pathToFileURL} from 'node:url';
const [upstream,world,predPath]=process.argv.slice(2);
const {readChunk}=await import(pathToFileURL(path.resolve(upstream,'tools/anvil.mjs')).href);
const p=JSON.parse(fs.readFileSync(predPath,'utf8'));
const dim=p.dimension==='overworld'?'overworld':'the_nether';
const modern=path.join(world,'dimensions/minecraft',dim,'region');
const dir=fs.existsSync(modern)?modern:path.join(world,...(dim==='overworld'?[]:['DIM-1']),'region');
let missing=0;
for(const {cx,cz} of p.chunks){try{const c=readChunk(dir,cx,cz);if(!c||c.status!=='minecraft:full'||c.raw.xPos!==cx||c.raw.zPos!==cz)missing++;}catch{missing++;}}
console.log('REFERENCE_READINESS',p.dimension,p.chunks.length-missing,p.chunks.length);
if(missing)process.exitCode=2;
