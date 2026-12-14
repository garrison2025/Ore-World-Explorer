import assert from 'node:assert/strict';
import test from 'node:test';
import {observedVeinSegments as cluster} from './vein-segments.mjs';
const I='minecraft:deepslate_iron_ore',R='minecraft:raw_iron_block',C='minecraft:copper_ore';
test('face-connected segments join across negative chunk boundary and preserve raw counts',()=>{
 const p=[[-1,-20,0,I],[0,-20,0,R],[1,-20,0,I],[0,-19,1,I],[0,-21,0,C]];
 const a=cluster(p,[-1,0,0,0]);assert.equal(a.length,3);
 const iron=a.find(x=>x.observedBlocks===3);assert.equal(iron.oreBlocks,2);assert.equal(iron.rawBlocks,1);assert.equal(iron.completeVein,false);assert.equal(iron.touchesScanBoundary,true);
 assert.deepEqual(a,cluster(p.slice().reverse(),[-1,0,0,0]));
 assert.equal(a.reduce((s,x)=>s+x.observedBlocks,0),p.length);
});
test('does not merge same family through a diagonal or unobserved gap',()=>{
 assert.equal(cluster([[1,0,1,I],[2,0,2,I],[4,0,1,I]],[0,0,0,0]).length,3);
});
test('different families never merge',()=>assert.equal(cluster([[1,0,1,I],[2,0,1,C]],[0,0,0,0]).length,2));
test('interior segments remain incomplete',()=>{
 const a=cluster([[1,0,1,I],[2,0,1,I]],[0,0,0,0]);assert.equal(a[0].touchesScanBoundary,false);assert.equal(a[0].completeVein,false);
});
test('reject invalid/duplicate/non-source types',()=>{
 for(const p of [[[0,0,0,I],[0,0,0,R]],[[16,0,0,I]],[[1,0,1,'minecraft:diamond_ore']],[[1,320,1,I]]])assert.throws(()=>cluster(p,[0,0,0,0]));
});
