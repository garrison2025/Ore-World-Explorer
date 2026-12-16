import {clusterOre,distanceTo,csvCell,familyOf} from './workbench-core.mjs';
import {listProjects,saveProject,removeProject,clearProjects,renameProject} from './local-projects.mjs';
import {slimeGrid} from '/engine-experiments/slime-chunk.mjs';
import {placementRules,describeAnchor,bestObservedBand} from './height-guide.mjs';
import {readMarkers,putMarker,writeMarkers,explorationOrder,structureFamily} from './world-markers.mjs';
import {viewportPlan,pointAt,overviewPlan,rasterCache,fitLiveScale,displayedCenter,zoomAt,scaleBar,biomeSampleCenter} from './map-view.mjs';
import {bindShare,cleanPreferences,normalizeWorldSeed} from './share-link.mjs';
const route={kind:document.body.dataset.kind||'ore',family:document.body.dataset.family||'',structure:document.body.dataset.structure||'',dimension:document.body.dataset.dimension||''};
const mapOnly=['map','biome','structure'].includes(route.kind);
const allowedDimensions=route.dimension?[route.dimension]:route.kind==='ore'||route.structure==='ruined_portal'?['overworld','nether']:['overworld','nether','end'];
const liveAllowed=route.kind==='map';const raster=rasterCache();let liveScale=0,liveTimer=null,pendingWheel=null,wideSelected=-1;
function clearLiveTimer(){clearTimeout(liveTimer);liveTimer=null;pendingWheel=null;}
const wideEnabled=['structure','biome'].includes(route.kind);let biomeRegistry=null;
const regionEnabled=['map','biome'].includes(route.kind);let region=null,regionSelected=null;
const wideFamilies={overworld:['village','ancient_city','trial_chambers','stronghold','mineshaft','pillager_outpost','ruined_portal','woodland_mansion'],nether:['fortress','bastion_remnant','ruined_portal'],end:['end_city']};
const $=id=>document.getElementById(id);
const workers={ore:null,world:null,prepare:null},pins=new Map();
let preparing=false,previousResult=null,retainingScan=false,pendingPreferences=null;
const preferenceLayers=['showBiome','showOre','showVein','showStarts','showSlime','showMarkers','showOrder','hideMined'];
const state={job:0,busy:false,profile:null,ore:[],clusters:[],sections:[],exposure:new Map(),vein:[],segments:[],biomes:[],starts:[],slime:[],scanned:new Set(),complete:false,selected:null,scale:1,dx:0,dz:0,marked:new Set(),markWarning:false,markers:[],markerError:false,editMarker:null,wide:null,limit:120};
const family=familyOf;
const pretty=id=>id.replace(/^minecraft:/,'').replaceAll('_',' ').replace(/\b\w/g,c=>c.toUpperCase());
const oreColors={diamond:'#79f4ef',iron:'#e8cdb6',copper:'#f5a36d',gold:'#ffd256',coal:'#9eacb3',emerald:'#49e996',redstone:'#fb6b7e',lapis:'#7796fa',ancient_debris:'#d5a2fa',nether_gold:'#ffd256',nether_quartz:'#f8f5ef'};
function readPreferences(){
 const min=Number($('minY').value),max=Number($('maxY').value),live=liveAllowed&&$('liveMap').checked;
 const p={surface:surfaceMode(),live,zoom:live?Math.min(128,transform?.k||liveScale||5):state.scale,mode:$('mode').value,family:$('family').value,exposure:$('exposure').value,sort:$('sort').value,biome:$('biomeFamily').value||'all',structure:$('structureFamily').value||'all',layers:preferenceLayers.reduce((v,id,i)=>v+($(id).checked?2**i:0),0)};
 if(validYFilter()){p.minY=min;p.maxY=max;}
 if(state.complete&&transform&&!live){p.panX=Math.max(-29999800,Math.min(29999800,state.dx/transform.k));p.panZ=Math.max(-29999800,Math.min(29999800,state.dz/transform.k));}
 return cleanPreferences(p);
}
function surfaceMode(){return regionEnabled&&$('dimension').value==='overworld'&&$('biomeSampling')?.value==='surface';}
function syncSampling(){const el=$('biomeSampling');if(!el)return;const supported=$('dimension').value==='overworld';if(!supported)el.value='fixed';el.disabled=state.busy||!supported;}
function applyPreferences(p,afterScan=false){
 if(!p)return;const q=cleanPreferences(p);if($('biomeSampling')){$('biomeSampling').value=q.surface&&$('dimension').value==='overworld'?'surface':'fixed';syncSampling();}
 if(liveAllowed&&'live'in q){$('liveMap').checked=q.live;if(q.live&&!afterScan)liveScale=q.zoom||5;}
 if(!q.live&&q.zoom)state.scale=Math.max(.5,Math.min(6,q.zoom));
 for(const [key,id] of Object.entries({mode:'mode',family:'family',minY:'minY',maxY:'maxY',exposure:'exposure',sort:'sort',biome:'biomeFamily',structure:'structureFamily'})){
  if(!(key in q))continue;const e=$(id);
  if((key==='family'&&(route.family||mapOnly))||(key==='structure'&&route.structure))continue;
  if(e.tagName==='INPUT')e.value=String(q[key]);
  else{if(![...e.options].some(o=>o.value===q[key])&&['biome','structure'].includes(key)&&q[key]!=='all')e.append(new Option(pretty(q[key]),q[key]));if([...e.options].some(o=>o.value===q[key]&&!o.disabled))e.value=q[key];}
 }
 if(Number.isInteger(q.layers))preferenceLayers.forEach((id,i)=>{$(id).checked=Boolean(q.layers&(1<<i))&&!$(id).disabled;});
 if(!validYFilter()){const d=$('dimension').value;$('minY').value=d==='overworld'?-64:0;$('maxY').value=d==='overworld'?319:d==='nether'?127:255;}
 renderList();draw();if(afterScan&&!q.live&&transform){state.dx=(q.panX??0)*transform.k;state.dz=(q.panZ??0)*transform.k;draw();}drawAnalysis();
}
function restorePreferences(p){pendingPreferences=p??null;if(p)applyPreferences(p);else{$('liveMap').checked=false;liveScale=0;state.scale=1;if($('biomeSampling'))$('biomeSampling').value='fixed';syncSampling();}}
function sharedSettings(){
 const out=Object.fromEntries(Object.entries({seed:'seed',version:'version',dimension:'dimension',x:'x',z:'z',y:'slice',playerY:'playerY',radius:'radius'}).map(([k,id])=>[k,$(id).value.trim()]));
 out.seed=normalizeWorldSeed(out.seed);for(const k of ['x','z','y','playerY','radius'])if(out[k]!==''&&Number.isSafeInteger(Number(out[k])))out[k]=String(Number(out[k]));
 const prefs=pendingPreferences??readPreferences();if(prefs.live&&state.complete&&transform){const c=actualLiveView();if(c){out.x=String(Math.max(-29999800,Math.min(29999800,Math.round(c.x))));out.z=String(Math.max(-29999800,Math.min(29999800,Math.round(c.z))));}}
 return {...out,prefs};
}
function readWorldSettings(){
 const seed=normalizeWorldSeed($('seed').value.trim()),version=$('version').value,dimension=$('dimension').value;
 const x=Number($('x').value),z=Number($('z').value),y=Number($('slice').value),playerY=Number($('playerY').value),radius=Number($('radius').value);
 if(![$('x').value,$('z').value,$('slice').value,$('playerY').value].every(Boolean)||![x,z,y,playerY,radius].every(Number.isSafeInteger)||Math.abs(playerY)>2048||Math.abs(x)>29999800||Math.abs(z)>29999800||radius<0||radius>(mapOnly?4:3))throw Error('Invalid coordinates or range.');
 if(!allowedDimensions.includes(dimension))throw Error('Select the dimension supported by this tool.');
 if(y<(dimension==='overworld'?-64:0)||y>(dimension==='overworld'?319:dimension==='end'?255:127))throw Error('Biome height is outside this dimension.');
 return {seed,version,dimension,x,z,y,playerY,radius};
}
function readProfile(){
 const {seed,version,dimension,x,z,y,playerY,radius}=readWorldSettings();
 const cx=Math.floor(x/16),cz=Math.floor(z/16),view=liveAllowed&&$('liveMap').checked?viewportPlan(x,z,$('map').clientWidth,$('map').clientHeight,liveScale||5):null,bounds=view?.bounds??[cx-radius,cz-radius,cx+radius,cz+radius],source=$('source').value,file=$('jar').files[0];
 if(source==='local'&&!file)throw Error('Select the matching client JAR.');
 return {seed:BigInt(seed).toString(),version,dimension,x,z,y,playerY,radius,bounds,range:bounds.join(','),source,file,view,surface:surfaceMode()};
}
const markKey=p=>'ore-research-progress-v1:'+JSON.stringify([p.seed,p.version,p.dimension,p.pin.inventoryHash]);
function loadMarks(p){try{const a=JSON.parse(localStorage.getItem(markKey(p))??'[]');return new Set(Array.isArray(a)?a.filter(x=>typeof x==='string').slice(0,10000):[]);}catch{return new Set();}}
const pointKey=p=>p.join(',');
function saveMarks(){try{localStorage.setItem(markKey(state.profile),JSON.stringify([...state.marked].slice(-10000)));}catch{state.markWarning=true;}}
function stopWorkers(){if(diamondPreview)diamondPreview.hidden=true;for(const k of Object.keys(workers)){workers[k]?.terminate();workers[k]=null;}}
function clearWide(){state.wide=null;wideSelected=-1;}
const snapshotFields=['profile','ore','clusters','sections','exposure','vein','segments','biomes','starts','slime','scanned','complete','selected','scale','dx','dz','marked','markWarning','markers','markerError','wide','limit'];
function rememberResult(){if(!state.complete||!state.profile)return;previousResult={};for(const k of snapshotFields){const v=state[k];previousResult[k]=v instanceof Map?new Map(v):v instanceof Set?new Set(v):v;}previousResult.filters=Object.fromEntries(['mode','family','minY','maxY','exposure','sort','hideMined','biomeFamily','structureFamily','showBiome','showOre','showVein','showStarts','showSlime','showMarkers','showOrder'].map(id=>[id,$(id).type==='checkbox'?$(id).checked:$(id).value]));previousResult.wideSelected=wideSelected;previousResult.source=state.profile.restoreSource??state.profile.source;previousResult.wideTarget=$('wideTarget').value;previousResult.wideRadius=$('wideRadius').value;previousResult.wideBiome=$('wideBiome').value;}
function syncRestore(){const el=$('restorePrevious');if(el){el.hidden=!previousResult||state.complete;el.disabled=state.busy;}}
function restorePrevious(){
 if(!previousResult)return false;
 const old=previousResult,p=old.profile;
 for(const [id,val] of Object.entries({seed:p.seed,version:p.version,dimension:p.dimension,x:p.x,z:p.z,slice:p.y,playerY:p.playerY,radius:p.radius}))$(id).value=String(val);
 if($('biomeSampling'))$('biomeSampling').value=p.surface?'surface':'fixed';syncSampling();$('liveMap').checked=!!p.view;liveScale=p.view?.k??0;updateWideTargets();clearShareOutput();
 for(const k of snapshotFields){const v=old[k];state[k]=v instanceof Map?new Map(v):v instanceof Set?new Set(v):v;}wideSelected=old.wideSelected;if([...$('wideTarget').options].some(o=>o.value===old.wideTarget))$('wideTarget').value=old.wideTarget;$('wideRadius').value=old.wideRadius;$('wideBiome').value=old.wideBiome;$('source').value=old.source==='local'&&$('jar').files[0]!==p.file?'cache-only':old.source;
 if(region&&!regionMatchesSettings())clearRegion();
 render();for(const [id,val] of Object.entries(old.filters)){const e=$(id);if(e.type==='checkbox')e.checked=val;else if([...e.options??[]].some(o=>o.value===val)||e.tagName==='INPUT')e.value=val;}
 render();renderGuide();$('source').dispatchEvent(new Event('change'));return true;
}
function resetResult(keepWide=false){state.ore=[];state.clusters=[];state.sections=[];state.exposure=new Map();state.limit=120;state.vein=[];state.segments=[];state.biomes=[];state.starts=[];state.slime=[];state.scanned=new Set();state.complete=false;state.selected=null;state.markers=[];state.markerError=false;state.editMarker=null;if(!keepWide)clearWide();$('hover').textContent='X / Z —';if($('mapInspect'))$('mapInspect').textContent='Move over or tap the map to inspect a calculated sample.';if($('oreInspect'))$('oreInspect').textContent='';}
function busy(v,operation=''){state.busy=v;state.operation=v?operation:'';document.body.classList.toggle('workspace-busy',v);document.body.dataset.operation=v?operation:'';for(const el of document.querySelectorAll('.results,.markers-panel,.projects,.analysis-grid:has(#density)'))el.inert=v;syncRestore();const empty=$('mapEmpty');if(empty)empty.hidden=Boolean(state.profile)||v;const mapCancel=$('mapCancel');if(mapCancel){mapCancel.hidden=!v;mapCancel.disabled=!v;}const focusButton=$('mapFocus');if(focusButton)focusButton.disabled=v;$('scan').disabled=v;$('cancel').disabled=!v;$('clear').disabled=v;for(const e of $('query').querySelectorAll('input,select'))e.disabled=v;if($('queryMineral')&&$('dimension').value==='end')$('queryMineral').disabled=true;for(const e of document.querySelectorAll('[data-pan]'))e.disabled=v;$('wideSearch').disabled=v;$('liveMap').disabled=v;$('createShare').disabled=v;$('copyShare').disabled=v;if(route.dimension)$('dimension').disabled=true;if(route.structure)$('wideTarget').disabled=true;syncRegionControls();syncSampling();syncMapControls();}
function status(s){$('status').textContent=s;if($('mapOperation')){const plain=/^Complete · (\d+) chunks/.exec(s);$('mapOperation').textContent=(plain?'Map ready · '+plain[1]+' chunks calculated':s)+(retainingScan&&state.busy?' · showing previous completed map':'');}const empty=$('mapEmpty'),hint=$('mapEmptyHint');if(empty)empty.hidden=Boolean(state.profile)||state.busy;const failed=/failed:|preparation failed|invalid|outside this dimension|enter a signed|select the matching|enter a target/i.test(s);if(/Verified local cache unavailable|Select the matching client JAR|Local JAR does not match|Cannot reach official data/.test(s)){const d=document.querySelector('.map-data-settings');if(d)d.open=true;}$('status').toggleAttribute('data-error',failed);const phase=failed?'error':/^Complete ·|^Regional preview complete|^Wide search complete/i.test(s)?'ready':/^Cancelled/i.test(s)?'cancelled':state.busy?'busy':'idle';$('status').dataset.state=phase;document.body.dataset.queryState=phase;if(hint){hint.textContent=failed?s:'Enter your seed and run a search. Saved data is reused whenever available.';}}
function sourceError(e){const message=String(e.message??e).split('\n')[0];return /Verified local cache unavailable/.test(message)?'Verified local cache unavailable. First visit? '+'Open Advanced data settings and select Automatic (cache first)'+', or select a matching local JAR.':/Failed to fetch|NetworkError|range request failed/i.test(message)?'Cannot reach official data. Retry, or use a matching local JAR. ('+message+')':message;}
// Session success does not prove IndexedDB persistence. Retain explicit local input when saving fails.
function finishLocalSource(p,...results){if(p.source!=='local'&&p.source!=='official')return '';if(results.every(r=>r?.cached===true)){if(p.source==='local'){$('source').value='cache-only';$('source').dispatchEvent(new Event('change'));}return '';}return ' · Browser storage unavailable; '+(p.source==='local'?'local JAR':'official data source')+' remains selected.';}
async function getPin(version){
 if(!pins.has(version)){const r=await fetch('/pins/'+version+'.json',{cache:'no-store'});if(!r.ok)throw Error('Version integrity manifest unavailable.');const p=await r.json();if(p.version!==version)throw Error('Version manifest mismatch.');pins.set(version,p);updateBiomeOptions();}
 return pins.get(version);
}
function callWorker(kind,p,job,onPartial,wide=null){
 const workerKey=kind==='world-layer'?'ore':kind;
 const workerVersion=workerKey==='ore'&&route.family==='diamond'?'?v=terrain-session-v1':'';
 if(!workers[workerKey])workers[workerKey]=new Worker('/engine-experiments/'+(workerKey==='ore'?'unified-ore-worker':'world-query-worker')+'.mjs'+workerVersion,{type:'module'});
 const w=workers[workerKey],id=job+'-'+kind;
 return new Promise((resolve,reject)=>{
   w.onmessage=e=>{
    if(job!==state.job||e.data.id!==id)return;const m=e.data;
    if(m.type==='data-progress'){status('Reading version data… '+Math.round(100*m.loaded/Math.max(1,m.total))+'%');return;}
    if(m.type==='partial'){onPartial(m);return;}
    w.onmessage=null;w.onerror=null;
    if(m.type==='complete')resolve(m);else reject(Error(m.error??m.type));
   };
   w.onerror=e=>reject(Error(e.message??'Worker failed'));
   w.postMessage({id,type:kind==='world-layer'?kind:'query',seed:p.seed,version:p.version,dimension:p.dimension,range:p.range,y:p.y,surface:kind==='world'&&p.surface===true,sectionZ:kind==='ore'?p.z:null,includeExposure:kind==='ore',source:p.source,file:p.file,pin:p.pin,wide});
 });
}
function clearShareOutput(){const out=$('shareUrl');if(out){out.value='';out.hidden=true;}if($('copyShare'))$('copyShare').hidden=true;if($('shareStatus'))$('shareStatus').textContent='';}
const seedField=$('seed');
function showSeedInputError(message,focus=true){
 let note=$('seedInputError');
 if(!note){note=document.createElement('p');note.id='seedInputError';note.className='note';(seedField.closest('label')||seedField).after(note);}
 note.textContent=message;note.hidden=false;
 const details=new Set((seedField.getAttribute('aria-describedby')||'').split(/\s+/).filter(Boolean));
 details.add(note.id);seedField.setAttribute('aria-describedby',[...details].join(' '));seedField.setAttribute('aria-invalid','true');
 if(focus){seedField.focus({preventScroll:true});seedField.scrollIntoView({block:'center',behavior:'instant'});}
}
function clearSearchInputErrors(){
 for(const id of ['regionInputError','wideInputError']){
  const note=$(id);if(note)note.textContent='';
 }
 const field=$('wideBiome');
 if(field?.getAttribute('aria-invalid')==='true'){
  field.removeAttribute('aria-invalid');
  const ids=(field.getAttribute('aria-describedby')||'').split(/\s+/).filter(id=>id&&id!=='wideInputError');
  if(ids.length)field.setAttribute('aria-describedby',ids.join(' '));else field.removeAttribute('aria-describedby');
 }
}
function reportSearchInputError(id,message){
 status(message);
 const note=$(id);if(note)note.textContent=message;
 if(message==='Enter a signed 64-bit integer seed.')showSeedInputError(message,false);
}
$('query').addEventListener('input',clearSearchInputErrors);
seedField.addEventListener('input',()=>{
 const note=$('seedInputError');if(!note||note.hidden)return;
 if($('status').textContent===note.textContent)status('Ready. Enter your world settings and search.');
 note.hidden=true;seedField.removeAttribute('aria-invalid');
 const details=(seedField.getAttribute('aria-describedby')||'').split(/\s+/).filter(id=>id&&id!==note.id);
 if(details.length)seedField.setAttribute('aria-describedby',details.join(' '));else seedField.removeAttribute('aria-describedby');
});
// A completed center chunk already contains exact points. Surface only one as an
// explicitly incomplete preview; never feed it into selection, exports, or ranking.
const diamondPreview=route.family==='diamond'?Object.assign(document.createElement('p'),{className:'note',hidden:true}):null;
if(diamondPreview){
 diamondPreview.id='diamondScanPreview';diamondPreview.setAttribute('role','status');$('status').after(diamondPreview);
 for(const id of ['showOre','family','minY','maxY','exposure','hideMined'])for(const type of ['input','change'])$(id).addEventListener(type,()=>{diamondPreview.hidden=true;diamondPreview.textContent='';});
}
function showDiamondPreview(msg,p){
 if(!diamondPreview?.hidden||!$('showOre').checked)return;
 const f=filters();if(f.exposure!=='all'||f.hide)return;
 let first=null,d=Infinity;
 for(const pt of msg.points){if(!accept(pt,f))continue;const next=(pt[0]-p.x)**2+(pt[1]-p.playerY)**2+(pt[2]-p.z)**2;if(next<d){first=pt;d=next;}}
 if(!first)return;
 diamondPreview.textContent='Diamond preview: X '+first[0]+' / Y '+first[1]+' / Z '+first[2]+' · scan still running.';
 diamondPreview.hidden=false;
}
async function scan(e,keepWide=false){
 e?.preventDefault();if(state.busy)return;
 let p;try{p=readProfile();}catch(e){const advanced=document.querySelector('.advanced-world');if(advanced&&/height|coordinates or range/.test(e.message))advanced.open=true;status(e.message);if(e.message==='Enter a signed 64-bit integer seed.')showSeedInputError(e.message);return;}
 clearLiveTimer();rememberResult();
 retainingScan=!!(state.complete&&state.profile&&['seed','version','dimension','y','surface'].every(k=>state.profile[k]===p[k]));
 const keep=retainingScan,job=++state.job,oldWide=keepWide?state.wide:null,oldWideSelected=wideSelected;
 if(diamondPreview){diamondPreview.hidden=true;diamondPreview.textContent='';}
 busy(true,'scan');
 if(!keep){resetResult(keepWide);state.profile=null;state.scale=1;state.dx=0;state.dz=0;render();}
 else{state.dx=0;state.dz=0;draw();}
 status('Checking pinned version…');
 try{
  p.pin=await getPin(p.version);if(job!==state.job)return;
  const draft={ore:[],vein:[],biomes:[],starts:[],scanned:new Set(),exposure:new Map(),sections:[],clusters:[],segments:[]};
  if(!keep){state.profile=p;state.slime=p.dimension==='overworld'?slimeGrid(p.seed,p.bounds).filter(v=>v[2]):[];}
  const n=(p.bounds[2]-p.bounds[0]+1)*(p.bounds[3]-p.bounds[1]+1),oreEnabled=!mapOnly&&p.dimension!=='end',offset=oreEnabled?n:0;$('progress').max=n+offset;$('progress').value=0;
  let o=null;
  if(oreEnabled){o=await callWorker('ore',p,job,msg=>{draft.ore.push(...msg.points);draft.vein.push(...msg.veinPoints);draft.scanned.add(msg.cx+','+msg.cz);$('progress').value=msg.completedChunks;status('Ore scan '+msg.completedChunks+' / '+n+' chunks');if(!keep){state.ore=draft.ore;state.vein=draft.vein;draw();showDiamondPreview(msg,p);}});
   if(job!==state.job)return;
   draft.ore=o.points;draft.exposure=new Map(o.exposure.map(v=>[pointKey(v.slice(0,4)),v[4]]));draft.sections=o.sections??[];draft.clusters=clusterOre(o.points,p.bounds,{minY:p.dimension==='nether'?0:-64,maxY:p.dimension==='nether'?128:320});draft.vein=o.veinPoints;draft.segments=o.segments;
  }
  status('Reading biome and structure layers…');
  const result=await callWorker(o?.worldLayer===true&&route.family==='diamond'&&!p.surface?'world-layer':'world',p,job,msg=>{draft.biomes.push(...msg.points);draft.starts.push(...msg.starts);$('progress').value=offset+msg.done;draft.scanned.add(msg.cx+','+msg.cz);if(!keep){state.biomes=draft.biomes;state.starts=draft.starts;draw();}});
  if(job!==state.job)return;
  draft.biomes=result.points;draft.starts=result.starts;
  resetResult(keepWide);Object.assign(state,draft,{profile:p,complete:true,scale:1,dx:0,dz:0});
  if(keepWide){state.wide=oldWide;wideSelected=oldWideSelected;}
  if(p.view)liveScale=p.view.k;state.slime=p.dimension==='overworld'?slimeGrid(p.seed,p.bounds).filter(v=>v[2]):[];state.marked=loadMarks(p);state.markWarning=false;
  try{state.markers=readMarkers(localStorage,p);}catch{state.markerError=true;state.markers=[];}
  retainingScan=false;$('progress').value=n+offset;
  status('Complete · '+n+' chunks · '+(o?o.delivery+' data · ore '+o.elapsedMs+' ms / ':'map and structures only · ')+'world '+result.elapsedMs+' ms · map cache '+result.cacheHits+'/'+n+' chunks');
  const warning=finishLocalSource(p,...(o?[o,result]:[result]));p.restoreSource=$('source').value;if(warning)status($('status').textContent+warning);
  if(sectionTarget){const target=sectionTarget;sectionTarget=null;$('mode').value='ore';const hit=rows().find(v=>v.x===target.x&&v.y===target.y&&v.z===target.z);if(hit)state.selected=hit;}
  render();if(pendingPreferences){applyPreferences(pendingPreferences,true);pendingPreferences=null;}rememberResult();if(state.selected?.point&&state.selected.z===p.z&&document.body.dataset.kind==='ore'&&$('section')?.getBoundingClientRect().width&&e===undefined)$('section').scrollIntoView({block:'center',behavior:'instant'});
  saveProject('history',{...p,prefs:readPreferences()}).then(a=>renderProjects('history',a)).catch(projectError);
  if(keepWide)cv.scrollIntoView({block:'center',behavior:'instant'});
 }catch(e){
  if(job!==state.job)return;stopWorkers();retainingScan=false;sectionTarget=null;
  if(keep&&restorePrevious()){$('progress').value=$('progress').max;status('Scan failed: '+sourceError(e)+' · Previous completed map restored.');}
  else{resetResult(keepWide);state.profile=null;$('progress').value=0;status('Scan failed: '+sourceError(e));render();}
 }
 finally{if(job===state.job){if(diamondPreview)diamondPreview.hidden=true;retainingScan=false;busy(false);}}
}
function updateWideTargets(){
 $('wideControls').hidden=!wideEnabled;$('widePanel').hidden=!wideEnabled;
 $('wideStructureLabel').hidden=route.kind!=='structure';$('wideBiomeLabel').hidden=route.kind!=='biome';
 if(route.kind==='structure'){const sel=$('wideTarget'),old=sel.value,items=wideFamilies[$('dimension').value]??[];sel.replaceChildren(...items.map(id=>new Option(pretty(id),id)));sel.value=route.structure|| (items.includes(old)?old:items[0]);sel.disabled=state.busy||!!route.structure;}
}
function renderWide(){
 if(!wideEnabled)return;
 const w=state.wide,list=$('wideList');$('widePanel').hidden=!w;list.replaceChildren();$('wideExport').disabled=!w;
 if(!w){$('wideOverview').replaceChildren();$('wideOverview').setAttribute('hidden','');$('wideMeta').textContent='Choose a radius and run a wider search. Local scan results remain a separate operation.';return;}
 const q=w.wide;renderWideOverview(q);
 $('wideMeta').textContent='Search origin X '+q.origin.x+' / Z '+q.origin.z+' · '+pretty(q.target??'')+' · '+(q.kind==='structure'?q.checked+' / '+q.candidates+' candidates checked · '+q.generated+' generation checks · '+q.effectiveRadius+' block effective radius · '+q.reason:q.checked+' sampled points · '+q.step+' block spacing · '+q.matched+' matches · '+(q.surface?'base terrain surface':'Y '+q.y))+' · '+w.elapsedMs+' ms. '+q.semantics+(q.effectiveRadius<q.radius?' Radius reduced to respect the cell budget.':'');
 if(!q.rows.length){const t=document.createElement('p');t.textContent='No matching result in the checked candidates or samples. Try a different origin or radius; absence is not proof that the target is absent from the world.';list.append(t);}
 for(const [i,v] of q.rows.entries()){const row=document.createElement('div');row.className='project-row wide-row';row.dataset.index=String(i);row.classList.toggle('chosen',i===wideSelected);const t=document.createElement('span');t.textContent=(i+1)+'. '+pretty(v.id)+' · X '+v.x+(v.y===null?'':' Y '+v.y)+' Z '+v.z+' · '+v.distance.toFixed(1)+' blocks'+(v.pieceCount?' · '+v.pieceCount+' pieces':'');row.append(t,action('Select on map',()=>{wideSelected=i;renderWide();$('wideList').querySelector('[data-index="'+i+'"]').scrollIntoView({block:'nearest'});}),action('Scan here',()=>{if(state.busy)return;$('x').value=v.x;$('z').value=v.z;if(v.y!==null)$('slice').value=v.y;clearShareOutput();scan(null,true);}),action('Copy X Z',async()=>{try{await navigator.clipboard.writeText(v.x+' '+v.z);status('Coordinates copied.');}catch{status('Clipboard unavailable.');}}));if(q.kind==='biome'&&q.radius>128)row.append(action('Refine around match',()=>{if(state.busy)return;$('x').value=v.x;$('z').value=v.z;$('wideRadius').value=String(q.radius===8192?2048:q.radius===2048?512:128);clearShareOutput();wideSearch();}));list.append(row);}
}
function renderWideOverview(q){
 const svg=$('wideOverview');svg.removeAttribute('hidden');svg.replaceChildren();const plan=overviewPlan(q),NS='http://www.w3.org/2000/svg';
 const elem=(tag,attrs,text)=>{const e=document.createElementNS(NS,tag);for(const [k,v] of Object.entries(attrs))e.setAttribute(k,String(v));if(text!==undefined)e.textContent=text;svg.append(e);return e;};
 elem('rect',{width:640,height:320,rx:12,fill:'#112923'});
 for(let i=32;i<640;i+=32)elem('path',{d:'M'+i+' 0V320',stroke:'#52786c','stroke-opacity':.18});
 for(let i=32;i<320;i+=32)elem('path',{d:'M0 '+i+'H640',stroke:'#52786c','stroke-opacity':.18});
 elem('circle',{cx:plan.center.x,cy:plan.center.z,r:plan.radius,fill:'#2d6c54','fill-opacity':.15,stroke:'#81c5ac','stroke-dasharray':'5 5'});
 elem('path',{d:'M310 160h20M320 150v20',stroke:'#fff','stroke-width':2});
 elem('text',{x:14,y:21,fill:'#c4dcd1','font-size':12},'X '+q.origin.x+' / Z '+q.origin.z+' · '+q.effectiveRadius+' blocks');
 elem('text',{x:14,y:308,fill:'#c4dcd1','font-size':11},'Positions only · no terrain or safe-route information');
 for(const v of plan.points){
  const active=wideSelected===v.index;const g=elem('g',{'data-result':v.index,role:'button',tabindex:0,'aria-label':'Result '+(v.index+1)+' '+pretty(q.rows[v.index].id),'aria-pressed':active,style:'cursor:pointer'});
  const circle=document.createElementNS(NS,'circle');for(const [k,val] of Object.entries({cx:v.x,cy:v.z,r:active?13:10,fill:active?'#fff':'#e7b965',stroke:'#112923','stroke-width':2}))circle.setAttribute(k,String(val));g.append(circle);
  const label=document.createElementNS(NS,'text');for(const [k,val] of Object.entries({x:v.x,y:v.z+4,'text-anchor':'middle','font-size':11,'font-weight':700,fill:'#142b24','pointer-events':'none'}))label.setAttribute(k,String(val));label.textContent=String(v.index+1);g.append(label);
  const select=()=>{wideSelected=v.index;renderWide();const row=$('wideList').querySelector('[data-index="'+v.index+'"]');row?.scrollIntoView({block:'nearest'});row?.querySelector('button')?.focus({preventScroll:true});};
  g.onclick=select;g.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();select();}};
 }
}
async function wideSearch(){
 if(!wideEnabled||state.busy)return;
 clearSearchInputErrors();
 let p;try{p=readProfile();}catch(e){reportSearchInputError('wideInputError',e.message);return;}
 const target=route.kind==='structure'?(route.structure||$('wideTarget').value):$('wideBiome').value.trim().toLowerCase().replaceAll(' ','_');
 if(!target){reportSearchInputError('wideInputError','Enter a target.');return;}
 const wide={kind:route.kind,target,origin:{x:p.x,z:p.z},radius:Number($('wideRadius').value)};
 if(state.profile&&['seed','version','dimension','x','z','y','playerY','radius'].some(k=>state.profile[k]!==p[k]))invalidate();
 const job=++state.job;busy(true,'wide');renderWide();status('Preparing bounded wider search…');$('progress').value=0;
 try{p.pin=await getPin(p.version);if(job!==state.job)return;const result=await callWorker('world',p,job,m=>{$('progress').max=Math.max(1,m.total);$('progress').value=m.done;status('Wide search · '+m.done+' / '+m.total+' checks');},wide);if(job!==state.job)return;state.wide=result;const q=result.wide;$('progress').max=Math.max(1,q.candidates??q.checked);$('progress').value=q.checked;status('Wide search complete · '+q.rows.length+' results · '+q.reason+finishLocalSource(p,result));renderWide();$('widePanel').scrollIntoView({block:'nearest'});}
 catch(e){
  if(job!==state.job)return;
  stopWorkers();
  const message=sourceError(e);
  if(route.kind==='biome'&&/^(?:Error: )?Unknown biome for this version and dimension$/.test(message)){
   clearWide();
   const field=$('wideBiome'),note=$('wideInputError');
   field.setAttribute('aria-invalid','true');
   const ids=new Set((field.getAttribute('aria-describedby')||'').split(/\s+/).filter(Boolean));
   ids.add(note.id);field.setAttribute('aria-describedby',[...ids].join(' '));
   note.textContent='Unknown biome for this version and dimension. Choose a listed biome or check the ID.';
   const r=note.getBoundingClientRect();if(r.top<0||r.bottom>window.innerHeight)note.scrollIntoView({block:'nearest',behavior:'instant'});
  }
  status('Wide search failed: '+message+(state.wide?' · Previous wider results retained.':''));renderWide();
 }
 finally{if(job===state.job)busy(false);}
}
$('wideSearch').onclick=wideSearch;
$('wideBiome').addEventListener('input',clearSearchInputErrors);
for(const id of ['wideTarget','wideRadius','wideBiome'])$(id).addEventListener(id==='wideBiome'?'input':'change',()=>{if(!state.busy&&state.wide){clearWide();renderWide();status('Wider search settings changed. Search again.');}});
$('wideExport').onclick=()=>{if(!state.wide)return;download(new Blob([JSON.stringify(state.wide,null,2)],{type:'application/json'}),'ore-world-wide-search.json');};
$('dimension').addEventListener('change',updateWideTargets);
$('query').addEventListener('submit',scan);
$('query').addEventListener('invalid',e=>{const d=e.target.closest('details');if(d)d.open=true;},true);
$('clear').onclick=()=>{if(state.busy)return;clearLiveTimer();previousResult=null;clearRegion();resetResult();state.profile=null;$('progress').value=0;status('Results cleared. Local ore marks retained.');render();};
$('cancel').onclick=()=>{if(!state.busy)return;clearLiveTimer();const op=state.operation;sectionTarget=null;if(preparing){preparing=false;const out=$('setup-result');if(out)out.textContent='Data preparation cancelled. No further download will be started.';}++state.job;stopWorkers();const restored=op==='scan'&&retainingScan&&restorePrevious();retainingScan=false;if(op==='scan'&&!restored){resetResult(true);state.profile=null;}else if(op==='region'){if(!regionMatchesSettings())clearRegion();else renderRegion();}else if(op==='wide'){renderWide();}busy(false);$('progress').value=restored?$('progress').max:0;status(restored?'Cancelled. Previous completed map restored.':'Cancelled. Incomplete results discarded; other completed results retained.');render();};
$('mapCancel')?.addEventListener('click',()=>$('cancel').click());
$('restorePrevious')?.addEventListener('click',()=>{if(!state.busy&&restorePrevious()){$('progress').value=$('progress').max;status('Previous completed map restored.');syncRestore();}});
$('source').onchange=()=>$('jarLabel').hidden=$('source').value!=='local';
async function prepareData(){
 if(state.busy)return;
 const out=$('setup-result');if(!out)return;
 const version=$('version').value,source=$('source').value,file=$('jar').files[0];
 if(source==='local'&&!file){out.textContent='Choose a matching local client JAR first.';const d=document.querySelector('.map-data-settings');if(d)d.open=true;return;}
 const job=++state.job;preparing=true;busy(true,'prepare');out.textContent='Checking version integrity manifest…';status('Preparing local data…');$('progress').max=100;$('progress').value=0;
 const finish=()=>{if(job!==state.job)return;workers.prepare?.terminate();workers.prepare=null;preparing=false;busy(false);};
 try{
  const pin=await getPin(version);if(job!==state.job)return;
  const w=new Worker('/engine-experiments/prepare-data-worker.mjs',{type:'module'});workers.prepare=w;
  w.onmessage=({data:m})=>{
   if(job!==state.job||m.id!==job)return;
   if(m.type==='progress'){const pct=Math.min(100,Math.round(100*m.loaded/Math.max(1,m.total)));$('progress').value=pct;out.textContent='Reading selected data · '+pct+'% · verification follows';return;}
   if(m.type==='complete'){
    $('progress').value=100;
    if(m.cached){if(source!=='official'){$('source').value='cache-only';$('source').dispatchEvent(new Event('change'));}out.textContent='Data ready · Java '+version+' · '+m.entries.toLocaleString()+' verified files · '+(m.bytes/1048576).toFixed(2)+' MiB · saved in this browser.';status('Data ready. Run a search; no further official download is needed while the verified cache is available.');}
    else{out.textContent='Data verified, but browser storage could not save it. Keep the selected source and try a search.';status('Data verified; local cache unavailable.');}
   }else{out.textContent='Preparation failed: '+sourceError({message:m.error??'Unknown error'});status(out.textContent);}
   finish();
  };
  w.onerror=()=>{if(job!==state.job)return;out.textContent='Preparation failed: worker unavailable. Retry or use a local JAR.';status('Data preparation failed.');finish();};
  w.postMessage({id:job,pin,source,file:source==='local'?file:null});
 }catch(e){if(job!==state.job)return;out.textContent='Preparation failed: '+String(e.message);status('Data preparation failed.');finish();}
}
$('prepare-data')?.addEventListener('click',prepareData);
$('dimension').onchange=()=>{const d=$('dimension').value;syncSampling();$('slice').value=d==='nether'?'32':'64';$('minY').value=d==='overworld'?'-64':'0';$('maxY').value=d==='overworld'?'319':d==='end'?'255':'127';$('biomeFamily').value='all';if(!route.structure)$('structureFamily').value='all';};
function invalidate(){if(state.busy)return;pendingPreferences=null;rememberResult();clearLiveTimer();if(region&&!regionMatchesSettings())clearRegion();resetResult();state.profile=null;$('progress').value=0;status('World settings changed. Scan to update.');render();}
for(const id of ['version','seed','dimension','x','z','radius','slice','playerY'])$(id).addEventListener('change',invalidate);
$('biomeSampling')?.addEventListener('change',()=>{clearShareOutput();invalidate();});
for(const id of ['seed','x','z','slice','playerY'])$(id).addEventListener('input',()=>{if(state.profile||state.wide||(region&&!regionMatchesSettings()))invalidate();});
const cv=$('map'),ctx=cv.getContext('2d');
let transform=null;
const biomePalette={plains:'#9fb862',sunflower_plains:'#b1ca6b',forest:'#507f48',flower_forest:'#75a858',birch_forest:'#86a969',old_growth_birch_forest:'#6d8e61',dark_forest:'#345942',pale_garden:'#71806b',taiga:'#456f5f',old_growth_pine_taiga:'#41685b',old_growth_spruce_taiga:'#315648',snowy_taiga:'#a7c0ba',snowy_plains:'#dce5e6',ice_spikes:'#9fc8df',ocean:'#3a78b0',deep_ocean:'#225481',cold_ocean:'#568fb2',deep_cold_ocean:'#2d678d',frozen_ocean:'#97bdcf',deep_frozen_ocean:'#6289aa',lukewarm_ocean:'#499fae',deep_lukewarm_ocean:'#2c7184',warm_ocean:'#52b7bc',river:'#4387c6',frozen_river:'#a3c4db',desert:'#d8bb77',beach:'#e3cb94',snowy_beach:'#d6d2c2',savanna:'#b8a65d',savanna_plateau:'#a99155',windswept_savanna:'#aa8957',badlands:'#bd6e49',wooded_badlands:'#9f8150',eroded_badlands:'#d58f61',jungle:'#357c43',sparse_jungle:'#629b53',bamboo_jungle:'#4a985d',swamp:'#556d42',mangrove_swamp:'#547f57',mushroom_fields:'#9c7ba8',meadow:'#8eb285',grove:'#b5cac1',snowy_slopes:'#d7e2ed',frozen_peaks:'#acc9d8',jagged_peaks:'#babcc8',stony_peaks:'#8f9594',stony_shore:'#92969a',cherry_grove:'#d49bb7',lush_caves:'#508d69',dripstone_caves:'#a18168',deep_dark:'#26516a',nether_wastes:'#9e4d43',crimson_forest:'#b9474c',warped_forest:'#3d8e8d',soul_sand_valley:'#876e5e',basalt_deltas:'#6c646d',the_end:'#b3a76f',end_highlands:'#c0b47b',end_midlands:'#9f9368',end_barrens:'#776c59',small_end_islands:'#8e8060',the_void:'#37434a'};
function updateBiomeOptions(){
 const el=$('biomeChoices');if(!el)return;
 const d=$('dimension').value,nether=new Set(['nether_wastes','crimson_forest','warped_forest','soul_sand_valley','basalt_deltas']),end=new Set(['the_end','end_highlands','end_midlands','end_barrens','small_end_islands','the_void']);
 const names=new Set(biomeRegistry?.[$('version').value]??Object.keys(biomePalette));const pin=pins.get($('version').value);
 if(!biomeRegistry&&pin)for(const path of Object.keys(pin.files)){const match=path.match(/^data\/minecraft\/worldgen\/biome\/([a-z0-9_]+)\.json$/);if(match)names.add(match[1]);}
 el.replaceChildren(...[...names].filter(v=>d==='nether'?nether.has(v):d==='end'?end.has(v):!nether.has(v)&&!end.has(v)).sort().map(v=>{const o=document.createElement('option');o.value=v;o.label=pretty(v);return o;}));
}
function biomeColor(id){const key=id.replace(/^minecraft:/,'');if(Object.hasOwn(biomePalette,key))return biomePalette[key];let h=2166136261;for(const c of id)h=Math.imul(h^c.charCodeAt(0),16777619);return 'hsl('+((h>>>0)%360)+' 42% '+(42+((h>>>8)%21))+'%)';}
function fillBiomeKey(id,items){const e=$(id);if(!e)return;const focused=document.activeElement?.dataset.biomeKey;e.replaceChildren();e.hidden=!items.length;if(!items.length)return;const select=$(id==='regionLegend'?'regionFilter':'biomeFamily'),title=document.createElement('strong');title.textContent='Biome colors';e.append(title);
 const set=id=>{if(state.busy)return;select.value=id;if(select.id==='biomeFamily'){$('showBiome').checked=true;pendingPreferences=null;renderList();draw();clearShareOutput();}else select.dispatchEvent(new Event('change'));};
 const all=action('All',()=>set('all'));all.dataset.biomeKey='all';all.setAttribute('aria-pressed',String(select.value==='all'));e.append(all);
 for(const v of items.slice(0,8)){const row=action('',()=>set(select.value===v.id?'all':v.id)),dot=document.createElement('i');dot.style.background=biomeColor(v.id);dot.setAttribute('aria-hidden','true');row.dataset.biomeKey=v.id;row.setAttribute('aria-pressed',String(select.value===v.id));row.append(dot,document.createTextNode(pretty(v.id)+' ('+v.count+')'));e.append(row);}if(items.length>8){const more=document.createElement('small');more.textContent='+'+(items.length-8)+' more; use the biome filter.';e.append(more);}
 if(focused)[...e.querySelectorAll('button')].find(b=>b.dataset.biomeKey===focused)?.focus({preventScroll:true});
}
function renderBiomeKey(){const counts=new Map();if(state.profile&&state.complete&&$('showBiome').checked)for(const v of state.biomes)counts.set(v[3],(counts.get(v[3])??0)+1);fillBiomeKey('biomeLegend',[...counts].map(([id,count])=>({id,count})).sort((a,b)=>b.count-a.count||a.id.localeCompare(b.id)));}
function regionMatchesSettings(){
 if(!region)return false;
 // Valid local navigation can move X/Z within or away from the preview.
 // Reject invalid inputs using the scan rules without requiring the source JAR.
 try{const {seed,version,dimension,y}=readWorldSettings();
  return region.seed===seed&&region.version===version&&region.dimension===dimension&&region.wide.surface===surfaceMode()&&(region.wide.surface||region.wide.y===y);
 }catch{return false;}
}
function clearRegion(){region=null;regionSelected=null;renderRegion();}
function syncRegionControls(){
 if(!regionEnabled)return;
 for(const id of ['regionRadius','regionLoad','regionFilter','regionExport','regionDetail','regionZoomIn','regionZoomOut','regionSearchTarget']){
  const e=$(id);if(!e)continue;
  e.disabled=state.busy||(['regionFilter','regionExport'].includes(id)&&!region)||(['regionDetail','regionZoomIn','regionZoomOut','regionSearchTarget'].includes(id)&&!regionSelected)||(id==='regionZoomIn'&&region?.wide.radius===512)||(id==='regionZoomOut'&&region?.wide.radius===8192);
 }
}
function renderRegion(){
 if(!regionEnabled)return;
 const svg=$('regionSvg'),select=$('regionFilter'),label=$('regionSelection');
 svg.replaceChildren();
 if(!region){fillBiomeKey('regionLegend',[]);select.replaceChildren(new Option('All sampled biomes','all'));$('regionMeta').textContent='Load a regional preview to inspect sampled biomes. The detailed map remains a separate four-block scan.';label.textContent='No sample selected.';svg.setAttribute('hidden','');syncRegionControls();return;}
 const q=region.wide,NS='http://www.w3.org/2000/svg';
 const old=select.value;select.replaceChildren(new Option('All sampled biomes','all'),...q.legend.map(v=>new Option(pretty(v.id)+' ('+v.count+')',v.id)));select.value=[...select.options].some(o=>o.value===old)?old:'all';
 svg.removeAttribute('hidden');fillBiomeKey('regionLegend',q.legend);
 const elem=(tag,attrs,txt)=>{const e=document.createElementNS(NS,tag);for(const [k,v] of Object.entries(attrs))e.setAttribute(k,String(v));if(txt!==undefined)e.textContent=txt;svg.append(e);return e;};
 elem('rect',{width:360,height:360,rx:10,fill:'#112923'});
 for(const p of q.samples){const active=regionSelected?.x===p.x&&regionSelected?.z===p.z;const match=select.value==='all'||select.value===p.id;
  const cell=elem('rect',{x:15+p.ix*10,y:15+p.iz*10,width:8,height:8,rx:1,fill:biomeColor(p.id),opacity:match?1:.18,stroke:active?'#fff':'none','stroke-width':active?2:0,'data-sample':p.ix+','+p.iz,'aria-hidden':'true'});
  const t=document.createElementNS(NS,'title');t.textContent=pretty(p.id)+' · X '+p.x+' / Y '+(p.y??q.y)+' / Z '+p.z;cell.append(t);
  cell.onclick=()=>{if(state.busy)return;regionSelected=p;renderRegion();};
 }
 $('regionMeta').textContent=region.version+' · '+region.dimension+' · '+(q.surface?'Base terrain surface':'Y '+q.y)+' · '+q.checked+' sample points · '+q.step+'-block spacing · '+(q.radius*2).toLocaleString()+'-block nominal span. '+q.semantics;
 label.textContent=regionSelected?pretty(regionSelected.id)+' · X '+regionSelected.x+' / Y '+(regionSelected.y??q.y)+' / Z '+regionSelected.z:'Choose a sample or use the arrow keys.';
 syncRegionControls();
}
async function loadRegion(origin=null,radius=null){
 if(!regionEnabled||state.busy)return;
 clearSearchInputErrors();
 let p;try{p=readProfile();}catch(e){if(region&&!regionMatchesSettings())clearRegion();reportSearchInputError('regionInputError',e.message);return;}
 const wide={kind:'region',origin:origin??{x:p.x,z:p.z},radius:radius??Number($('regionRadius').value)};
 const job=++state.job;if(!regionMatchesSettings())clearRegion();busy(true,'region');renderRegion();status('Preparing regional biome samples…');$('progress').value=0;
 try{
  p.pin=await getPin(p.version);if(job!==state.job)return;
  const result=await callWorker('world',p,job,m=>{$('progress').max=m.total;$('progress').value=m.done;status('Regional sampling · '+m.done+' / '+m.total);},wide);
  if(job!==state.job)return;
  region={...result,dataHash:p.pin.inventoryHash};regionSelected=result.wide.samples.reduce((best,v)=>!best||Math.hypot(v.x-wide.origin.x,v.z-wide.origin.z)<Math.hypot(best.x-wide.origin.x,best.z-wide.origin.z)?v:best,null);
  $('regionRadius').value=String(wide.radius);$('regionFilter').value='all';
  status('Regional preview complete · '+result.wide.checked+' sampled points'+finishLocalSource(p,result));renderRegion();
 }catch(e){if(job!==state.job)return;stopWorkers();if(!regionMatchesSettings())clearRegion();else{$('regionRadius').value=String(region.wide.radius);renderRegion();}status('Regional preview failed: '+sourceError(e)+(region?' · Previous regional preview retained.':''));}
 finally{if(job===state.job)busy(false);}
}
if(regionEnabled){
 $('regionPanel').hidden=false;
 $('regionLoad').onclick=()=>loadRegion();
 $('regionFilter').onchange=renderRegion;
 $('regionSvg').onkeydown=e=>{
  if(state.busy||!region||!regionSelected)return;
  const d={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];if(!d)return;e.preventDefault();
  const next=region.wide.samples.find(p=>p.ix===regionSelected.ix+d[0]&&p.iz===regionSelected.iz+d[1]);if(next){regionSelected=next;renderRegion();}
 };
 $('regionDetail').onclick=()=>{if(state.busy||!regionSelected||!regionMatchesSettings())return;$('x').value=String(regionSelected.x);$('z').value=String(regionSelected.z);$('mode').value='biome';clearShareOutput();scan();};
 $('regionZoomIn').onclick=()=>{if(!state.busy&&regionSelected&&region.wide.radius>512)loadRegion({x:regionSelected.x,z:regionSelected.z},region.wide.radius===8192?2048:512);};
 $('regionZoomOut').onclick=()=>{if(!state.busy&&regionSelected&&region.wide.radius<8192)loadRegion({x:regionSelected.x,z:regionSelected.z},region.wide.radius===512?2048:8192);};
 $('regionExport').onclick=()=>{if(region&&!state.busy)download(new Blob([JSON.stringify(region,null,2)],{type:'application/json'}),'ore-world-region-samples.json');};
 $('regionSearchTarget').hidden=route.kind!=='biome';
 $('regionSearchTarget').onclick=()=>{if(!regionSelected||state.busy||!regionMatchesSettings())return;$('wideBiome').value=regionSelected.id.slice(10);$('x').value=String(regionSelected.x);$('z').value=String(regionSelected.z);$('wideRadius').value='512';clearShareOutput();wideSearch();};
 renderRegion();
}
function validYFilter(){const d=state.profile?.dimension??$('dimension').value,lo=d==='overworld'?-64:0,hi=d==='overworld'?319:d==='nether'?127:255,a=Number($('minY').value),b=Number($('maxY').value);return $('minY').value!==''&&$('maxY').value!==''&&Number.isSafeInteger(a)&&Number.isSafeInteger(b)&&a>=lo&&b<=hi&&a<=b;}
function filters(){const min=Number($('minY').value),max=Number($('maxY').value);return {min,max,valid:validYFilter(),f:$('family').value,exposure:$('exposure').value,hide:$('hideMined').checked};}
function accept(p,f=filters()){return f.valid&&p[1]>=f.min&&p[1]<=f.max&&(f.f==='all'||family(p[3])===f.f)&&(f.exposure==='all'||(state.exposure.get(pointKey(p))??'unknown')===f.exposure)&&(!f.hide||!state.marked.has(pointKey(p)));}
function draw(){
 const w=cv.clientWidth,h=cv.clientHeight,dpr=Math.min(2,devicePixelRatio||1);if(!w||!h)return;
 if(cv.width!==Math.round(w*dpr)||cv.height!==Math.round(h*dpr)){cv.width=Math.round(w*dpr);cv.height=Math.round(h*dpr);}
 const paperAtlas=document.body.classList.contains('product-site');ctx.setTransform(dpr,0,0,dpr,0,0);ctx.fillStyle=paperAtlas?'#f6ecd6':'#122725';ctx.fillRect(0,0,w,h);transform=null;
 const empty=$('mapEmpty');if(empty)empty.hidden=Boolean(state.profile)||state.busy;const hud=$('mapHud');if(hud)hud.hidden=!state.profile;if(!state.profile){if(!empty){ctx.fillStyle='#a8c5be';ctx.textAlign='center';ctx.font='14px system-ui';ctx.fillText('Run a world scan to render calculated data',w/2,h/2);}return;}
 const p=state.profile,[x0,z0,x1,z1]=p.bounds,span=(x1-x0+1)*16,k=p.view?fitLiveScale(p.view,w,h):Math.max(.1,Math.min((w-36)/span,(h-36)/span)*state.scale),ox=p.view?w/2-(p.view.x-x0*16)*k+state.dx:w/2-span*k/2+state.dx,oz=p.view?h/2-(p.view.z-z0*16)*k+state.dz:h/2-span*k/2+state.dz;
 const X=x=>ox+(x-x0*16)*k,Z=z=>oz+(z-z0*16)*k;transform={X,Z,k,x0,z0,ox,oz};
 if(paperAtlas){ctx.fillStyle='#122725';ctx.fillRect(X(x0*16),Z(z0*16),(x1-x0+1)*16*k,(z1-z0+1)*16*k);ctx.strokeStyle='#ac8450';ctx.lineWidth=1.5;ctx.strokeRect(X(x0*16)-.5,Z(z0*16)-.5,(x1-x0+1)*16*k+1,(z1-z0+1)*16*k+1);}
 if(hud){const bar=scaleBar(k);$('mapScaleLine').style.width=bar.pixels+'px';$('mapScaleLabel').textContent=Number(bar.blocks.toPrecision(3))+' blocks';const center={x:Math.round((w/2-ox)/k+x0*16),z:Math.round((h/2-oz)/k+z0*16)};$('mapCenter').textContent='View X '+center.x+' / Z '+center.z;}
 if($('showBiome').checked){if(p.view&&$('biomeFamily').value==='all'){const chunks=new Map();for(const pt of state.biomes){const cx=Math.floor(pt[0]/16),cz=Math.floor(pt[2]/16),key=cx+','+cz;if(!chunks.has(key))chunks.set(key,[]);chunks.get(key).push(pt);}ctx.imageSmoothingEnabled=false;for(const [key,pts] of chunks){if(pts.length!==16)continue;const [cx,cz]=key.split(',').map(Number),cacheKey=JSON.stringify([p.seed,p.version,p.dimension,p.pin.inventoryHash,p.surface===true?'surface':p.y,key]);const tile=raster.get(cacheKey,()=>{const c=document.createElement('canvas');c.width=c.height=4;const g=c.getContext('2d');for(const [x,y,z,b] of pts){g.fillStyle=biomeColor(b);g.fillRect(Math.floor((x-cx*16)/4),Math.floor((z-cz*16)/4),1,1);}return c;});ctx.drawImage(tile,X(cx*16),Z(cz*16),16*k+.1,16*k+.1);}}else for(const [x,y,z,b] of state.biomes){ctx.fillStyle=biomeColor(b);ctx.globalAlpha=$('biomeFamily').value==='all'||$('biomeFamily').value===b?1:.18;ctx.fillRect(X(x-2),Z(z-2),4*k+.5,4*k+.5);ctx.globalAlpha=1;}}
 if($('showSlime').checked&&p.dimension==='overworld'){ctx.fillStyle='#73eb6560';ctx.strokeStyle='#7bed8d';ctx.lineWidth=2;for(const [cx,cz] of state.slime){ctx.fillRect(X(cx*16),Z(cz*16),16*k,16*k);ctx.strokeRect(X(cx*16),Z(cz*16),16*k,16*k);}}
 ctx.strokeStyle='#bdd9cf44';ctx.lineWidth=1;
 for(let x=x0;x<=x1+1;x++){ctx.beginPath();ctx.moveTo(X(x*16),Z(z0*16));ctx.lineTo(X(x*16),Z((z1+1)*16));ctx.stroke();}
 for(let z=z0;z<=z1+1;z++){ctx.beginPath();ctx.moveTo(X(x0*16),Z(z*16));ctx.lineTo(X((x1+1)*16),Z(z*16));ctx.stroke();}
 const f=filters();
 if($('showOre').checked)for(const pt of state.ore){if(!accept(pt,f))continue;ctx.fillStyle=oreColors[family(pt[3])]??'#fff';ctx.globalAlpha=state.marked.has(pointKey(pt))?.22:.78;ctx.fillRect(X(pt[0]),Z(pt[2]),Math.max(1.2,k*.68),Math.max(1.2,k*.68));}
 ctx.globalAlpha=1;
 if($('showVein').checked&&!$('showVein').disabled){ctx.strokeStyle='#ffd37f';ctx.lineWidth=1;for(const pt of state.vein){if(!accept(pt,f))continue;ctx.strokeRect(X(pt[0]),Z(pt[2]),Math.max(2,k),Math.max(2,k));}}
 if($('showStarts').checked)for(const s of visibleStarts()){const x=X(s.anchor.x),z=Z(s.anchor.z);ctx.fillStyle='#fff4d7';ctx.strokeStyle='#1a2c2b';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(x,z-7);ctx.lineTo(x+7,z);ctx.lineTo(x,z+7);ctx.lineTo(x-7,z);ctx.closePath();ctx.fill();ctx.stroke();}
 if($('showMarkers').checked)for(const m of state.markers){const x=X(m.x),z=Z(m.z);if(x<0||z<0||x>w||z>h)continue;ctx.fillStyle=m.visited?'#8ab4ac':'#f3a8ff';ctx.strokeStyle='#122725';ctx.lineWidth=2;ctx.beginPath();ctx.arc(x,z,6,0,Math.PI*2);ctx.fill();ctx.stroke();}
 if($('showMarkers').checked&&$('showOrder').checked&&state.complete){const route=explorationOrder(state.markers,p);ctx.strokeStyle='#f3a8ff';ctx.lineWidth=1.5;ctx.setLineDash([5,5]);ctx.beginPath();ctx.moveTo(X(p.x),Z(p.z));for(const m of route.steps)ctx.lineTo(X(m.x),Z(m.z));ctx.stroke();ctx.setLineDash([]);}
 ctx.strokeStyle='#fff';ctx.lineWidth=1.5;const px=X(p.x),pz=Z(p.z);ctx.beginPath();ctx.moveTo(px-7,pz);ctx.lineTo(px+7,pz);ctx.moveTo(px,pz-7);ctx.lineTo(px,pz+7);ctx.stroke();
 if(state.selected){const x=X(state.selected.x),z=Z(state.selected.z);ctx.strokeStyle='#fff';ctx.lineWidth=2;ctx.beginPath();ctx.arc(x,z,9,0,Math.PI*2);ctx.stroke();}
}
function visibleStarts(){const f=route.structure||$('structureFamily').value;return state.starts.filter(s=>f==='all'||structureFamily(s.id)===f);}
function rows(){
 if(!state.profile)return [];
 const p=state.profile,f=filters(),mode=$('mode').value,metric=$('sort').value==='3d'?'3d':'horizontal';
 const groupRows=groups=>groups.filter(s=>f.f==='all'||f.f===s.family).map(s=>({s,visible:s.points.filter(v=>accept(v,f))})).filter(v=>v.visible.length).map(({s,visible})=>{const pending=visible.filter(v=>!state.marked.has(pointKey(v))),candidates=pending.length?pending:visible;const v=candidates.reduce((a,b)=>distanceTo(b,p,metric)<distanceTo(a,p,metric)?b:a);return {key:s.id,title:pretty(s.family)+' '+(mode==='cluster'?'cluster':'segment')+' · '+visible.length+' visible / '+s.observedBlocks+' observed',x:v[0],y:v[1],z:v[2],kind:mode,point:v,members:visible,observedBlocks:s.observedBlocks,rawBlocks:s.rawBlocks,bounds:s.bounds,marked:!pending.length,note:(s.touchesScanBoundary?'Touches scan boundary · ':'')+'Y '+s.bounds.min[1]+' to '+s.bounds.max[1]+' · '+pending.length+' unmarked of '+visible.length+' visible blocks'};});
 let out=mode==='ore'?state.ore.filter(v=>accept(v,f)).map(v=>({key:pointKey(v),title:pretty(v[3]),x:v[0],y:v[1],z:v[2],kind:'ore',point:v,marked:state.marked.has(pointKey(v))})):
 mode==='cluster'?groupRows(state.clusters):mode==='vein'?groupRows(state.segments):
 mode==='biome'?state.biomes.filter(b=>$('biomeFamily').value==='all'||b[3]===$('biomeFamily').value).map(([x,y,z,id])=>({key:'biome:'+x+','+y+','+z,title:pretty(id),x,y,z,kind:'biome',note:p.surface?'Sampled biome at estimated base terrain surface (before decoration); not a global nearest-biome search':'Sampled biome at selected Y; not a global nearest-biome search'})):
 mode==='slime'?state.slime.map(([cx,cz])=>({key:'slime:'+cx+','+cz,title:'Slime chunk',x:cx*16+8,y:null,z:cz*16+8,kind:'slime',note:'Chunk '+cx+', '+cz+' · center marker, spawn conditions still apply'})):
 visibleStarts().map(s=>({key:s.id+':'+s.cx+','+s.cz,title:pretty(s.id),x:s.anchor.x,y:null,z:s.anchor.z,kind:'structure',note:'Start chunk '+s.cx+', '+s.cz+' · '+s.pieceCount+' pieces'}));
 for(const v of out){v.exposure=v.point?(state.exposure.get(pointKey(v.point))??'unknown'):null;v.horizontalDistance=distanceTo([v.x,v.y,v.z],p);v.distance3d=v.y===null?null:distanceTo([v.x,v.y,v.z],p,'3d');v.distance=metric==='3d'&&v.distance3d!==null?v.distance3d:v.horizontalDistance;}
 out.sort((a,b)=>($('sort').value==='height'?(b.y??-999)-(a.y??-999):a.distance-b.distance)||a.x-b.x||a.z-b.z||(a.y??0)-(b.y??0)||a.key.localeCompare(b.key));
 return out;
}
function choose(v){state.selected=v;renderList();draw();drawAnalysis();}
function centerSelection(v){if(!transform||state.busy)return;clearLiveTimer();clearShareOutput();state.dx+=cv.clientWidth/2-transform.X(v.x);state.dz+=cv.clientHeight/2-transform.Z(v.z);draw();cv.scrollIntoView({block:'center',behavior:'instant'});}
const oreModes=['ore','cluster','vein'];
const oreFamilies={overworld:['diamond','iron','copper','gold','coal','emerald','redstone','lapis'],nether:['ancient_debris','nether_gold','nether_quartz'],end:[]};
function syncResultControls(){const f=$('family').value,mode=$('mode'),noVeins=mapOnly||(state.profile?.dimension??$('dimension').value)!=='overworld'||!['all','iron','copper'].includes(f);const veinOption=[...mode.options].find(o=>o.value==='vein');if(veinOption){veinOption.disabled=noVeins;veinOption.hidden=noVeins;if(noVeins&&mode.value==='vein')mode.value=mapOnly?'biome':'ore';}document.body.classList.toggle('no-vein-data',noVeins);$('showVein').disabled=noVeins;document.body.dataset.resultMode=mode.value;for(const opt of $('sort').options){opt.disabled=(opt.value==='3d'&&!oreModes.includes(mode.value))||(opt.value==='height'&&['structure','slime'].includes(mode.value));opt.hidden=opt.disabled;}if($('sort').selectedOptions[0]?.disabled)$('sort').value='distance';if($('queryMineral'))$('queryMineral').value=f;}
function syncMetrics(){if(!state.profile)return;const f=$('family').value,matchFamily=v=>f==='all'||v===f;if(!mapOnly&&state.profile.dimension!=='end'){$('oreCount').textContent=state.ore.filter(v=>matchFamily(family(v[3]))).length.toLocaleString();$('clusterCount').textContent=state.clusters.filter(v=>matchFamily(v.family)).length.toLocaleString();$('veinCount').textContent=state.segments.filter(v=>matchFamily(v.family)).length.toLocaleString();}}
function syncMapControls(){for(const id of ['zoomIn','zoomOut','resetView'])$(id).disabled=state.busy||!state.profile;}
function action(text,fn){const b=document.createElement('button');b.type='button';b.textContent=text;b.onclick=fn;return b;}
function renderOreKey(){const el=$('oreLegend');if(!el)return;el.replaceChildren();el.hidden=mapOnly||!state.complete||!$('showOre').checked||state.profile?.dimension==='end';if(el.hidden)return;const counts=new Map(),f=filters();for(const pt of state.ore)if(accept(pt,f)){const k=family(pt[3]);counts.set(k,(counts.get(k)??0)+1);}const title=document.createElement('strong');title.textContent='Ore blocks · current filters';el.append(title);for(const [id,n] of counts){const b=document.createElement('span'),i=document.createElement('i');i.style.background=oreColors[id];b.append(i,document.createTextNode(pretty(id)+' '+n.toLocaleString()));el.append(b);}if(!counts.size)el.append(document.createTextNode('No visible ore blocks.'));}
function renderList(){
 syncResultControls();syncMetrics();syncMapControls();renderBiomeKey();renderOreKey();const rr=rows(),list=$('list'),oldScroll=list.scrollTop,focusedKey=document.activeElement?.closest('#list .result')?.dataset.resultKey;list.replaceChildren();if(state.selected)state.selected=rr.find(v=>v.key===state.selected.key)??null;const invalidY=['ore','cluster','vein'].includes($('mode').value)&&!validYFilter();$('listMeta').textContent=invalidY?'Enter a valid Y range: whole numbers within this dimension, minimum must not exceed maximum.':!state.profile?(state.busy?'Searching…':'Run a local scan to see results.'):rr.length.toLocaleString()+' results · showing first '+Math.min(state.limit,rr.length)+(state.complete?(rr.length?'':' · No matches in this scan. Try a different filter or location.'):' · partial');
 for(const v of rr.slice(0,state.limit)){const b=action('',()=>choose(v));b.className='result';b.dataset.resultKey=v.key;b.setAttribute('aria-pressed',String(state.selected?.key===v.key));const a=document.createElement('strong');a.textContent=v.title+(v.marked?' ✓':'');const sub=document.createElement('span');sub.className='result-coordinates';for(const [axis,value] of [['X',v.x],['Y',v.y],['Z',v.z]])if(value!==null){const cell=document.createElement('span'),label=document.createElement('span');label.className='coord-axis';label.textContent=axis;const number=document.createElement('b');number.textContent=String(value);cell.append(label,number);sub.append(cell);}const distance=document.createElement('span');distance.className='result-distance';distance.textContent=v.distance.toFixed(1)+' blocks · '+(v.y!==null&&$('sort').value==='3d'?'3D':'horizontal');b.append(a,sub,distance);list.append(b);}
 list.scrollTop=oldScroll;if(focusedKey){const focused=[...list.children].find(e=>e.dataset.resultKey===focusedKey);focused?.focus({preventScroll:true});}
 $('more').hidden=rr.length<=state.limit;
 const e=$('selected');e.replaceChildren();
 const v=state.selected;e.toggleAttribute('data-empty',!v);if(v){const t=document.createElement('strong');t.textContent=v.title;const d=document.createElement('p');d.textContent=[v.x,v.y,v.z].filter(x=>x!==null).join(', ')+(v.exposure?' · '+v.exposure:'')+(v.note?' · '+v.note:'');e.append(t,d,action('Center on map',()=>centerSelection(v)),action('Copy coordinates',async()=>{try{await navigator.clipboard.writeText([v.x,v.y,v.z].filter(x=>x!==null).join(' '));status('Coordinates copied.');}catch{status('Clipboard unavailable. Select and copy the coordinates.');}}));
 if(state.complete&&v.point)e.append(action('Section through this ore',()=>{if(state.busy)return;if(state.profile.z!==v.z){$('z').value=String(v.z);clearShareOutput();sectionTarget={x:v.x,y:v.y,z:v.z};scan();}else{$('section').scrollIntoView({block:'center',behavior:'instant'});}}));
 if(state.complete)e.append(action('Use as world marker',()=>{fillMarker({x:v.x,y:v.y,z:v.z,label:v.title.slice(0,80),note:v.note??'',visited:false},null);$('markerLabel').focus();}));
 if(v.point)e.append(action(state.marked.has(pointKey(v.point))?'Unmark ore':'Mark ore',()=>{const k=pointKey(v.point);if(state.marked.has(k))state.marked.delete(k);else state.marked.add(k);saveMarks();state.selected=rows().find(row=>row.key===v.key)??null;renderList();draw();if(state.markWarning)status('Local storage unavailable; mark kept for this session only.');}));
 if(v.members)e.append(action(v.marked?'Unmark visible blocks':'Mark visible blocks',()=>{for(const pt of v.members){const k=pointKey(pt);if(v.marked)state.marked.delete(k);else state.marked.add(k);}saveMarks();state.selected=rows().find(row=>row.key===v.key)??null;renderList();draw();if(state.markWarning)status('Local storage unavailable; marks kept for this session only.');}));
 }else e.textContent='Select a result to inspect coordinates.';
 $('next').disabled=!state.complete||!rr.some(v=>v.point&&!state.marked.has(pointKey(v.point)));
 $('export').disabled=!state.complete||!rr.length;$('exportJson').disabled=!state.complete||!rr.length;$('exportPng').disabled=!state.complete;
}
function render(){updateBiomeOptions();const p=state.profile;
 // Presentation only: reveal analysis before drawing, so canvas dimensions are valid.
 const analysis=$('ore-analysis'),analysisIdle=$('analysisIdle');
 if(analysis)analysis.hidden=!state.complete;
 if(analysisIdle)analysisIdle.hidden=state.complete;
 const metrics=document.querySelector('.metrics');if(metrics)metrics.hidden=!p;const dimension=p?.dimension??$('dimension').value,end=dimension==='end'||mapOnly,noSlime=dimension!=='overworld';for(const id of ['showOre','showVein','family','minY','maxY','exposure','hideMined'])$(id).disabled=end;$('showSlime').disabled=noSlime;for(const option of $('mode').options){option.disabled=(end&&['ore','cluster','vein'].includes(option.value))||(noSlime&&option.value==='slime');option.hidden=option.disabled;}if($('mode').selectedOptions[0]?.disabled)$('mode').value=route.kind==='biome'||route.kind==='map'?'biome':'structure';document.body.classList.toggle('no-ore-data',end);document.body.classList.toggle('no-slime-data',noSlime);$('oreCount').textContent=end?'N/A':p?state.ore.length.toLocaleString():'—';$('clusterCount').textContent=end?'N/A':p?state.clusters.length.toLocaleString():'—';$('veinCount').textContent=end?'N/A':p?state.segments.length.toLocaleString():'—';$('startCount').textContent=p?state.starts.filter(s=>!route.structure||structureFamily(s.id)===route.structure).length.toLocaleString():'—';$('mapMeta').textContent=p?'Java '+p.version+' · '+pretty(p.dimension)+' · X '+p.x+' / Z '+p.z+(p.surface?' · base terrain surface':' · biome Y '+p.y)+(p.view?' · live viewport':''):'No computed data yet';
 const select=$('family'),value=select.value,fs=oreFamilies[dimension]??[];select.replaceChildren(new Option('All minerals','all'),...fs.map(f=>new Option(pretty(f),f)));if(route.family){select.replaceChildren(new Option(pretty(route.family),route.family));select.value=route.family;select.disabled=true;}else select.value=fs.includes(value)?value:'all';if($('queryMineral')){const q=$('queryMineral');q.replaceChildren(...Array.from(select.options,o=>new Option(o.text,o.value)));q.value=select.value;q.disabled=state.busy||end;}const sf=$('structureFamily'),sv=sf.value,types=[...new Set([...state.starts.map(s=>structureFamily(s.id)),...(sv&&sv!=='all'?[sv]:[])])].sort();sf.replaceChildren(new Option('All observed structures','all'),...types.map(t=>new Option(pretty(t),t)));if(route.structure){sf.replaceChildren(new Option(pretty(route.structure),route.structure));sf.disabled=true;}else sf.value=types.includes(sv)?sv:'all';const bf=$('biomeFamily'),bv=bf.value,bs=[...new Set([...state.biomes.map(b=>b[3]),...(bv&&bv!=='all'?[bv]:[])])].sort();bf.replaceChildren(new Option('All observed biomes','all'),...bs.map(b=>new Option(pretty(b),b)));bf.value=bs.includes(bv)?bv:'all';renderList();draw();drawAnalysis();renderMarkers();renderWide();syncRestore();}
