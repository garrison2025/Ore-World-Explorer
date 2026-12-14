import assert from 'node:assert/strict';
import {exposureSnapshot,resolveExposure} from './final-exposure.mjs';
const states=['minecraft:stone','minecraft:air','minecraft:water','minecraft:cave_air'];
function chunk(){return {minY:0,height:16,states,blocks:new Uint16Array(4096)};}
const a=chunk(),b=chunk(),p=[[15,8,8,'minecraft:diamond_ore'],[0,8,8,'minecraft:diamond_ore'],[5,8,5,'minecraft:diamond_ore'],[8,8,8,'minecraft:diamond_ore']];
b.blocks[8*256+8*16]=1;a.blocks[8*256+5*16+6]=3;a.blocks[8*256+8*16+9]=2;
const aSnap=exposureSnapshot(a,0,0,p),bSnap=exposureSnapshot(b,1,0,[]);
assert.deepEqual(resolveExposure([aSnap]).map(p=>p[4]),['unknown','unknown','exposed','buried']);
assert.deepEqual(resolveExposure([aSnap,bSnap]).map(p=>p[4]),['exposed','unknown','exposed','buried']);
b.blocks[8*256+8*16]=0;assert.equal(resolveExposure([aSnap,exposureSnapshot(b,1,0,[])])[0][4],'buried');
console.log('EXPOSURE_UNIT_TEST',JSON.stringify({crossChunk:true,unknownBoundary:true,caveAir:true,waterNotAir:true,reclassified:true}));
