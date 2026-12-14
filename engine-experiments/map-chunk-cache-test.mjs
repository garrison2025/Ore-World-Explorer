import assert from 'node:assert/strict';import {createMapChunkCache} from './map-chunk-cache.mjs';
let count=0;const generate=(cx,cz,y)=>({cx,cz,y,call:++count});const cache=createMapChunkCache(2);
const a=cache.get(0,0,64,generate);assert.equal(a.hit,false);assert.equal(cache.get(0,0,64,generate).value,a.value);
assert.equal(cache.get(0,0,65,generate).hit,false);assert.equal(cache.get(0,0,64,generate).hit,true);cache.get(1,0,64,generate);assert.equal(cache.size,2);assert.equal(cache.get(0,0,65,generate).hit,false);assert.equal(cache.size,2);
assert.equal(createMapChunkCache().get(0,0,64,generate).hit,false);
console.log('E46_MAP_CACHE_UNIT_PASS');
