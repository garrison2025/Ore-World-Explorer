import fs from 'node:fs';
import assert from 'node:assert/strict';
import {reader,consensus} from './strict-save.mjs';
import {oreBlockId} from '../engine-experiments/ore-id.mjs';
const [upstream,predPath,tracePath,...worlds]=process.argv.slice(2);
const p=JSON.parse(fs.readFileSync(predPath,'utf8'));
assert.equal(worlds.length,2);
assert.notEqual(fs.realpathSync(worlds[0]),fs.realpathSync(worlds[1]));
const lines=fs.readFileSync(tracePath,'utf8').split(/\r?\n/);
assert.ok(!lines.some(x=>/^VEIN_(HOOK|OBSERVE)_ERROR /.test(x)),'Official observer failure');
const pids=lines.filter(x=>x.startsWith('VEIN_AGENT ')).map(x=>x.split(' ')[1]);
assert.equal(pids.length,2);assert.equal(new Set(pids).size,2);
for(const pid of pids)assert.equal(lines.filter(x=>x==='VEIN_HOOK '+pid+' 1').length,1,'Missing unique hook');
const byPid=new Map(pids.map(x=>[x,new Set()]));
for(const line of lines.filter(x=>x.startsWith('VEIN_RETURN '))){
 const [,pid,x,y,z,id]=line.split(' ');assert.ok(byPid.has(pid));
 byPid.get(pid).add(JSON.stringify([+x,+y,+z,id]));
}
const {metadata,checkedChunk,regionDir}=await reader(upstream);
const candidates=pids.map(pid=>byPid.get(pid)),survivors=[];
for(let i=0;i<2;i++){
 const w=worlds[i],m=metadata(w),chunks=new Map(),set=new Set();
 for(const k of ['seed','version','structures'])assert.equal(m[k],p[k]);
 const dir=regionDir(w,'overworld');
 assert.ok(candidates[i].size>0,'Empty official source return trace');
 for(const k of candidates[i]){
   const [x,y,z,id]=JSON.parse(k),cx=Math.floor(x/16),cz=Math.floor(z/16),ck=cx+','+cz;
   let c=chunks.get(ck);if(!c){c=checkedChunk(dir,cx,cz,m.dataVersion);chunks.set(ck,c);}
   if(oreBlockId(c.blockAt(x&15,y,z&15))===id)set.add(k);
 }
 assert.ok(set.size>0,'Empty return/final-state intersection');
 survivors.push(set);
}
const predicted=new Set(p.veinPoints.map(q=>JSON.stringify(q)));
assert.equal(predicted.size,p.veinPoints.length);
const ids=[...new Set([...predicted,...survivors[0],...survivors[1]].map(k=>JSON.parse(k)[3]))].sort();
const filter=(s,id)=>new Set([...s].filter(k=>JSON.parse(k)[3]===id));
const report={version:p.version,seed:p.seed,range:p.range,scope:'official observed vein rule returns intersected with final save state; not proof of same-state overwrite or actual write provenance',officialReturnCounts:candidates.map(s=>s.size),officialSurvivorCounts:survivors.map(s=>s.size),aggregate:consensus(predicted,survivors),byBlock:Object.fromEntries(ids.map(id=>[id,consensus(filter(predicted,id),survivors.map(s=>filter(s,id)))]))};
console.log('OFFICIAL_VEIN_RETURN_COMPARE',JSON.stringify(report));
fs.writeFileSync('results/official-vein-compare.json',JSON.stringify(report,null,2));
