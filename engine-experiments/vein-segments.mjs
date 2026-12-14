// Group only positively source-tagged, final iron/copper ore coordinates.
// Six-face connectivity is an observed segment, NOT proof of an entire noise vein.
const familyOf=id=>{
 if(id==='minecraft:deepslate_iron_ore'||id==='minecraft:iron_ore'||id==='minecraft:raw_iron_block')return 'iron';
 if(id==='minecraft:copper_ore'||id==='minecraft:deepslate_copper_ore'||id==='minecraft:raw_copper_block')return 'copper';
 return null;
};
const neighbors=[[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]];
const key=(x,y,z)=>x+','+y+','+z;
const compare=(a,b)=>a[0]-b[0]||a[1]-b[1]||a[2]-b[2];
export function observedVeinSegments(points,range,{minY=-64,maxY=320}={}){
 if(!Array.isArray(points)||points.length>1000000)throw Error('Invalid source points');
 const [x0,z0,x1,z1]=range;
 if(range.length!==4||!range.every(Number.isSafeInteger)||x1<x0||z1<z0||!Number.isSafeInteger(minY)||!Number.isSafeInteger(maxY)||minY>=maxY)throw Error('Invalid observed rectangle');
 const xmin=x0*16,xmax=x1*16+15,zmin=z0*16,zmax=z1*16+15;
 const all=new Map();
 for(const p of points){
  if(!Array.isArray(p)||p.length!==4)throw Error('Invalid point');
  const [x,y,z,id]=p,family=familyOf(id);
  if(!family||![x,y,z].every(Number.isSafeInteger)||x<xmin||x>xmax||z<zmin||z>zmax||y<minY||y>=maxY)throw Error('Invalid source point');
  const k=key(x,y,z);
  if(all.has(k))throw Error('Duplicate source coordinate');
  all.set(k,{p,family});
 }
 const result=[];
 const unseen=new Set(all.keys());
 for(const start of [...all.values()].sort((a,b)=>compare(a.p,b.p))){
  const k=key(...start.p);
  if(!unseen.delete(k))continue;
  const queue=[start.p];let rawBlocks=0,edge=false;
  const lo=start.p.slice(0,3),hi=lo.slice();
  for(let i=0;i<queue.length;i++){
   const [x,y,z,id]=queue[i];
   if(id.includes(':raw_'))rawBlocks++;
   edge||=x===xmin||x===xmax||z===zmin||z===zmax||y===minY||y===maxY-1;
   for(let j=0;j<3;j++){lo[j]=Math.min(lo[j],queue[i][j]);hi[j]=Math.max(hi[j],queue[i][j]);}
   for(const [dx,dy,dz] of neighbors){
    const nk=key(x+dx,y+dy,z+dz),n=all.get(nk);
    if(n?.family===start.family&&unseen.delete(nk))queue.push(n.p);
   }
  }
  queue.sort(compare);
  result.push({id:start.family+':'+key(...queue[0]),family:start.family,oreBlocks:queue.length-rawBlocks,rawBlocks,observedBlocks:queue.length,bounds:{min:lo,max:hi},touchesScanBoundary:edge,completeVein:false,semantics:'face-connected observed source-tagged segment',points:queue});
 }
 return result.sort((a,b)=>a.family.localeCompare(b.family)||compare(a.points[0],b.points[0]));
}
