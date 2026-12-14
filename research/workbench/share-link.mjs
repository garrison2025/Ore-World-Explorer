// Explicit, versioned share fragments. No credentials, file, notes, or result data.
const V=['1.21.11','26.3','26.4'],D=['overworld','nether','end'];
const W=['seed','version','dimension','x','z','y','playerY','radius'],S=['seed','x','z','radius'];
function integer(s){if(!/^-?\d{1,10}$/.test(s))throw Error('Invalid shared integer');const n=Number(s);if(!Number.isSafeInteger(n))throw Error('Invalid shared integer');return n;}
function seed(s){if(!/^-?\d{1,19}$/.test(s)||BigInt.asIntN(64,BigInt(s))!==BigInt(s))throw Error('Invalid shared seed');return BigInt(s).toString();}
export function parseShare(fragment,kind,route={}){
 if(!fragment.startsWith('#owe='))return null;
 if(fragment.length>512)throw Error('Share link too long');
 const p=new URLSearchParams(fragment.slice(1)),fields=kind==='slime'?S:W,keys=['owe','kind',...fields];
 if([...p.keys()].length!==keys.length||keys.some(k=>p.getAll(k).length!==1)||p.get('owe')!=='1'||p.get('kind')!==kind)throw Error('Invalid share link');
 const out={seed:seed(p.get('seed')),x:integer(p.get('x')),z:integer(p.get('z')),radius:integer(p.get('radius'))};
 const limit=kind==='slime'?29999000:29999800;
 if(Math.abs(out.x)>limit||Math.abs(out.z)>limit)throw Error('Shared coordinates outside supported bounds');
 if(kind==='slime'){if(![2,7,15].includes(out.radius))throw Error('Invalid shared slime radius');return out;}
 Object.assign(out,{version:p.get('version'),dimension:p.get('dimension'),y:integer(p.get('y')),playerY:integer(p.get('playerY'))});
 if(!V.includes(out.version)||!D.includes(out.dimension)||(route.dimension&&route.dimension!==out.dimension)||out.radius<0||out.radius>(route.mapOnly?4:3)||Math.abs(out.playerY)>2048)throw Error('Unsupported shared world settings');
 const min=out.dimension==='overworld'?-64:0,max=out.dimension==='overworld'?319:out.dimension==='nether'?127:255;
 if(out.y<min||out.y>max)throw Error('Shared biome Y outside dimension');return out;
}
export function encodeShare(kind,values,route={}){
 const p=new URLSearchParams({owe:'1',kind});
 for(const k of kind==='slime'?S:W)p.set(k,String(values[k]??''));
 const hash='#'+p.toString();parseShare(hash,kind,route);return hash;
}
export function bindShare({kind,route={},read,restore,button,output,copy,status,isBusy=()=>false}){
 const say=s=>status.textContent=s;
 button.addEventListener('click',()=>{
  if(isBusy())return;
  try{output.value=location.origin+location.pathname+encodeShare(kind,read(),route);output.hidden=false;copy.hidden=false;output.focus();output.select();say('Link includes your seed and coordinates. Share only with people you trust.');}
  catch(e){output.value='';output.hidden=true;copy.hidden=true;say(e.message);}
 });
 copy.addEventListener('click',async()=>{if(isBusy())return;try{await navigator.clipboard.writeText(output.value);say('Share link copied. It contains your seed and coordinates.');}catch{output.focus();output.select();say('Copy the selected link manually.');}});
 const clear=()=>{output.value='';output.hidden=true;copy.hidden=true;};
 // Restoring a fragment never triggers a scan or network request.
 const restoreFragment=()=>{if(isBusy()){say('Finish or cancel the active scan before opening shared settings.');return;}try{const p=parseShare(location.hash,kind,route);if(p){clear();restore(p);say('Shared settings restored. Run a search when ready.');}}catch(e){say('Share link ignored: '+e.message);}};
 window.addEventListener('hashchange',restoreFragment);restoreFragment();
 return clear;
}
