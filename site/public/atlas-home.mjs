import {slimeGrid,slimeChunk} from '/engine-experiments/slime-chunk.mjs';
const $=id=>document.getElementById(id);
let cells=null;
function draw(){
 const c=$('quickCanvas'),w=c.clientWidth,h=c.clientHeight;if(!w||!h)return;
 const d=Math.min(devicePixelRatio||1,2);c.width=Math.round(w*d);c.height=Math.round(h*d);const g=c.getContext('2d');g.scale(d,d);
 g.fillStyle='#f6ecd6';g.fillRect(0,0,w,h);
 if(!cells){g.fillStyle='#6b573d';g.font='13px system-ui';g.textAlign='center';g.textBaseline='middle';g.fillText('Find slime chunks to draw your survey',w/2,h/2,Math.max(0,w-24));return;}
 const {grid,cx,cz}=cells,k=Math.floor(Math.min((w-80)/15,(h-48)/15)),ox=Math.round((w-15*k+25)/2),oz=Math.round((h-15*k+8)/2);
 if(k<=0)return;
 g.fillStyle='#dfcba3';g.fillRect(ox-2,oz-2,15*k+4,15*k+4);
 for(const [x,z,v] of grid){
   const px=ox+(x-cx+7)*k,py=oz+(z-cz+7)*k;
   g.fillStyle=v?'#285c3b':'#e9d9b9';g.fillRect(px,py,Math.max(1,k-1),Math.max(1,k-1));
   if(v&&k>=8){g.fillStyle='#e8f2bc';g.beginPath();g.arc(px+(k-1)/2,py+(k-1)/2,Math.max(1,k*.12),0,Math.PI*2);g.fill();}
 }
 g.strokeStyle='#a57a42';g.lineWidth=1;g.strokeRect(ox-.5,oz-.5,15*k+1,15*k+1);
 g.font=(w<300?'9':'11')+'px system-ui';g.fillStyle='#59462f';g.textAlign='center';g.textBaseline='bottom';
 for(const off of [-7,0,7])g.fillText(String(cx+off),ox+(off+7.5)*k,oz-5);
 g.textAlign='right';g.textBaseline='middle';for(const off of [-7,0,7])g.fillText(String(cz+off),ox-6,oz+(off+7.5)*k);
 g.fillStyle='#85551c';g.textAlign='center';g.fillText('X',ox+15*k/2,oz-22);g.textAlign='right';g.fillText('Z',ox-10,oz-7);
 const px=ox+7*k,py=oz+7*k;g.strokeStyle='#fff9e9';g.lineWidth=3;g.strokeRect(px+.5,py+.5,k-1,k-1);g.strokeStyle='#a85416';g.lineWidth=1.8;g.strokeRect(px+.5,py+.5,k-1,k-1);
}
const seedHintText='Enter a signed 64-bit integer seed.';
function clearSeedHint(){
 const seed=$('quickSeed'),note=$('quickSeedHint');if(!note||note.hidden)return;
 note.hidden=true;seed.removeAttribute('aria-invalid');
 const ids=(seed.getAttribute('aria-describedby')||'').split(/\s+/).filter(id=>id&&id!==note.id);
 if(ids.length)seed.setAttribute('aria-describedby',ids.join(' '));else seed.removeAttribute('aria-describedby');
}
function seedQueryMessage(error){
 if(error.message!=='Invalid Java slime query')return error.message;
 const seed=$('quickSeed');
 try{slimeChunk(seed.value.trim(),0,0);return error.message;}catch{}
 let note=$('quickSeedHint');
 if(!note){note=document.createElement('p');note.className='note';note.id='quickSeedHint';(seed.closest('label')||seed).after(note);}
 note.textContent=seedHintText;note.hidden=false;
 const ids=new Set((seed.getAttribute('aria-describedby')||'').split(/\s+/).filter(Boolean));ids.add(note.id);
 seed.setAttribute('aria-describedby',[...ids].join(' '));seed.setAttribute('aria-invalid','true');
 seed.focus({preventScroll:true});seed.scrollIntoView({block:'center',behavior:'instant'});
 return error.message+'. '+seedHintText;
}
function run(){clearSeedHint();try{const seed=$('quickSeed').value.trim(),x=Number($('quickX').value),z=Number($('quickZ').value);if(!$('quickX').value||!$('quickZ').value||!Number.isSafeInteger(x)||!Number.isSafeInteger(z)||Math.abs(x)>29999000||Math.abs(z)>29999000)throw Error('Invalid coordinates');const cx=Math.floor(x/16),cz=Math.floor(z/16),grid=slimeGrid(seed,[cx-7,cz-7,cx+7,cz+7]);cells={grid,cx,cz};$('quickCenter').textContent='Center chunk: '+cx+', '+cz;$('quickOutput').textContent=grid.filter(v=>v[2]).length+' slime chunks / '+grid.length+' checked';$('quickOutput').removeAttribute('data-error');$('quickOutput').dataset.state='ready';}catch(e){cells=null;$('quickCenter').textContent='No calculated window';$('quickOutput').textContent=seedQueryMessage(e);$('quickOutput').setAttribute('data-error','true');$('quickOutput').dataset.state='error';}draw();}
$('quickSlime').addEventListener('submit',e=>{e.preventDefault();run();});
for(const id of ['quickSeed','quickX','quickZ'])$(id).addEventListener('input',()=>{clearSeedHint();cells=null;$('quickCenter').textContent='Settings changed';$('quickOutput').textContent='Settings changed. Search again.';$('quickOutput').removeAttribute('data-error');$('quickOutput').dataset.state='idle';draw();});
new ResizeObserver(draw).observe($('quickCanvas'));run();
$('toolSearch').addEventListener('input',()=>{const q=$('toolSearch').value.trim().toLowerCase();let count=0;for(const group of document.querySelectorAll('.home-directory .home-group')){let n=0;for(const link of group.querySelectorAll('.home-link')){link.hidden=!link.dataset.search.toLowerCase().includes(q);if(!link.hidden)n++;}group.hidden=n===0;count+=n;}$('noTools').hidden=count>0;});

$('heroSearchForm').addEventListener('submit',e=>{
 e.preventDefault();
 document.querySelector('.home-directory .home-group:not([hidden]) .home-link:not([hidden])')?.focus();
});
