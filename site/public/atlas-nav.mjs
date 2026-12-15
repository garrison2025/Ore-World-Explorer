const menu=document.querySelector('.tool-switch'),search=document.getElementById('switchSearch'),empty=document.getElementById('switchEmpty');
if(menu&&search&&empty){
 const sections=[...menu.querySelectorAll('.tool-switch-menu section')];
 function filter(){const q=search.value.trim().toLowerCase();let count=0;for(const section of sections){let n=0;for(const a of section.querySelectorAll('a')){a.hidden=!a.textContent.toLowerCase().includes(q);if(!a.hidden)n++;}section.hidden=!n;count+=n;}empty.hidden=!!count;}
 search.addEventListener('input',filter);
 menu.addEventListener('toggle',()=>{if(menu.open){search.value='';filter();}});
 menu.addEventListener('keydown',e=>{if(e.key==='Escape'&&menu.open){e.preventDefault();menu.open=false;menu.querySelector('summary')?.focus();}});
 document.addEventListener('pointerdown',e=>{if(menu.open&&!menu.contains(e.target))menu.open=false;});
}
