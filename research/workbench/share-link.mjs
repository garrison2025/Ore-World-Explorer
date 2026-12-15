// Explicit, versioned share fragments. No credentials, file, notes, or result data.
const V=['1.21.11','26.3','26.4'],D=['overworld','nether','end'];
const W=['seed','version','dimension','x','z','y','playerY','radius'],S=['seed','x','z','radius'];
// Optional, validated UI preferences. Never contains source, file, notes or data.
export function cleanPreferences(p){
 if(!p||typeof p!=='object'||Array.isArray(p))throw Error('Invalid view preferences');
 const allowed=['live','zoom','panX','panZ','mode','family','minY','maxY','exposure','sort','biome','structure','layers','surface'];
 if(Object.keys(p).some(k=>!allowed.includes(k)))throw Error('Unknown view preference');
 const out={};for(const k of allowed)if(Object.hasOwn(p,k))out[k]=p[k];
 if(('surface'in out&&typeof out.surface!=='boolean')||('live'in out&&typeof out.live!=='boolean')||('zoom'in out&&(!Number.isFinite(out.zoom)||out.zoom<=0||out.zoom>128)))throw Error('Invalid map view');
 for(const k of ['panX','panZ'])if(k in out&&(!Number.isFinite(out[k])||Math.abs(out[k])>29999800))throw Error('Invalid map offset');
 if(('mode'in out&&!['ore','cluster','vein','structure','biome','slime'].includes(out.mode))||('family'in out&&!/^(all|diamond|ancient_debris|iron|gold|emerald|copper|coal|redstone|lapis|nether_quartz|nether_gold)$/.test(out.family))||('exposure'in out&&!['all','exposed','buried','unknown'].includes(out.exposure))||('sort'in out&&!['distance','3d','height'].includes(out.sort)))throw Error('Invalid result preference');
 for(const k of ['minY','maxY'])if(k in out&&(!Number.isSafeInteger(out[k])||out[k]<-64||out[k]>319))throw Error('Invalid filter height');
 if('minY'in out&&'maxY'in out&&out.minY>out.maxY)throw Error('Invalid filter range');
 for(const k of ['biome','structure'])if(k in out&&(typeof out[k]!=='string'||! /^(all|(?:minecraft:)?[a-z0-9_]{1,60})$/.test(out[k])))throw Error('Invalid target preference');
 if('layers'in out&&(!Number.isSafeInteger(out.layers)||out.layers<0||out.layers>255))throw Error('Invalid map layers');
 return out;
}
function integer(s){if(!/^-?\d{1,10}$/.test(s))throw Error('Invalid shared integer');const n=Number(s);if(!Number.isSafeInteger(n))throw Error('Invalid shared integer');return n;}
export function normalizeWorldSeed(s){if(typeof s!=='string'||! /^-?\d+$/.test(s))throw Error('Enter a signed 64-bit integer seed.');const canonical=s.replace(/^(-?)0+(?=\d)/,'$1');if(!/^-?\d{1,19}$/.test(canonical)||BigInt.asIntN(64,BigInt(canonical))!==BigInt(canonical))throw Error('Enter a signed 64-bit integer seed.');return BigInt(canonical).toString();}
function seed(s){if(!/^-?\d{1,19}$/.test(s)||BigInt.asIntN(64,BigInt(s))!==BigInt(s))throw Error('Invalid shared seed');return BigInt(s).toString();}
export function parseShare(fragment,kind,route={}){
 if(!fragment.startsWith('#owe='))return null;
 if(fragment.length>2048)throw Error('Share link too long');
 const p=new URLSearchParams(fragment.slice(1)),fields=kind==='slime'?S:W,keys=['owe','kind',...fields,...(kind==='world'&&p.has('prefs')?['prefs']:[])];
 if([...p.keys()].length!==keys.length||keys.some(k=>p.getAll(k).length!==1)||p.get('owe')!=='1'||p.get('kind')!==kind)throw Error('Invalid share link');
 const out={seed:seed(p.get('seed')),x:integer(p.get('x')),z:integer(p.get('z')),radius:integer(p.get('radius'))};
 const limit=kind==='slime'?29999000:29999800;
 if(Math.abs(out.x)>limit||Math.abs(out.z)>limit)throw Error('Shared coordinates outside supported bounds');
 if(kind==='slime'){if(![2,7,15].includes(out.radius))throw Error('Invalid shared slime radius');return out;}
 Object.assign(out,{version:p.get('version'),dimension:p.get('dimension'),y:integer(p.get('y')),playerY:integer(p.get('playerY'))});
 if(!V.includes(out.version)||!D.includes(out.dimension)||(route.dimension&&route.dimension!==out.dimension)||(route.allowedDimensions&&!route.allowedDimensions.includes(out.dimension))||out.radius<0||out.radius>(route.mapOnly?4:3)||Math.abs(out.playerY)>2048)throw Error('Unsupported shared world settings');
 const min=out.dimension==='overworld'?-64:0,max=out.dimension==='overworld'?319:out.dimension==='nether'?127:255;
 if(out.y<min||out.y>max)throw Error('Shared biome Y outside dimension');if(p.has('prefs'))out.prefs=cleanPreferences(JSON.parse(p.get('prefs')));return out;
}
export function encodeShare(kind,values,route={}){
 const p=new URLSearchParams({owe:'1',kind});
 for(const k of kind==='slime'?S:W)p.set(k,k==='seed'&&kind==='world'?normalizeWorldSeed(String(values[k]??'')):String(values[k]??''));
 if(kind==='world'&&values.prefs)p.set('prefs',JSON.stringify(cleanPreferences(values.prefs)));const hash='#'+p.toString();parseShare(hash,kind,route);return hash;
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
