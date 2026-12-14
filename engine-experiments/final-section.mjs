// One true final-state X/Y cross section at a selected world Z.
export function finalSection(chunk,cx,cz,z){
 if(!Number.isSafeInteger(z)||Math.floor(z/16)!==cz||!Number.isSafeInteger(cx)||!Number.isSafeInteger(chunk.minY)||!Number.isSafeInteger(chunk.height)||chunk.height<1||chunk.height>1024||chunk.blocks.length!==chunk.height*256)throw Error('Invalid final section');
 const columns=[];
 for(let x=0;x<16;x++){
  const runs=[];
  for(let iy=0;iy<chunk.height;iy++){
   const id=chunk.states[chunk.blocks[iy*256+(z&15)*16+x]];
   if(typeof id!=='string'||!id.startsWith('minecraft:'))throw Error('Invalid section block state');
   const last=runs.at(-1);
   if(last&&last[2]===id)last[1]++;else runs.push([chunk.minY+iy,1,id]);
  }
  columns.push({x:cx*16+x,runs});
 }
 return {z,minY:chunk.minY,maxY:chunk.minY+chunk.height,columns};
}
