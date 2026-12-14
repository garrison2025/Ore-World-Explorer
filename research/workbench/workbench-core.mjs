// Original workbench helpers. Clusters are observed connected mineral blocks,
// not complete generated features. Build from the complete scan before filtering.
const FAMILIES=new Set(['diamond','ancient_debris','iron','gold','emerald','copper','coal','redstone','lapis','nether_quartz','nether_gold']);
export function familyOf(id){
 if(typeof id!=='string'||!id.startsWith('minecraft:'))throw Error('Invalid mineral ID');
 const f=id.slice(10).replace(/^deepslate_/,'').replace(/^raw_(iron|copper)_block$/,'$1_ore').replace(/_ore$/,'');
 if(!FAMILIES.has(f))throw Error('Unknown mineral family: '+id);
 return f;
}
const key=(x,y,z)=>x+','+y+','+z;
const compare=(a,b)=>a[0]-b[0]||a[1]-b[1]||a[2]-b[2];
export function clusterOre(points,range,{minY=-64,maxY=320}={}){
 if(!Array.isArray(points)||points.length>1000000||!Array.isArray(range)||range.length!==4||!range.every(Number.isSafeInteger)||range[0]>range[2]||range[1]>range[3]||!Number.isSafeInteger(minY)||!Number.isSafeInteger(maxY)||minY>=maxY)throw Error('Invalid cluster input');
 const [cx0,cz0,cx1,cz1]=range,x0=cx0*16,z0=cz0*16,x1=cx1*16+15,z1=cz1*16+15;
 const all=new Map(),remaining=new Set();
 for(const p of points){
  if(!Array.isArray(p)||p.length!==4||!p.slice(0,3).every(Number.isSafeInteger))throw Error('Invalid ore point');
  const [x,y,z,id]=p,k=key(x,y,z),family=familyOf(id);
  if(x<x0||x>x1||y<minY||y>=maxY||z<z0||z>z1||all.has(k))throw Error('Out-of-bounds or duplicate ore point');
  all.set(k,{p,family});remaining.add(k);
 }
 const groups=[];
 for(const {p,family} of [...all.values()].sort((a,b)=>compare(a.p,b.p))){
  if(!remaining.delete(key(...p)))continue;
  const q=[p],lo=p.slice(0,3),hi=lo.slice();let edge=false,rawBlocks=0;
  for(let i=0;i<q.length;i++){
   const v=q[i],[x,y,z,id]=v;
   edge||=x===x0||x===x1||z===z0||z===z1||y===minY||y===maxY-1;
   rawBlocks+=Number(id.startsWith('minecraft:raw_'));
   for(let j=0;j<3;j++){lo[j]=Math.min(lo[j],v[j]);hi[j]=Math.max(hi[j],v[j]);}
   for(const [dx,dy,dz] of [[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]]){
    const k=key(x+dx,y+dy,z+dz),n=all.get(k);
    if(n?.family===family&&remaining.delete(k))q.push(n.p);
   }
  }
  q.sort(compare);groups.push({id:'cluster:'+family+':'+key(...q[0]),family,points:q,observedBlocks:q.length,rawBlocks,oreBlocks:q.length-rawBlocks,bounds:{min:lo,max:hi},touchesScanBoundary:edge,completeFeature:false});
 }
 return groups;
}
export function distanceTo(p,origin,metric='horizontal'){
 return metric==='3d'&&p[1]!==null?Math.hypot(p[0]-origin.x,p[1]-origin.playerY,p[2]-origin.z):Math.hypot(p[0]-origin.x,p[2]-origin.z);
}
export function csvCell(v){
 // Numeric fields are emitted as validated numbers; text beginning with an Excel formula prefix is escaped.
 let s=String(v??'');if(typeof v!=='number'&&/^[\s\u0000-\u001f]*[=+\-@]/.test(s))s="'"+s;
 return '"'+s.replaceAll('"','""')+'"';
}
