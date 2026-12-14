// UI only; never imports or fetches game data. The worker checks the actual pin.
const $=id=>document.getElementById(id);
const source=$('source'),file=$('jar'),message=$('setup-message');
function sync(){
 if(!message)return;
 const busy=$('cancel')&&!$('cancel').disabled;
 for(const id of ['choose-local','choose-cache'])$(id).disabled=!!busy;
 const s=source.value,v=$('version').value;
 if(s==='local')message.textContent=file.files.length?'Selected: '+file.files[0].name+' · will verify against Java '+v+' when you search.':'Choose the Java '+v+' client JAR. The file stays on this device.';
 else if(s==='official')message.textContent='Research download selected. No download until you explicitly run a search.';
 else message.textContent='Cache mode selected. A matching local cache will be verified when you search. If unavailable, choose a local JAR.';
}
$('choose-local').addEventListener('click',()=>{if($('choose-local').disabled)return;source.value='local';source.dispatchEvent(new Event('change'));file.focus();file.click();sync();});
$('choose-cache').addEventListener('click',()=>{if($('choose-cache').disabled)return;source.value='cache-only';source.dispatchEvent(new Event('change'));sync();});
for(const e of [source,file,$('version')])e.addEventListener('change',sync);
const observe=new MutationObserver(sync);observe.observe($('cancel'),{attributes:true,attributeFilter:['disabled']});
sync();
