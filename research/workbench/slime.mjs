import {slimeGrid,slimeChunk} from '/engine-experiments/slime-chunk.mjs';
import {bindShare} from './share-link.mjs';
const $=id=>document.getElementById(id);let result=null,selected=null,geometry=null,returnResult=null;
const center=(x,z)=>[x*16+8,z*16+8];
function draw(){const paperAtlas=document.body.classList.contains('product-site');const c=$('slimeCanvas'),w=c.clientWidth,h=c.clientHeight,d=Math.min(2,devicePixelRatio||1);if(!w||!h)return;c.width=Math.round(w*d);c.height=Math.round(h*d);const g=c.getContext('2d');g.scale(d,d);g.fillStyle=paperAtlas?'#f6ecd6':'#122725';g.fillRect(0,0,w,h);geometry=null;if(!result){g.fillStyle=paperAtlas?'#624e34':'#b5d0c5';g.font='14px system-ui';g.textAlign='center';g.fillText('Run a search to show chunk eligibility',w/2,h/2);return;}
 const {grid,cx,cz,r}=result,n=2*r+1,k=Math.min(w-36,h-36)/n,ox=(w-n*k)/2,oz=(h-n*k)/2;geometry={k,ox,oz,cx,cz,r};for(const [x,z,v] of grid){g.fillStyle=paperAtlas?(v?'#285c3b':'#e9d9b9'):(v?'#65c986':'#344d48');g.fillRect(ox+(x-cx+r)*k,oz+(z-cz+r)*k,Math.max(1,k-1),Math.max(1,k-1));}
 g.strokeStyle=paperAtlas?'#a85416':'#fff';g.lineWidth=2;if(paperAtlas)g.setLineDash([Math.max(2,k/4),Math.max(2,k/6)]);g.strokeRect(ox+r*k,oz+r*k,k,k);g.setLineDash([]);if(selected){const sx=ox+(selected[0]-cx+r)*k,sz=oz+(selected[1]-cz+r)*k;if(paperAtlas){g.strokeStyle='#fff9eb';g.lineWidth=4;g.strokeRect(sx+1,sz+1,k-2,k-2);}g.strokeStyle=paperAtlas?'#173b28':'#ffd27a';g.lineWidth=2;g.strokeRect(sx+1,sz+1,k-2,k-2);}
 g.font='10px system-ui';g.fillStyle=paperAtlas?'#624e34':'#b5d0c5';g.textAlign='left';g.fillText('X '+(cx-r)*16,ox,oz-5);g.textAlign='right';g.fillText(String((cx+r+1)*16-1),ox+n*k,oz-5);g.textAlign='left';g.fillText('Z '+(cz-r)*16,ox,oz+n*k+13);g.textAlign='right';g.fillText(String((cz+r+1)*16-1),ox+n*k,oz+n*k+13);
}
function sync(){const active=!!result&&!!selected;$('slimeCopy').disabled=!active;$('slimeCenter').disabled=!active;for(const b of document.querySelectorAll('[data-slime-pan]'))b.disabled=!result;for(const b of $('slimeList').querySelectorAll('button'))b.setAttribute('aria-pressed',String(!!selected&&b.dataset.chunk===selected.slice(0,2).join(',')));if(active){const [x,z,v]=selected,[a,b]=center(x,z);$('slimeSelection').textContent=(v?'Eligible slime chunk':'Not a slime chunk')+' · Chunk '+x+', '+z+' · center X '+a+' / Z '+b+' · '+Math.hypot(a-result.x,b-result.z).toFixed(1)+' blocks from origin';}else $('slimeSelection').textContent='Run a search, then select a chunk.';draw();}
function choose(x,z){if(!result)return;const hit=result.grid.find(v=>v[0]===x&&v[1]===z);if(hit){selected=hit;sync();}}
function reset(message){clearSeedHint();result=null;selected=null;returnResult=null;$('slimeViewMap').hidden=true;$('slimeBackResults').hidden=true;$('slimeList').replaceChildren();$('slimeExport').disabled=true;$('slimeStatus').textContent=message;sync();}
const seedHintText='Enter a signed 64-bit integer seed.';
function clearSeedHint(){
 const seed=$('slimeSeed'),note=$('slimeSeedHint');if(!note||note.hidden)return;
 note.hidden=true;seed.removeAttribute('aria-invalid');
 const ids=(seed.getAttribute('aria-describedby')||'').split(/\s+/).filter(id=>id&&id!==note.id);
 if(ids.length)seed.setAttribute('aria-describedby',ids.join(' '));else seed.removeAttribute('aria-describedby');
}
function seedQueryMessage(error){
 if(error.message!=='Invalid Java slime query')return error.message;
 const seed=$('slimeSeed');
 try{slimeChunk(seed.value.trim(),0,0);return error.message;}catch{}
 let note=$('slimeSeedHint');
 if(!note){note=document.createElement('p');note.className='note';note.id='slimeSeedHint';(seed.closest('label')||seed).after(note);}
 note.textContent=seedHintText;note.hidden=false;
 const ids=new Set((seed.getAttribute('aria-describedby')||'').split(/\s+/).filter(Boolean));ids.add(note.id);
 seed.setAttribute('aria-describedby',[...ids].join(' '));seed.setAttribute('aria-invalid','true');
 seed.focus({preventScroll:true});seed.scrollIntoView({block:'center',behavior:'instant'});
 return error.message+'. '+seedHintText;
}
function search(){reset('Searching…');try{const seed=$('slimeSeed').value.trim(),x=Number($('slimeX').value),z=Number($('slimeZ').value),r=Number($('slimeRadius').value);if(![$('slimeX').value,$('slimeZ').value].every(Boolean)||![x,z].every(Number.isSafeInteger)||![2,7,15].includes(r)||Math.abs(x)>29999000||Math.abs(z)>29999000)throw Error('Invalid coordinates');const cx=Math.floor(x/16),cz=Math.floor(z/16),grid=slimeGrid(seed,[cx-r,cz-r,cx+r,cz+r]),positive=grid.filter(v=>v[2]).sort((a,b)=>Math.hypot(a[0]*16+8-x,a[1]*16+8-z)-Math.hypot(b[0]*16+8-x,b[1]*16+8-z));result={seed,x,z,cx,cz,r,grid,positive};$('slimeStatus').textContent=positive.length+' slime chunks / '+grid.length+' checked';for(const [a,b] of positive){const row=document.createElement('button');row.type='button';row.className='result slime-result';row.dataset.chunk=a+','+b;row.textContent='Chunk '+a+', '+b+' · center X '+(a*16+8)+' Z '+(b*16+8)+' · '+Math.hypot(a*16+8-x,b*16+8-z).toFixed(1)+' blocks';row.onclick=()=>choose(a,b);$('slimeList').append(row);}$('slimeExport').disabled=!positive.length;$('slimeViewMap').hidden=!positive.length;choose(...(positive[0]??[cx,cz]));}catch(e){reset(e.message);$('slimeStatus').textContent=seedQueryMessage(e);}}
$('slimeForm').onsubmit=e=>{e.preventDefault();search();};
$('slimeViewMap').onclick=()=>{
 if(!result?.positive.length)return;
 const list=$('slimeList');
 returnResult=list.querySelector('[aria-pressed="true"]')??list.querySelector('button');
 if(!returnResult)return;
 $('slimeBackResults').hidden=false;
 const map=$('slimeCanvas');map.focus({preventScroll:true});map.scrollIntoView({block:'center',behavior:'instant'});
};
$('slimeBackResults').onclick=()=>{
 if(!result||!returnResult?.isConnected)return;
 const row=returnResult;returnResult=null;$('slimeBackResults').hidden=true;
 row.focus({preventScroll:true});row.scrollIntoView({block:'center',behavior:'instant'});
};
$('slimeCanvas').onclick=e=>{if(!geometry||!result)return;const q=geometry,r=$('slimeCanvas').getBoundingClientRect(),x=Math.floor((e.clientX-r.left-q.ox)/q.k),z=Math.floor((e.clientY-r.top-q.oz)/q.k);if(x>=0&&z>=0&&x<=2*q.r&&z<=2*q.r)choose(q.cx-q.r+x,q.cz-q.r+z);};
$('slimeCanvas').onkeydown=e=>{if(!result||!selected)return;const d={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];if(d){e.preventDefault();choose(selected[0]+d[0],selected[1]+d[1]);}};
$('slimeCopy').onclick=async()=>{if(!selected)return;const text=center(...selected).join(' ');try{await navigator.clipboard.writeText(text);$('slimeSelection').textContent+=' · Copied';}catch{$('slimeSelection').textContent+=' · Copy manually: '+text;}};
$('slimeCenter').onclick=()=>{if(!selected)return;const [x,z]=center(...selected);$('slimeX').value=x;$('slimeZ').value=z;clearSharedLink();search();};
for(const b of document.querySelectorAll('[data-slime-pan]'))b.onclick=()=>{if(!result)return;const [dx,dz]=b.dataset.slimePan.split(',').map(Number),n=2*result.r+1;$('slimeX').value=result.x+dx*n*16;$('slimeZ').value=result.z+dz*n*16;clearSharedLink();search();};
$('slimeExport').onclick=()=>{if(!result)return;const csv=['chunk_x,chunk_z,center_x,center_z',...result.positive.map(([x,z])=>[x,z,x*16+8,z*16+8].join(','))].join('\r\n');const u=URL.createObjectURL(new Blob([csv],{type:'text/csv'})),a=document.createElement('a');a.href=u;a.download='slime-chunks.csv';a.click();setTimeout(()=>URL.revokeObjectURL(u),1000);};
for(const id of ['slimeSeed','slimeX','slimeZ','slimeRadius'])$(id).addEventListener('input',()=>reset('Settings changed. Search again.'));
new ResizeObserver(draw).observe($('slimeCanvas'));draw();
const ids={seed:'slimeSeed',x:'slimeX',z:'slimeZ',radius:'slimeRadius'};const clearSharedLink=bindShare({kind:'slime',read:()=>Object.fromEntries(Object.entries(ids).map(([k,id])=>[k,$(id).value.trim()])),restore:p=>{for(const [k,id] of Object.entries(ids))$(id).value=String(p[k]);reset('Shared settings restored. Search when ready.');},button:$('createShare'),output:$('shareUrl'),copy:$('copyShare'),status:$('shareStatus')});for(const id of Object.values(ids))$(id).addEventListener('input',clearSharedLink);