for(const id of ['mode','family','minY','maxY','exposure','sort','hideMined','showBiome','showOre','showVein','showStarts','showSlime','structureFamily','biomeFamily','showMarkers','showOrder'])$(id).addEventListener('change',()=>{state.limit=120;state.selected=null;pendingPreferences=null;clearShareOutput();renderList();draw();drawAnalysis();});
$('queryMineral')?.addEventListener('change',()=>{$('family').value=$('queryMineral').value;$('family').dispatchEvent(new Event('change'));});
$('next').onclick=()=>{const rr=rows(),i=rr.findIndex(v=>v.point&&!state.marked.has(pointKey(v.point)));if(i<0)return;state.limit=Math.max(state.limit,i+1);choose(rr[i]);[...$('list').children].find(e=>e.dataset.resultKey===rr[i].key)?.scrollIntoView({block:'nearest'});};
$('more').onclick=()=>{state.limit+=120;renderList();};
function download(blob,name){const u=URL.createObjectURL(blob),a=document.createElement('a');a.href=u;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(u),1000);}
$('export').onclick=()=>{if(!state.complete)return;const p=state.profile,lines=['seed,version,dimension,type,name,x,y,z,horizontal_distance,marked,distance_3d,observed_blocks,raw_blocks'];for(const v of rows())lines.push([p.seed,p.version,p.dimension,v.kind,v.title,v.x,v.y,v.z,Number(v.horizontalDistance.toFixed(3)),v.marked??false,v.distance3d===null?null:Number(v.distance3d.toFixed(3)),v.observedBlocks??null,v.rawBlocks??null].map(csvCell).join(','));download(new Blob([lines.join('\r\n')+'\r\n'],{type:'text/csv'}),'ore-world-results.csv');};
$('exportJson').onclick=()=>{if(!state.complete)return;const p=state.profile;download(new Blob([JSON.stringify({schema:1,seed:p.seed,version:p.version,dimension:p.dimension,range:p.range,biomeY:p.surface?null:p.y,biomeSampling:p.surface?'base-terrain-surface':'fixed-Y',origin:{x:p.x,y:p.playerY,z:p.z},dataHash:p.pin.inventoryHash,mode:$('mode').value,filters:filters(),semantics:'Predicted scan only; observed clusters; structure anchors are start-chunk centers',rows:rows()},null,2)],{type:'application/json'}),'ore-world-results.json');};
$('exportPng').onclick=()=>{
 if(!state.complete||!cv.clientWidth)return;
 const p=state.profile,c=document.createElement('canvas'),ratio=cv.width/cv.clientWidth;
 c.width=cv.width;const g=c.getContext('2d'),font=Math.max(11,12*ratio),pad=10*ratio,line=font*1.55,swatch=font*.8;
 g.font=font+'px system-ui';const labels=[];
 if($('showBiome').checked){const counts=new Map();for(const v of state.biomes)counts.set(v[3],(counts.get(v[3])??0)+1);for(const [id,n] of counts)labels.push([biomeColor(id),pretty(id)+' ('+n+' samples)']);}
 if($('showOre').checked&&!mapOnly){const counts=new Map(),f=filters();for(const pt of state.ore)if(accept(pt,f)){const k=family(pt[3]);counts.set(k,(counts.get(k)??0)+1);}for(const [id,n] of counts)labels.push([oreColors[id],pretty(id)+' ('+n+' blocks)']);}
 if($('showStarts').checked)labels.push(['#fff4d7','Structure start']);
 if($('showSlime').checked&&!$('showSlime').disabled)labels.push(['#73eb65','Slime chunk']);
 if($('showVein').checked&&!$('showVein').disabled)labels.push(['#ffd37f','Vein']);
 if($('showMarkers').checked)labels.push(['#f3a8ff','World marker']);
 const info=['Predicted map · Java '+p.version+' / '+p.dimension,'Seed '+p.seed+(p.surface?' · base terrain surface':' · biome Y '+p.y),'Chunk bounds '+p.range,($('mapCenter')?.textContent??'')+' · North ↑','Structure markers are start-chunk centers.'];
 const wrapped=[];for(const s of info){let part='';for(const word of s.split(' ')){const next=part?part+' '+word:word;if(part&&g.measureText(next).width>c.width-2*pad){wrapped.push(part);part=word;}else part=next;}if(part)wrapped.push(part);}
 const placements=[];let lx=pad,ly=0;for(const [color,label] of labels){const width=Math.min(c.width-2*pad,swatch+6*ratio+g.measureText(label).width+14*ratio);if(lx>pad&&lx+width>c.width-pad){lx=pad;ly+=line;}placements.push({x:lx,y:ly,color,label});lx+=width;}
 const legendTop=cv.height+pad+(wrapped.length+2)*line;
 c.height=Math.ceil(legendTop+(placements.length?ly+line:0)+pad);
 g.fillStyle='#122725';g.fillRect(0,0,c.width,c.height);g.drawImage(cv,0,0);g.fillStyle='#fff';g.font=font+'px system-ui';
 wrapped.forEach((s,i)=>g.fillText(s,pad,cv.height+pad+(i+1)*line,c.width-2*pad));
 if(transform){const bar=scaleBar(transform.k),y=cv.height+pad+(wrapped.length+1)*line;g.fillText(bar.blocks+' blocks',pad+bar.pixels*ratio+8*ratio,y,c.width-pad-bar.pixels*ratio-10*ratio);g.strokeStyle='#fff';g.lineWidth=2*ratio;g.beginPath();g.moveTo(pad,y);g.lineTo(pad+bar.pixels*ratio,y);g.stroke();}
 for(const item of placements){const y=legendTop+item.y;g.fillStyle=item.color;g.fillRect(item.x,y-swatch,swatch,swatch);g.fillStyle='#fff';g.fillText(item.label,item.x+swatch+5*ratio,y,c.width-item.x-swatch-5*ratio-pad);}
 c.toBlob(b=>{if(b)download(b,'ore-world-map.png');},'image/png');
};
for(const b of document.querySelectorAll('[data-pan]'))b.onclick=()=>{if(state.busy)return;const [dx,dz]=b.dataset.pan.split(',').map(Number);$('x').value=Number($('x').value)+16*dx;$('z').value=Number($('z').value)+16*dz;clearShareOutput();scan();};
function actualLiveView(){
 const p=state.profile?.view;if(!p||!transform)return null;
 return {...displayedCenter(p,transform.k,state.dx,state.dz),k:transform.k};
}
function requestLive(x,z,k){
 if(!liveAllowed||!$('liveMap').checked||state.busy||!state.complete||!state.profile?.view)return;
 clearLiveTimer();
 const view=viewportPlan(x,z,cv.clientWidth,cv.clientHeight,k),p=state.profile.view;
 if(view.x===p.x&&view.z===p.z&&Math.abs(view.k-p.k)<1e-7&&!state.dx&&!state.dz)return;
 liveScale=view.k;$('x').value=view.x;$('z').value=view.z;clearShareOutput();scan();
}
function liveShift(){const v=actualLiveView();if(v&&state.complete&&!state.busy)requestLive(v.x,v.z,v.k);}
function liveZoom(f){clearLiveTimer();const v=actualLiveView();if(v&&state.complete&&!state.busy)requestLive(v.x,v.z,v.k*f);}
$('zoomIn').onclick=()=>{clearLiveTimer();clearShareOutput();if(state.profile?.view)return liveZoom(1.25);state.scale=Math.min(6,state.scale*1.25);draw();};
$('zoomOut').onclick=()=>{clearLiveTimer();clearShareOutput();if(state.profile?.view)return liveZoom(.8);state.scale=Math.max(.5,state.scale/1.25);draw();};
$('resetView').onclick=()=>{clearLiveTimer();clearShareOutput();if(state.profile?.view)return requestLive(state.profile.x,state.profile.z,5);state.scale=1;state.dx=0;state.dz=0;draw();};
$('liveMap').onchange=()=>{clearShareOutput();pendingPreferences=null;liveScale=0;clearLiveTimer();if(state.complete&&!state.busy)scan();else invalidate();};
cv.addEventListener('wheel',e=>{
 if(!state.profile?.view||state.busy||!state.complete)return;
 e.preventDefault();const rect=cv.getBoundingClientRect(),v=pendingWheel??actualLiveView();if(!v)return;
 pendingWheel=zoomAt(v,rect.width,rect.height,e.clientX-rect.left,e.clientY-rect.top,e.deltaY<0?1.25:.8);
 clearTimeout(liveTimer);liveTimer=setTimeout(()=>{const next=pendingWheel;clearLiveTimer();if(next)requestLive(next.x,next.z,next.k);},120);
},{passive:false});
let oreIndexSource=null,oreIndex=new Map();function columnOres(x,z){if(!state.complete)return [];if(oreIndexSource!==state.ore){oreIndexSource=state.ore;oreIndex=new Map();for(const v of state.ore){const k=v[0]+','+v[2];if(!oreIndex.has(k))oreIndex.set(k,[]);oreIndex.get(k).push(v);}}return oreIndex.get(x+','+z)??[];}
function inspectMap(e){
 if(!transform||!state.profile)return null;
 const r=cv.getBoundingClientRect(),t=transform,x=Math.floor((e.clientX-r.left-t.ox)/t.k+t.x0*16),z=Math.floor((e.clientY-r.top-t.oz)/t.k+t.z0*16);
 $('hover').textContent='X '+x+' / Z '+z;
 const a=biomeSampleCenter(x,z),sample=state.biomes.find(v=>v[0]===a.x&&v[2]===a.z);
 if($('mapInspect'))$('mapInspect').textContent=sample?'Sampled biome: '+pretty(sample[3])+' · Y '+sample[1]+' · sample X '+a.x+' / Z '+a.z:'No biome sample calculated at this position.';if($('oreInspect')&&!mapOnly){if(diamondPreview&&!state.complete&&state.busy){$('oreInspect').textContent='Ore column details will be available after the scan finishes.';return {x,z};}const f=filters(),hits=$('showOre').checked?columnOres(x,z).filter(v=>accept(v,f)):[];$('oreInspect').textContent=hits.length?'Ore column X '+x+' / Z '+z+' · '+hits.length+' visible blocks · '+hits.slice(0,6).map(v=>pretty(v[3])+' Y '+v[1]).join(' · ')+(hits.length>6?' · more in results':''):'No visible predicted ore at this column.';}
 return {x,z};
}
function modeLayerVisible(){const mode=$('mode').value;return mode==='biome'?$('showBiome').checked:mode==='structure'?$('showStarts').checked:mode==='slime'?$('showSlime').checked:mode==='vein'?$('showVein').checked&&!$('showVein').disabled:$('showOre').checked;}
let drag=null,pinch=null;const touches=new Map();
function finishPinch(){
 if(!pinch)return;const q=pinch;pinch=null;touches.clear();drag=null;
 if(state.busy||!q.next)return;
 if(state.profile?.view){requestLive(q.next.x,q.next.z,q.next.k);return;}
 const ratio=Math.max(.5,Math.min(6,q.startScale*q.factor))/q.startScale;
 state.scale=q.startScale*ratio;state.dx=q.mid.x-cv.clientWidth/2-(q.mid.x-cv.clientWidth/2-q.dx)*ratio;state.dz=q.mid.y-cv.clientHeight/2-(q.mid.y-cv.clientHeight/2-q.dz)*ratio;draw();
}
function touchPoint(e){const r=cv.getBoundingClientRect();return {x:e.clientX-r.left,y:e.clientY-r.top};}
function startTouch(e){
 if(e.pointerType!=='touch'||!document.body.classList.contains('map-focused'))return false;
 touches.set(e.pointerId,touchPoint(e));try{cv.setPointerCapture(e.pointerId);}catch{}
 if(touches.size===2){if(drag){state.dx=drag.dx;state.dz=drag.dz;draw();}drag=null;const [a,b]=touches.values(),mid={x:(a.x+b.x)/2,y:(a.y+b.y)/2};pinch={mid,distance:Math.max(1,Math.hypot(a.x-b.x,a.y-b.y)),startScale:state.scale,dx:state.dx,dz:state.dz,view:actualLiveView(),factor:1,next:null};return true;}
 return touches.size>1;
}
function moveTouch(e){if(!touches.has(e.pointerId))return false;touches.set(e.pointerId,touchPoint(e));if(!pinch)return false;const [a,b]=touches.values();if(!b)return true;pinch.factor=Math.hypot(a.x-b.x,a.y-b.y)/pinch.distance;if(pinch.view)pinch.next=zoomAt(pinch.view,cv.clientWidth,cv.clientHeight,pinch.mid.x,pinch.mid.y,pinch.factor);else pinch.next={};if($('mapInspect'))$('mapInspect').textContent='Pinch zoom · '+Math.round(pinch.factor*100)+'%';return true;}
cv.onpointerdown=e=>{if(state.busy||!state.profile||e.button!==0)return;clearLiveTimer();if(startTouch(e)||!e.isPrimary)return;try{cv.setPointerCapture(e.pointerId);}catch{}drag={id:e.pointerId,x:e.clientX,y:e.clientY,dx:state.dx,dz:state.dz};};
cv.onpointermove=e=>{if(moveTouch(e))return;if(drag&&drag.id===e.pointerId&&!state.busy){state.dx=drag.dx+e.clientX-drag.x;state.dz=drag.dz+e.clientY-drag.y;draw();}inspectMap(e);};
cv.onpointerup=e=>{if(touches.has(e.pointerId)){if(pinch){finishPinch();return;}touches.delete(e.pointerId);}if(!drag||drag.id!==e.pointerId)return;const before=drag;drag=null;if(state.busy)return;inspectMap(e);if(Math.hypot(e.clientX-before.x,e.clientY-before.y)<5&&transform){if(!modeLayerVisible())return;const rect=cv.getBoundingClientRect(),t=transform,x=e.clientX-rect.left,z=e.clientY-rect.top;let best=null,dist=12;for(const v of rows()){const d=Math.hypot(t.X(v.x)-x,t.Z(v.z)-z);if(d<dist){dist=d;best=v;}}if(best)choose(best);}else if(state.profile?.view){liveShift();}};
cv.onpointercancel=e=>{touches.delete(e.pointerId);if(pinch){pinch=null;touches.clear();drag=null;draw();return;}if(drag?.id===e.pointerId){state.dx=drag.dx;state.dz=drag.dz;drag=null;draw();}};
cv.onkeydown=e=>{if(state.busy||!state.profile)return;const offsets={ArrowLeft:[20,0],ArrowRight:[-20,0],ArrowUp:[0,20],ArrowDown:[0,-20]};if(offsets[e.key]){e.preventDefault();clearLiveTimer();state.dx+=offsets[e.key][0];state.dz+=offsets[e.key][1];draw();if(state.profile?.view)liveTimer=setTimeout(liveShift,120);}};
// Counts describe the full predicted scan and selected family, not an official spawn distribution.
function heightCounts(){
 if(!state.complete||!state.profile||state.profile.dimension==='end'||mapOnly)return [];
 const f=$('family').value,min=state.profile.dimension==='nether'?0:-64,max=state.profile.dimension==='nether'?128:320;
 const bins=Array.from({length:(max-min)/8},(_,i)=>({y:min+i*8,count:0}));
 for(const p of state.ore)if(f==='all'||family(p[3])===f)bins[Math.floor((p[1]-min)/8)].count++;
 return bins;
}
function canvasContext(id){
 const c=$(id),w=c.clientWidth,h=c.clientHeight,dpr=Math.min(2,devicePixelRatio||1);
 if(!w||!h)return null;
 if(c.width!==Math.round(w*dpr)||c.height!==Math.round(h*dpr)){c.width=Math.round(w*dpr);c.height=Math.round(h*dpr);}
 const g=c.getContext('2d');g.setTransform(dpr,0,0,dpr,0,0);g.fillStyle=document.body.classList.contains('product-site')?'#f6ecd6':'#122725';g.fillRect(0,0,w,h);return {c,g,w,h};
}
let sectionTransform=null,sectionTarget=null;
function sectionColor(id){
 const b=id.split('[')[0].slice(10);
 if(['air','cave_air','void_air'].includes(b))return '#142725';
 if(b==='water')return '#426cba';if(b==='lava')return '#e77b32';
 try{return oreColors[family(id.split('[')[0])]??'#e5c573';}catch{}
 if(b.includes('deepslate'))return '#54565d';
 if(b.includes('netherrack'))return '#874a43';
 if(b.includes('grass')||b.includes('leaves'))return '#64905b';
 if(b.includes('sand'))return '#cfbf8a';if(b==='bedrock')return '#292b31';
 let h=2166136261;for(const c of b)h=Math.imul(h^c.charCodeAt(0),16777619);
 return 'hsl('+((h>>>0)%360)+' 9% 48%)';
}
function drawAnalysis(){
 const paperAtlas=document.body.classList.contains('product-site');
 const bins=heightCounts(),best=$('family').value==='all'?null:bestObservedBand(bins);$('applyBest').disabled=!best;$('localBest').textContent=(state.profile?.dimension??$('dimension').value)==='end'?'Ore analysis is not available in the End.':best?'Densest observed band: Y '+best.minY+' to '+best.maxY+' · '+best.count+' predicted blocks'+(best.tiedBands>1?' · '+best.tiedBands+' tied bands (lower Y shown)':'')+'. Counts only; not mining safety.':'Select one mineral with predicted blocks after a scan.';
 const tbody=$('densityTable').querySelector('tbody');tbody.replaceChildren();
 for(const bin of bins){const tr=document.createElement('tr');for(const v of [bin.y+' to '+(bin.y+7),String(bin.count)]){const td=document.createElement('td');td.textContent=v;tr.append(td);}tbody.append(tr);}
 const d=canvasContext('density');if(d){const {g,w,h}=d;g.font='11px system-ui';g.fillStyle=paperAtlas?'#624e34':'#bad4cc';
 if(!bins.length)g.fillText('Complete a scan to show predicted counts',14,22);
 else{const m=Math.max(1,...bins.map(b=>b.count)),left=36,bottom=h-28,step=(w-left-12)/bins.length;
 g.fillText(String(m),5,20);g.fillText('0',16,bottom);g.fillStyle=paperAtlas?'#36734a':'#7bd1bb';
 bins.forEach((b,i)=>{const bh=(bottom-18)*b.count/m;g.fillRect(left+i*step,bottom-bh,Math.max(1,step-1),bh);});
 if(state.selected?.point){const index=bins.findIndex(b=>state.selected.y>=b.y&&state.selected.y<b.y+8);if(index>=0){g.strokeStyle=paperAtlas?'#a85416':'#fff';g.lineWidth=2;g.strokeRect(left+index*step,18,Math.max(2,step-1),bottom-18);}}
 g.fillStyle=paperAtlas?'#624e34':'#bad4cc';for(let i=0;i<bins.length;i+=Math.max(1,Math.ceil(bins.length/7)))g.fillText(String(bins[i].y),left+i*step,bottom+15);
 }}
 sectionTransform=null;
 const v=canvasContext('section');if(v){const {g,w,h}=v;g.font='11px system-ui';g.fillStyle=paperAtlas?'#624e34':'#bad4cc';
 if((state.profile?.dimension??$('dimension').value)==='end')g.fillText('End map and structure queries do not extract ore terrain',14,22);
 else if(!state.complete||!state.sections.length)g.fillText('Complete a scan to extract final block states',14,22);
 else{
 const cols=state.sections.flatMap(s=>s.columns),min=state.sections[0].minY,max=state.sections[0].maxY,z=state.sections[0].z;
 const left=35,top=12,bottom=h-25,sx=(w-left-12)/cols.length,sy=(bottom-top)/(max-min);
 for(let i=0;i<cols.length;i++)for(const [y,n,id] of cols[i].runs){g.fillStyle=sectionColor(id);g.fillRect(left+i*sx,bottom-(y+n-min)*sy,Math.ceil(sx),Math.ceil(n*sy));}
 g.fillStyle=paperAtlas?'#624e34':'#bad4cc';g.fillText(String(max-1),2,top+8);g.fillText(String(min),2,bottom);g.fillText('X '+cols[0].x,left,bottom+16);g.textAlign='right';g.fillText('X '+cols.at(-1).x,w-12,bottom+16);g.textAlign='left';
 sectionTransform={cols,min,max,z,left,bottom,sx,sy};
 if(state.selected?.point&&state.selected.z===z){const i=cols.findIndex(c=>c.x===state.selected.x);if(i>=0){g.strokeStyle='#ffffff';g.lineWidth=2;g.strokeRect(left+i*sx-2,bottom-(state.selected.y+1-min)*sy-2,Math.max(5,sx+4),Math.max(5,sy+4));}}
 if($('sectionSelection'))$('sectionSelection').textContent=state.selected?.point?(state.selected.z===z?'Selected ore highlighted at X '+state.selected.x+' / Y '+state.selected.y:'Selected ore is at Z '+state.selected.z+'. Use Section through this ore to calculate that slice.'):'Select an ore in the results to highlight it when it lies on this section.';
 $('sectionMeta').textContent='Final predicted states at Z '+z+' · '+cols.length+' columns · Y '+min+' to '+(max-1)+'. Independent axis scales; not live terrain.';
 }}
 $('sectionExport').disabled=!state.complete||!state.sections.length;$('exposureExport').disabled=!state.complete||state.profile?.dimension==='end'||mapOnly;
 if(!state.complete&&$('sectionSelection'))$('sectionSelection').textContent='';
 if(!state.complete)$('sectionMeta').textContent='Final predicted block states along center Z. Independent axis scales.';
 $('saveWorld').disabled=!state.complete;
}
function sectionPoint(e){const t=sectionTransform;if(!t)return;const r=$('section').getBoundingClientRect(),i=Math.floor((e.clientX-r.left-t.left)/t.sx),y=t.min+Math.floor((t.bottom-e.clientY+r.top)/t.sy);
 if(i<0||i>=t.cols.length||y<t.min||y>=t.max)return;
 const c=t.cols[i],run=c.runs.find(([a,n])=>y>=a&&y<a+n);
 if(run){$('sectionHover').textContent='X '+c.x+' · Y '+y+' · Z '+t.z+' · '+run[2];return {x:c.x,y,z:t.z};}
}
$('section').onpointermove=sectionPoint;$('section').onclick=e=>{if(state.busy)return;const p=sectionPoint(e);if(!p)return;const oldMode=$('mode').value;$('mode').value='ore';const hit=rows().find(v=>v.x===p.x&&v.y===p.y&&v.z===p.z);if(hit){pendingPreferences=null;clearShareOutput();state.limit=Math.max(state.limit,rows().findIndex(v=>v.key===hit.key)+1);choose(hit);}else{$('mode').value=oldMode;$('sectionHover').textContent+=' · Not an ore result under current filters.';}};
$('density').onclick=e=>{if(state.busy)return;const bins=heightCounts(),r=$('density').getBoundingClientRect(),step=(r.width-48)/bins.length,i=Math.floor((e.clientX-r.left-36)/step);if(!bins[i])return;pendingPreferences=null;clearShareOutput();state.limit=120;$('minY').value=String(bins[i].y);$('maxY').value=String(bins[i].y+7);if(!oreModes.includes($('mode').value))$('mode').value='ore';document.querySelector('.ore-result-filters')?.setAttribute('open','');state.selected=null;renderList();draw();drawAnalysis();};
$('exposureExport').onclick=()=>{if(!state.complete||state.profile?.dimension==='end')return;const p=state.profile;download(new Blob([JSON.stringify({seed:p.seed,version:p.version,dimension:p.dimension,range:p.range,semantics:'Final predicted air adjacency; outside-scan neighbors unknown; fluids not air',points:state.ore.map(v=>[...v,state.exposure.get(pointKey(v))??'unknown'])},null,2)],{type:'application/json'}),'ore-world-exposure.json');};
$('sectionExport').onclick=()=>{if(!state.complete)return;const p=state.profile;download(new Blob([JSON.stringify({schema:1,seed:p.seed,version:p.version,dimension:p.dimension,range:p.range,z:p.z,dataHash:p.pin.inventoryHash,sections:state.sections,semantics:'final predicted block states, not actual saved world'},null,2)],{type:'application/json'}),'ore-world-section.json');};
function projectError(){ $('projectStatus').textContent='Local world storage unavailable. Your scan still works.';}
function restoreProject(p){if(state.busy){$('projectStatus').textContent='Finish or cancel the scan first.';return;}if(!allowedDimensions.includes(p.dimension)){$('projectStatus').textContent='Saved dimension is not supported on this tool. Open Seed Map for all dimensions.';return;}
 for(const [id,v] of Object.entries({seed:p.seed,version:p.version,dimension:p.dimension,x:p.x,z:p.z,slice:p.y,playerY:p.playerY,radius:Math.min(p.radius,mapOnly?4:3)}))$(id).value=String(v);
 $('minY').value=p.dimension==='overworld'?'-64':'0';$('maxY').value=p.dimension==='overworld'?'319':p.dimension==='end'?'255':'127';
 clearShareOutput();updateWideTargets();invalidate();renderGuide();$('version').dispatchEvent(new Event('change'));restorePreferences(p.prefs);$('projectStatus').textContent='Settings restored. Scan when ready.';
}
function renderProjects(kind,items){
 const el=$(kind);el.replaceChildren();if(!items.length){el.textContent='None yet.';return;}
 for(const p of items){const row=document.createElement('div');row.className='project-row';const name=document.createElement('span');name.textContent=(p.label?p.label+' · ':'')+p.version+' / '+p.dimension+' · X '+p.x+' Z '+p.z+' · seed '+p.seed;row.append(name,action('Restore',()=>{restoreProject(p);if(!state.busy&&allowedDimensions.includes(p.dimension))$('query').scrollIntoView({block:'start',behavior:'instant'});}));if(kind==='favorites')row.append(action('Rename',()=>{const input=document.createElement('input');input.maxLength=80;input.value=p.label||'';input.setAttribute('aria-label','New world name');const save=action('Save name',()=>{const label=input.value.trim();if(!label){input.focus();return;}renameProject(kind,p.key,label).then(a=>{renderProjects(kind,a);$('projectStatus').textContent='World renamed.';}).catch(projectError);});row.append(input,save);input.focus();}));row.append(action('Delete',()=>removeProject(kind,p.key).then(a=>renderProjects(kind,a)).catch(projectError)));el.append(row);}
}
$('saveWorld').onclick=()=>{if(!state.complete)return;saveProject('favorites',{...state.profile,...sharedSettings(),x:Number(sharedSettings().x),z:Number(sharedSettings().z),y:Number($('slice').value),playerY:Number($('playerY').value),radius:Number($('radius').value),prefs:readPreferences()},$('worldLabel').value).then(a=>{renderProjects('favorites',a);$('projectStatus').textContent='World saved locally.';}).catch(projectError);};
for(const [id,kind] of [['clearFavorites','favorites'],['clearHistory','history']])$(id).onclick=()=>{if(!window.confirm('Clear all '+(kind==='favorites'?'saved worlds':'recent queries')+' on this device?'))return;clearProjects(kind).then(a=>{renderProjects(kind,a);$('projectStatus').textContent='Collection cleared.';}).catch(projectError);};
for(const kind of ['favorites','history'])listProjects(kind).then(a=>renderProjects(kind,a)).catch(projectError);
$('applyBest').onclick=()=>{if(!state.complete||$('family').value==='all')return;const best=bestObservedBand(heightCounts());if(!best)return;pendingPreferences=null;clearShareOutput();if(!oreModes.includes($('mode').value))$('mode').value='ore';$('minY').value=best.minY;$('maxY').value=best.maxY;state.limit=120;state.selected=null;renderList();draw();drawAnalysis();};
function renderGuide(){const version=$('version').value,family=$('guideFamily').value,body=$('guideRows');body.replaceChildren();const rules=placementRules(version,family);$('guideVersion').textContent='Java '+version+' · '+rules.length+' audited placement records · origin anchors, not final ore bounds';for(const row of rules)for(const h of row.heights){const tr=document.createElement('tr');for(const v of [row.id,h.type.replace(/^minecraft:/,''),describeAnchor(h.min),describeAnchor(h.max)]){const td=document.createElement('td');td.textContent=v;tr.append(td);}body.append(tr);}}
$('guideFamily').addEventListener('change',renderGuide);$('version').addEventListener('change',renderGuide);$('saveWorld').addEventListener('click',renderGuide);renderGuide();

