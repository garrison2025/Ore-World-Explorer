// Bounded per-session chunk data cache. Caller isolates seed/version/dimension/data hash.
export function createMapChunkCache(limit=256){
 if(!Number.isSafeInteger(limit)||limit<1||limit>256)throw Error('Invalid tile budget');
 const map=new Map();
 return {get(cx,cz,y,generate){
  const key=cx+','+cz+','+y;
  if(map.has(key)){const value=map.get(key);map.delete(key);map.set(key,value);return {value,hit:true};}
  const value=generate(cx,cz,y);map.set(key,value);
  while(map.size>limit)map.delete(map.keys().next().value);
  return {value,hit:false};
 },get size(){return map.size;}};
}
