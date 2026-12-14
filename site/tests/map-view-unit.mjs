import assert from 'node:assert/strict';import {viewportPlan,pointAt,overviewPlan,rasterCache} from '../../research/workbench/map-view.mjs';
for(const [w,h] of [[1000,500],[390,420],[500,1000],[320,320]])for(const x of [-29999800,-17,0,15,29999800]){const p=viewportPlan(x,-17,w,h,.1);assert.ok(p.chunks<=81);assert.ok(p.bounds[0]<=Math.floor(x/16)&&p.bounds[2]>=Math.floor(x/16));assert.deepEqual(pointAt(p,w,h,w/2,h/2),{x,z:-17});}
const p=viewportPlan(0,0,640,480,8);assert.equal(pointAt(p,640,480,400,320).x,10);
const q=overviewPlan({effectiveRadius:512,origin:{x:0,z:0},rows:[{x:0,z:0},{x:512,z:0}]});assert.equal(q.points[0].x,q.center.x);assert.equal(q.points[1].x,q.center.x+q.radius);
const c=rasterCache(2);let n=0;const make=()=>++n;assert.equal(c.get('a',make),1);assert.equal(c.get('a',make),1);c.get('b',make);c.get('c',make);assert.equal(c.size,2);assert.equal(c.get('a',make),4);
console.log('E47_VIEWPORT_UNIT_PASS');