// Explicit user-authored markers are separate from predicted ore and structure data.
function fillMarker(m,key){state.editMarker=key;$('markerX').value=m.x??'';$('markerY').value=m.y??'';$('markerZ').value=m.z??'';$('markerLabel').value=m.label??'';$('markerNote').value=m.note??'';$('markerVisited').checked=m.visited??false;$('saveMarker').textContent=key?'Update marker':'Add marker';}
function markerMessage(s){$('markerStatus').textContent=s;}
function commitMarkers(rows){if(!state.complete||state.markerError)throw Error('Local marker storage unavailable or scan incomplete');writeMarkers(localStorage,state.profile,rows);state.markers=rows;renderMarkers();draw();}
function renderMarkers(){
 const enabled=state.complete&&!state.markerError;
 const panel=$('markers'),columns=panel?.querySelector('.marker-columns'),idle=$('markerIdle');
 if(columns)columns.hidden=!enabled;
 if(idle)idle.hidden=state.complete||state.markerError;
 if(panel)panel.dataset.markerState=state.markerError?'unavailable':enabled?'ready':'idle';
 for(const e of $('markerForm').elements)e.disabled=!enabled;$('exportMarkers').disabled=!enabled||!state.markers.length;
 const list=$('markerList'),route=$('orderList');list.replaceChildren();route.replaceChildren();
 if(!enabled){fillMarker({},null);markerMessage(state.markerError?'Local marker data unreadable; not overwritten.':idle?'':'Complete a scan to manage markers.');$('orderMeta').textContent='No completed scan.';return;}
 if(!state.markers.length)list.textContent='No markers yet.';
 for(const m of state.markers){const row=document.createElement('div');row.className='project-row';const t=document.createElement('span');t.textContent=m.label+' · X '+m.x+(m.y===null?'':' Y '+m.y)+' Z '+m.z+(m.visited?' · visited':'')+(m.note?' · '+m.note:'');row.append(t,action('Scan here',()=>{if(state.busy)return;$('x').value=String(m.x);$('z').value=String(m.z);clearShareOutput();scan();cv.scrollIntoView({block:'center',behavior:'instant'});}),action('Edit',()=>{fillMarker(m,m.key);$('markerLabel').focus();}),action(m.visited?'Unvisit':'Visit',()=>{try{commitMarkers(putMarker(state.markers,{...m,visited:!m.visited},m.key));fillMarker({},null);markerMessage('Visit status saved.');}catch(e){markerMessage(e.message);}}),action('Delete',()=>{try{commitMarkers(state.markers.filter(v=>v.key!==m.key));fillMarker({},null);markerMessage('Marker deleted.');}catch(e){markerMessage(e.message);}}));list.append(row);}
 const plan=explorationOrder(state.markers,state.profile);$('orderMeta').textContent=plan.steps.length+' unvisited markers · '+plan.total.toFixed(1)+' blocks horizontal geometric distance (not a safe path)';
 for(const m of plan.steps){const li=document.createElement('li');li.textContent=m.label+' · '+m.distance.toFixed(1)+' blocks';route.append(li);}
}
$('markerForm').onsubmit=e=>{e.preventDefault();if(!state.complete)return;try{const x=$('markerX').value,z=$('markerZ').value,y=$('markerY').value;if(!x||!z)throw Error('X and Z required');const m={x:Number(x),z:Number(z),y:y===''?null:Number(y),label:$('markerLabel').value,note:$('markerNote').value,visited:$('markerVisited').checked};commitMarkers(putMarker(state.markers,m,state.editMarker));fillMarker({},null);markerMessage('Marker saved locally.');}catch(e){markerMessage(e.message);}};
$('newMarker').onclick=()=>{fillMarker({x:state.profile.x,z:state.profile.z},null);$('markerLabel').focus();};
$('exportMarkers').onclick=()=>{if(!state.complete||state.markerError)return;const p=state.profile;download(new Blob([JSON.stringify({schema:1,seed:p.seed,version:p.version,dimension:p.dimension,dataHash:p.pin.inventoryHash,markers:state.markers,exploration:explorationOrder(state.markers,p),semantics:'User-authored markers, geometric order only; not a safe path'},null,2)],{type:'application/json'}),'ore-world-markers.json');};

