// Exposure means face-adjacent air in the predicted FINAL block states.
// Fluids are not air. Outside scan/dimension is unknown; no live-world claim.
const AIR=new Set(['minecraft:air','minecraft:cave_air','minecraft:void_air']);
const air=s=>AIR.has(s?.split('[')[0]);
const dirs=[[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]];
export function exposureSnapshot(c,cx,cz,points){
 const min=c.minY,max=min+c.height,faces=Array.from({length:4},()=>new Uint8Array(c.height*16));
 const at=(x,y,z)=>air(c.states[c.blocks[(y-min)*256+z*16+x]]);
 for(let y=min;y<max;y++)for(let i=0;i<16;i++){
  const k=(y-min)*16+i;
  faces[0][k]=Number(at(0,y,i));faces[1][k]=Number(at(15,y,i));faces[2][k]=Number(at(i,y,0));faces[3][k]=Number(at(i,y,15));
 }
 const local=points.map(p=>{
  const [x,y,z]=p,ix=x&15,iz=z&15;let knownAir=false;const outside=[];
  for(const [dx,dy,dz] of dirs){
   const xx=ix+dx,yy=y+dy,zz=iz+dz;
   if(yy<min||yy>=max||xx<0||xx>15||zz<0||zz>15)outside.push([x+dx,yy,z+dz]);
   else if(at(xx,yy,zz))knownAir=true;
  }
  return {p,knownAir,outside};
 });
 return {cx,cz,min,max,faces,local};
}
export function resolveExposure(chunks){
 const byChunk=new Map(chunks.map(c=>[c.cx+','+c.cz,c]));
 return chunks.flatMap(c=>c.local.map(({p,knownAir,outside})=>{
  let unknown=false,exposed=knownAir;
  for(const [x,y,z] of outside){
   const n=byChunk.get(Math.floor(x/16)+','+Math.floor(z/16));
   if(!n||y<n.min||y>=n.max){unknown=true;continue;}
   const ix=x&15,iz=z&15,k=(y-n.min)*16;
   const value=ix===0&&Math.floor(x/16)!==c.cx?n.faces[0][k+iz]:ix===15&&Math.floor(x/16)!==c.cx?n.faces[1][k+iz]:iz===0&&Math.floor(z/16)!==c.cz?n.faces[2][k+ix]:iz===15&&Math.floor(z/16)!==c.cz?n.faces[3][k+ix]:undefined;
   if(value===undefined)unknown=true;else if(value===1)exposed=true;
  }
  return [...p,exposed?'exposed':unknown?'unknown':'buried'];
 }));
}
