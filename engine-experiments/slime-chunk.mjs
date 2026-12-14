// Java Edition slime chunk predicate. Keep Java's int overflow before long promotion.
const MASK=(1n<<48n)-1n,MULT=0x5deece66dn,ADD=11n;
function nextInt10(seed){
 let s=(seed^MULT)&MASK;
 for(;;){
  s=(s*MULT+ADD)&MASK;const bits=Number(s>>17n),v=bits%10;
  if(((bits-v+9)|0)>=0)return v;
 }
}
export function slimeChunk(seed,cx,cz){
 if(typeof seed!=='string'||! /^-?\d{1,19}$/.test(seed)||BigInt.asIntN(64,BigInt(seed))!==BigInt(seed)||![cx,cz].every(Number.isSafeInteger)||Math.abs(cx)>1875000||Math.abs(cz)>1875000)throw Error('Invalid Java slime query');
 const mixed=BigInt.asIntN(64,BigInt(seed)+BigInt(Math.imul(Math.imul(cx,cx),4987142))+BigInt(Math.imul(cx,5947611))+BigInt(Math.imul(cz,cz))*4392871n+BigInt(Math.imul(cz,389711)))^987234911n;
 return nextInt10(mixed)===0;
}
export function slimeGrid(seed,range){
 const [x0,z0,x1,z1]=range;
 if(range.length!==4||!range.every(Number.isSafeInteger)||x0>x1||z0>z1||(x1-x0+1)*(z1-z0+1)>1024)throw Error('Invalid slime rectangle');
 const out=[];for(let cx=x0;cx<=x1;cx++)for(let cz=z0;cz<=z1;cz++)out.push([cx,cz,slimeChunk(seed,cx,cz)]);
 return out;
}