for(const opt of $('dimension').options)if(!allowedDimensions.includes(opt.value)){opt.disabled=true;opt.hidden=true;}
if(route.dimension){$('dimension').value=route.dimension;for(const opt of $('dimension').options)opt.disabled=opt.value!==route.dimension;$('slice').value=route.dimension==='nether'?'32':'64';$('minY').value=route.dimension==='overworld'?'-64':'0';$('maxY').value=route.dimension==='overworld'?'319':route.dimension==='end'?'255':'127';}
if(mapOnly){$('mode').value=route.kind==='structure'?'structure':'biome';$('showOre').checked=false;$('showVein').checked=false;}
if(route.family)$('guideFamily').value=route.family;
if(route.kind==='biome')$('showStarts').checked=false;
if(mapOnly)$('radius').append(new Option('9 × 9 chunks','4'));
if(route.kind==='biome')$('wideRadius').prepend(new Option('128 (8-block samples)','128'));
$('liveMapLabel').hidden=!liveAllowed;
updateWideTargets();
if(route.kind==='biome')import('./biome-registry.mjs').then(m=>{biomeRegistry=m.biomeRegistry;updateBiomeOptions();}).catch(()=>{});
renderGuide();
new ResizeObserver(draw).observe(cv);const analysisObserver=new ResizeObserver(drawAnalysis);analysisObserver.observe($('density'));analysisObserver.observe($('section'));busy(false);render();

