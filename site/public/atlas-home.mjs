import {slimeGrid} from '/engine-experiments/slime-chunk.mjs';
const $=id=>document.getElementById(id);
let cells=null;
function draw(){
 const c=$('quickCanvas'),w=c.clientWidth,h=c.clientHeight;if(!w||!h)return;
 const d=Math.min(devicePixelRatio||1,2);c.width=Math.round(w*d);c.height=Math.round(h*d);const g=c.getContext('2d');g.scale(d,d);g.fillStyle='#122725';g.fillRect(0,0,w,h);if(!cells)return;
 const {grid,cx,cz}=cells,k=Math.min(w-54,h-30)/15,ox=(w-15*k)/2,oz=(h-15*k)/2;
 if(k<=0)return;
 g.font='10px system-ui';g.fillStyle='#a9c4c1';g.textAlign='center';g.textBaseline='bottom';for(const off of [-7,0,7])g.fillText(String(cx+off),ox+(off+7.5)*k,oz-4);g.textAlign='right';g.textBaseline='middle';for(const off of [-7,0,7])g.fillText(String(cz+off),ox-4,oz+(off+7.5)*k);
 for(const [x,z,v] of grid){g.fillStyle=v?'#65c986':'#344d48';g.fillRect(ox+(x-cx+7)*k,oz+(z-cz+7)*k,Math.max(1,k-1),Math.max(1,k-1));}
 g.strokeStyle='#fff';g.lineWidth=2;g.strokeRect(ox+7*k,oz+7*k,k,k);
}
function run(){try{const seed=$('quickSeed').value.trim(),x=Number($('quickX').value),z=Number($('quickZ').value);if(!$('quickX').value||!$('quickZ').value||!Number.isSafeInteger(x)||!Number.isSafeInteger(z)||Math.abs(x)>29999000||Math.abs(z)>29999000)throw Error('Invalid coordinates');const cx=Math.floor(x/16),cz=Math.floor(z/16),grid=slimeGrid(seed,[cx-7,cz-7,cx+7,cz+7]);cells={grid,cx,cz};$('quickCenter').textContent='Center chunk: '+cx+', '+cz;$('quickOutput').textContent=grid.filter(v=>v[2]).length+' slime chunks / '+grid.length+' checked';$('quickOutput').removeAttribute('data-error');$('quickOutput').dataset.state='ready';}catch(e){cells=null;$('quickCenter').textContent='No calculated window';$('quickOutput').textContent=e.message;$('quickOutput').setAttribute('data-error','true');$('quickOutput').dataset.state='error';}draw();}
$('quickSlime').addEventListener('submit',e=>{e.preventDefault();run();});
for(const id of ['quickSeed','quickX','quickZ'])$(id).addEventListener('input',()=>{cells=null;$('quickCenter').textContent='Settings changed';$('quickOutput').textContent='Settings changed. Search again.';$('quickOutput').removeAttribute('data-error');$('quickOutput').dataset.state='idle';draw();});
new ResizeObserver(draw).observe($('quickCanvas'));run();
$('toolSearch').addEventListener('input',()=>{const q=$('toolSearch').value.trim().toLowerCase();let count=0;for(const group of document.querySelectorAll('.home-directory .home-group')){let n=0;for(const link of group.querySelectorAll('.home-link')){link.hidden=!link.dataset.search.toLowerCase().includes(q);if(!link.hidden)n++;}group.hidden=n===0;count+=n;}$('noTools').hidden=count>0;});
