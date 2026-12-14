// E47: deterministic, bounded viewport geometry; no generated-data changes.
const BORDER=29999800;
export function viewportPlan(x,z,w,h,requested){
 if(![x,z,w,h,requested].every(Number.isFinite)||w<=0||h<=0||requested<=0)throw Error('Invalid viewport');
 x=Math.max(-BORDER,Math.min(BORDER,Math.round(x)));z=Math.max(-BORDER,Math.min(BORDER,Math.round(z)));
 // At most 128 blocks on either axis plus edge chunks: at most 9 x 9.
 const k=Math.max(w/128,h/128,Math.min(32,requested));
 const bounds=[Math.floor((x-w/(2*k))/16),Math.floor((z-h/(2*k))/16),Math.floor((x+w/(2*k))/16),Math.floor((z+h/(2*k))/16)];
 const chunks=(bounds[2]-bounds[0]+1)*(bounds[3]-bounds[1]+1);
 if(chunks>81)throw Error('Viewport chunk budget exceeded');
 return {x,z,k,bounds,chunks};
}
export function pointAt(view,w,h,sx,sy){return {x:view.x+(sx-w/2)/view.k,z:view.z+(sy-h/2)/view.k};}
export function overviewPlan(q,w=640,h=320){
 const r=Math.max(1,q.effectiveRadius),k=Math.min((w-64)/(2*r),(h-64)/(2*r)),x=w/2,z=h/2;
 return {w,h,k,center:{x,z},radius:r*k,points:q.rows.map((v,i)=>({index:i,x:x+(v.x-q.origin.x)*k,z:z+(v.z-q.origin.z)*k}))};
}
// Raster tiles contain 4 x 4 verified biome samples, never interpolated terrain.
export function rasterCache(limit=256){
 const tiles=new Map();return {get(key,make){if(tiles.has(key)){const t=tiles.get(key);tiles.delete(key);tiles.set(key,t);return t;}const t=make();tiles.set(key,t);while(tiles.size>limit)tiles.delete(tiles.keys().next().value);return t;},clear(){tiles.clear();},get size(){return tiles.size;}};
}
