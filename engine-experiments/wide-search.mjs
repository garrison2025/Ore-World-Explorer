// E46 bounded structure candidate search and sampled biome search.
// Reuses the pinned generator's registry, placement, biome and start algorithms.
export const STRUCTURE_SETS={village:'villages',fortress:'nether_complexes',bastion_remnant:'nether_complexes',ancient_city:'ancient_cities',trial_chambers:'trial_chambers',end_city:'end_cities',stronghold:'strongholds',mineshaft:'mineshafts',pillager_outpost:'pillager_outposts',ruined_portal:'ruined_portals',woodland_mansion:'woodland_mansions'};
const LIMIT=20000,START_LIMIT=1500,RESULT_LIMIT=12,SAMPLE_LIMIT=1200,WORLD=29999800;
const pause=()=>new Promise(r=>setTimeout(r,0));
const distance=(x,z,o)=>Math.hypot(x-o.x,z-o.z);
const center=(cx,cz)=>[cx*16+8,cz*16+8];
const allowed=(x,z,o,r)=>Math.abs(x)<=WORLD&&Math.abs(z)<=WORLD&&distance(x,z,o)<=r;
function validate(o,r,biome=false){
 if(!o||![o.x,o.z,r].every(Number.isSafeInteger)||Math.abs(o.x)>WORLD||Math.abs(o.z)>WORLD||!(biome?[128,512,2048,8192]:[512,2048,8192]).includes(r))throw Error('Invalid wide search origin or radius');
}
function rect(o,r,spacing){
 const bounds=[Math.floor((o.x-r-8)/16),Math.floor((o.z-r-8)/16),Math.floor((o.x+r-8)/16),Math.floor((o.z+r-8)/16)];
 const [x0,z0,x1,z1]=bounds.map(n=>Math.floor(n/spacing));
 return {x0,z0,x1,z1,count:(x1-x0+1)*(z1-z0+1)};
}
export function structureCandidates(sg,target,origin,radius){
 validate(origin,radius);
 const set=sg.sets.get('minecraft:'+STRUCTURE_SETS[target]);if(!set)throw Error('Structure family not supported in this dimension');
 const p=set.placement,ids=new Set(set.structures.map(s=>s.id).filter(id=>target==='fortress'||target==='bastion_remnant'?id==='minecraft:'+target:target==='ruined_portal'?id!=='minecraft:ruined_portal_nether'||sg.dimension==='nether':true));
 if(!ids.size)throw Error('No registered structure for target');
 let effectiveRadius=radius,cells=0;const out=[],seen=new Set();
 const add=(cx,cz)=>{const [x,z]=center(cx,cz),k=cx+','+cz;if(!seen.has(k)&&allowed(x,z,origin,effectiveRadius)){seen.add(k);out.push({cx,cz,distance:distance(x,z,origin)});}};
 if(p.type==='random_spread'){
  if(!Number.isSafeInteger(p.spacing)||p.spacing<1)throw Error('Invalid placement spacing');
  let lo=0,hi=radius;
  while(lo<hi){const m=Math.ceil((lo+hi)/2);if(rect(origin,m,p.spacing).count<=LIMIT)lo=m;else hi=m-1;}
  effectiveRadius=lo;const q=rect(origin,lo,p.spacing);cells=q.count;
  for(let gx=q.x0;gx<=q.x1;gx++)for(let gz=q.z0;gz<=q.z1;gz++)add(...p.potentialChunk(sg.state.seed,gx*p.spacing,gz*p.spacing));
 }else if(p.type==='concentric_rings'){
  // Nominal ring chunk can move at most eight chunks per axis in the pinned resolver.
  const rings=sg.state.ringPositions(p);cells=rings.length;
  for(const g of rings){const [x,z]=center(g.ix,g.iz);if(Math.abs(x-origin.x)<=radius+128&&Math.abs(z-origin.z)<=radius+128)add(...g.resolve());}
 }else throw Error('Unsupported structure placement');
 out.sort((a,b)=>a.distance-b.distance||a.cx-b.cx||a.cz-b.cz);
 return {set,ids,candidates:out,effectiveRadius,cells};
}
export async function locateStructures(sg,target,origin,radius,{cancelled=()=>false,progress=()=>{}}={}){
 const {set,ids,candidates,effectiveRadius,cells}=structureCandidates(sg,target,origin,radius);
 const hits=[];let checked=0,generated=0,reason='radius-exhausted';
 for(const c of candidates){
  if(cancelled())return null;
  if(generated>=START_LIMIT){reason='generation-budget';break;}
  checked++;
  if(set.placement.isStructureChunk(sg.state,c.cx,c.cz)){
   generated++;
   for(const st of sg.startsInChunk(c.cx,c.cz)){
    if(!ids.has(st.structure))continue;
    if(st.cx!==c.cx||st.cz!==c.cz||!st.pieces?.length)throw Error('Invalid generated structure start');
    const [x,z]=center(c.cx,c.cz);hits.push({id:st.structure,x,y:null,z,cx:c.cx,cz:c.cz,pieceCount:st.pieces.length,distance:c.distance});
   }
  }
  if(checked%16===0||checked===candidates.length){progress(checked,candidates.length);await pause();}
  if(hits.length>=RESULT_LIMIT){reason='result-limit';break;}
 }
 if(cancelled())return null;
 hits.sort((a,b)=>a.distance-b.distance||a.cx-b.cx||a.cz-b.cz||a.id.localeCompare(b.id));
 return {kind:'structure',target,origin,radius,effectiveRadius,cells,candidates:candidates.length,checked,generated,reason,rows:hits.slice(0,RESULT_LIMIT),semantics:'Predicted generated start-chunk centers; distance sorted within the checked candidates; no global nearest or entrance guarantee.'};
}
// Same stored-biome semantics as the detailed four-block query.
export function sampleBiomeAt(cg,x,y,z){
 const b=cg.biomes;
 const id=cg.gen.version==='26.4'?b.names[b.chunkZoom(Math.floor(x/16),Math.floor(z/16)).idAt(x,y,z)]:b.storedBiome(Math.floor(x/4),Math.floor(y/4),Math.floor(z/4));
 if(typeof id!=='string'||!id.startsWith('minecraft:'))throw Error('Invalid biome sample');
 return id;
}
// Highest non-air block in the pinned base noise column (including fluids).
// This is a terrain estimate, not a decorated-world heightmap or saved-world scan.
export function requireOverworldSurface(cg){
 // Pinned Seedcraft returns a dimension descriptor, not a string.
 if(cg.dimension?.id!=='overworld')throw Error('Base terrain surface sampling is Overworld only');
}
export function sampleSurfaceAt(cg,x,z){
 requireOverworldSurface(cg);
 const col=cg.gen.baseColumn(x,z);if(col.length!==cg.gen.height)throw Error('Invalid base terrain column');
 let i=col.length-1;while(i>=0&&col[i]===0)i--;
 if(i<0)return null;
 const y=cg.gen.minY+i;return {y,id:sampleBiomeAt(cg,x,y,z)};
}
export function regionGrid(origin,radius){
 validate(origin,radius);
 const step=radius/16,ox=Math.floor(origin.x/4)*4+2,oz=Math.floor(origin.z/4)*4+2,points=[];
 for(let iz=-16;iz<=16;iz++)for(let ix=-16;ix<=16;ix++){
  const x=ox+ix*step,z=oz+iz*step;
  if(Math.abs(x)<=WORLD&&Math.abs(z)<=WORLD)points.push({ix:ix+16,iz:iz+16,x,z});
 }
 return {step,center:{x:ox,z:oz},points};
}
export async function sampleRegion(cg,origin,radius,y,{cancelled=()=>false,progress=()=>{},surface=false}={}){
 if(!Number.isSafeInteger(y)||y<cg.gen.minY||y>=cg.gen.minY+cg.gen.height)throw Error('Y outside dimension');
 if(surface)requireOverworldSurface(cg);
 const grid=regionGrid(origin,radius),samples=[],counts=new Map();let checked=0;
 for(const p of grid.points){
  if(cancelled())return null;
  const sample=surface?sampleSurfaceAt(cg,p.x,p.z):{id:sampleBiomeAt(cg,p.x,y,p.z),y};if(sample){samples.push({...p,...sample});counts.set(sample.id,(counts.get(sample.id)||0)+1);}checked++;
  if(checked%32===0||checked===grid.points.length){progress(checked,grid.points.length);await pause();}
 }
 if(cancelled())return null;
 return {kind:'region',origin,center:grid.center,radius,step:grid.step,y,surface,checked,unknown:checked-samples.length,samples,legend:[...counts].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0])).map(([id,count])=>({id,count})),semantics:surface?'Discrete base-terrain surface biome samples (highest non-air including fluid; before decoration). Not final terrain or continuous boundaries. Unsampled areas are unknown.':'Discrete fixed-Y biome sample points, not continuous terrain, boundaries or guaranteed nearest biomes. Unsampled areas are unknown.'};
}
export async function locateBiome(cg,target,origin,radius,y,{cancelled=()=>false,progress=()=>{},surface=false}={}){
 validate(origin,radius,true);
 if(surface)requireOverworldSurface(cg);
 if(!Number.isSafeInteger(y)||y<cg.gen.minY||y>=cg.gen.minY+cg.gen.height)throw Error('Y outside dimension');
 target=target.startsWith('minecraft:')?target:'minecraft:'+target;
 if(!/^minecraft:[a-z0-9_]+$/.test(target)||!cg.biomes.names.includes(target))throw Error('Unknown biome for this version and dimension');
 // Coarse sampling is intentionally separate from exact local 4-block biome queries.
 const step=radius/16,ox=Math.floor(origin.x/4)*4+2,oz=Math.floor(origin.z/4)*4+2,points=[];
 for(let dx=-radius;dx<=radius;dx+=step)for(let dz=-radius;dz<=radius;dz+=step){
  const x=ox+dx,z=oz+dz;if(allowed(x,z,origin,radius))points.push({x,z,distance:distance(x,z,origin)});
 }
 if(points.length>SAMPLE_LIMIT)throw Error('Sampling budget exceeded');
 points.sort((a,b)=>a.distance-b.distance||a.x-b.x||a.z-b.z);
 const rows=[];let checked=0,matched=0;
 for(const p of points){
  if(cancelled())return null;
  const sample=surface?sampleSurfaceAt(cg,p.x,p.z):{id:sampleBiomeAt(cg,p.x,y,p.z),y};
  if(sample?.id===target){matched++;if(rows.length<30)rows.push({...p,...sample});}
  checked++;if(checked%16===0||checked===points.length){progress(checked,points.length);await pause();}
 }
 if(cancelled())return null;
 return {kind:'biome',target,origin,radius,effectiveRadius:radius,y,surface,step,checked,matched,reason:'sample-grid-exhausted',rows,semantics:(surface?'Base-terrain surface samples (before decoration). ':'Fixed-Y samples. ')+'Not exhaustive biome boundaries or nearest-biome guarantee. Small biomes may be missed.'};
}
