const menu=document.querySelector('.tool-switch'),search=document.getElementById('switchSearch'),empty=document.getElementById('switchEmpty');
if(menu&&search&&empty){
 const sections=[...menu.querySelectorAll('.tool-switch-menu section')];
 function filter(){const q=search.value.trim().toLowerCase();let count=0;for(const section of sections){let n=0;for(const a of section.querySelectorAll('a')){a.hidden=!a.textContent.toLowerCase().includes(q);if(!a.hidden)n++;}section.hidden=!n;count+=n;}empty.hidden=!!count;}
 search.addEventListener('input',filter);
 search.addEventListener('keydown',e=>{
  if(e.key!=='Enter'||e.isComposing)return;
  e.preventDefault();
  menu.querySelector('.tool-switch-menu section:not([hidden]) a:not([hidden])')?.focus();
 });
 // Reset before native disclosure opening, not in its asynchronously delivered toggle event.
 // A late toggle must never overwrite text entered after the user opens the menu.
 menu.querySelector('summary')?.addEventListener('click',()=>{if(!menu.open){search.value='';filter();}});
 menu.addEventListener('keydown',e=>{if(e.key==='Escape'&&menu.open){e.preventDefault();menu.open=false;menu.querySelector('summary')?.focus();}});
 document.addEventListener('pointerdown',e=>{if(menu.open&&!menu.contains(e.target))menu.open=false;});
}

// The full description is rendered and accessible without JS. On compact phones,
// start with the disclosure closed so inputs and the primary action take precedence.
const intro=document.querySelector('.tool-intro-details');
if(intro){
 const compact=matchMedia('(max-width:375px)');
 const adapt=()=>{intro.open=!compact.matches;};
 adapt();compact.addEventListener('change',adapt);
}
