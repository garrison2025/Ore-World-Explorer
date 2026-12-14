import {test} from 'node:test';
import assert from 'node:assert/strict';
import {reader,metrics,consensus,parseMetadata} from './strict-save.mjs';
import path from 'node:path';
test('independent run precision, recall and variation remain distinct',()=>{
 const p=new Set(['a','b','c']),a=new Set(['a','b','d']),b=new Set(['a','d','e']);
 const r=consensus(p,[a,b]);assert.equal(r.runs[0].precision,2/3);assert.equal(r.runs[1].recall,1/3);
 assert.equal(r.stablePresent,2);assert.equal(r.variable,2);assert.equal(r.stableMissed,1);assert.equal(r.notInAnyReference,1);
 assert.equal(metrics(new Set(),new Set()).precision,null);assert.throws(()=>consensus(p,[]));
});
const upstream=process.env.UPSTREAM,fixture=process.env.FIXTURE;
for(const [version,dv] of [['1.21.11',4671],['26.3',5023]]){
 test('real saved Anvil chunk '+version,{skip:!upstream||!fixture},async()=>{
   const r=await reader(upstream),dir=path.join(fixture,'test/fixtures',version,'region');
   const c=r.checkedChunk(dir,0,0,dv);
   assert.equal(c.blockAt(0,9,0),'minecraft:stone');
   assert.equal(c.blockAt(10,10,2).split('[')[0],'minecraft:chest');
   assert.equal(c.blockAt(14,10,5).split('[')[0],'minecraft:furnace');
   assert.throws(()=>r.checkedChunk(dir,0,0,dv+1));
   assert.throws(()=>r.checkedChunk(dir,31,31,dv));
 });
}

const generator=(d)=>({type:'minecraft:noise',settings:'minecraft:'+d,biome_source:{type:'minecraft:multi_noise',preset:'minecraft:'+d}});
const settings={seed:-9223372036854775808n,dimensions:{'minecraft:overworld':{generator:generator('overworld')},'minecraft:the_nether':{generator:generator('nether')}}};
const meta=(version,dv)=>({Version:{Name:version,Id:dv,Snapshot:0},DataPacks:{Enabled:['vanilla']},WasModded:0});
test('legacy 1.21.11 generate_features field',()=>{assert.deepEqual(parseMetadata(meta('1.21.11',4671),{...settings,generate_features:1},false),{seed:'-9223372036854775808',version:'1.21.11',dataVersion:4671,structures:true})});
test('26.x generate_structures and patch zero normalization',()=>{assert.equal(parseMetadata(meta('26.3.0',5023),{...settings,generate_structures:0},true).version,'26.3');assert.equal(parseMetadata(meta('26.3',5023),{...settings,generate_structures:0},true).structures,false)});
test('reject wrong field, modified worlds and bonus chest',()=>{assert.throws(()=>parseMetadata(meta('1.21.11',4671),{...settings,generate_structures:1},false));assert.throws(()=>parseMetadata({...meta('26.3',5023),WasModded:1},{...settings,generate_structures:1},true));assert.throws(()=>parseMetadata(meta('26.3',5023),{...settings,generate_structures:1,bonus_chest:1},true))});