const clearSharedLink=bindShare({kind:'world',route:{dimension:route.dimension,mapOnly,allowedDimensions},read:sharedSettings,restore:p=>{for(const [id,value] of Object.entries({seed:p.seed,version:p.version,dimension:p.dimension,x:p.x,z:p.z,playerY:p.playerY,radius:p.radius}))$(id).value=String(value);$('dimension').dispatchEvent(new Event('change'));$('slice').value=String(p.y);$('version').dispatchEvent(new Event('change'));invalidate();restorePreferences(p.prefs);renderGuide();},button:$('createShare'),output:$('shareUrl'),copy:$('copyShare'),status:$('shareStatus'),isBusy:()=>state.busy});
for(const id of ['seed','version','dimension','x','z','slice','playerY','radius'])$(id).addEventListener('input',clearSharedLink);
for(const a of document.querySelectorAll('.workspace-jump a'))a.addEventListener('click',e=>{if(location.hash.startsWith('#owe=')){const target=document.getElementById(a.hash.slice(1));if(target){e.preventDefault();target.scrollIntoView({block:'start',behavior:'instant'});}}});

// Explicit map focus, independent of the world query and engine state.
function setMapFocus(on){const button=$('mapFocus');if(!button)return;document.body.classList.toggle('map-focused',on);if(!on){pinch=null;touches.clear();drag=null;}button.setAttribute('aria-pressed',String(on));button.textContent=on?'Exit expanded map':'Expand map';button.setAttribute('aria-label',on?'Exit expanded map workspace':'Expand map workspace');}
const mapFocusButton=$('mapFocus');
function showMapFocusControl(){
 mapFocusButton.focus({preventScroll:true});
 mapFocusButton.scrollIntoView({block:'center',behavior:'instant'});
}
mapFocusButton?.addEventListener('click',()=>{
 if(state.busy)return;
 const on=!document.body.classList.contains('map-focused');
 setMapFocus(on);
 showMapFocusControl();
});
mapFocusButton?.closest('.map-panel')?.addEventListener('keydown',e=>{
 if(e.key!=='Escape'||e.defaultPrevented||state.busy||!document.body.classList.contains('map-focused'))return;
 e.preventDefault();
 setMapFocus(false);
 showMapFocusControl();
});
