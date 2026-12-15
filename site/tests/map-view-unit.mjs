import assert from 'node:assert/strict';import {viewportPlan,pointAt,overviewPlan,rasterCache,fitLiveScale,displayedCenter,zoomAt,scaleBar,biomeSampleCenter} from '../../research/workbench/map-view.mjs';
for(const [w,h] of [[1000,500],[390,420],[500,1000],[320,320]])for(const x of [-29999800,-17,0,15,29999800]){const p=viewportPlan(x,-17,w,h,.1);assert.ok(p.chunks<=81);assert.ok(p.bounds[0]<=Math.floor(x/16)&&p.bounds[2]>=Math.floor(x/16));assert.deepEqual(pointAt(p,w,h,w/2,h/2),{x,z:-17});}
const p=viewportPlan(0,0,640,480,8);assert.equal(pointAt(p,640,480,400,320).x,10);
const q=overviewPlan({effectiveRadius:512,origin:{x:0,z:0},rows:[{x:0,z:0},{x:512,z:0}]});assert.equal(q.points[0].x,q.center.x);assert.equal(q.points[1].x,q.center.x+q.radius);
const c=rasterCache(2);let n=0;const make=()=>++n;assert.equal(c.get('a',make),1);assert.equal(c.get('a',make),1);c.get('b',make);c.get('c',make);assert.equal(c.size,2);assert.equal(c.get('a',make),4);
console.log('E47_VIEWPORT_UNIT_PASS');

for(const [x,z] of [[0,0],[-17,-5],[15,19]]){
 const v=viewportPlan(x,z,390,350,5);
 for(const [w,h] of [[1440,700],[390,844],[320,250]]){
  const k=fitLiveScale(v,w,h),[x0,z0,x1,z1]=v.bounds;
  assert.ok(v.x-w/(2*k)>=x0*16-1e-8&&v.x+w/(2*k)<=(x1+1)*16+1e-8);
  assert.ok(v.z-h/(2*k)>=z0*16-1e-8&&v.z+h/(2*k)<=(z1+1)*16+1e-8);
 }
}
const base={x:-17,z:25,k:8},anchor=pointAt(base,640,480,410,315);
const z1=zoomAt(base,640,480,410,315,1.25),z2=zoomAt(z1,640,480,410,315,1.25);
assert.equal(z2.k,12.5);const after=pointAt(z2,640,480,410,315);assert.ok(Math.abs(anchor.x-after.x)<1e-9&&Math.abs(anchor.z-after.z)<1e-9);
assert.deepEqual(displayedCenter(base,8,24,-16),{x:-20,z:27});
assert.deepEqual(biomeSampleCenter(-1,-4),{x:-2,z:-2});assert.deepEqual(biomeSampleCenter(0,4),{x:2,z:6});
for(const k of [.1,.8,5,10,32,80]){const b=scaleBar(k);assert.ok(b.pixels>0&&b.pixels<=88+1e-8);assert.equal(b.pixels,b.blocks*k);}
console.log('V1410_MAP_GEOMETRY_PASS');
