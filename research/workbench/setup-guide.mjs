// UI only: explicit scan/region/prepare actions own data retrieval.
const $=id=>document.getElementById(id);
const source=$('source'),file=$('jar'),message=$('setup-message'),map=document.body.dataset.kind==='map';
function sync(){
 if(!message)return;
 const busy=$('cancel')&&!$('cancel').disabled;
 for(const id of ['choose-local','choose-cache','choose-official','prepare-data']){const el=$(id);if(el)el.disabled=!!busy;}
 const s=source.value,v=$('version').value;
 if(s==='local')message.textContent=file.files.length?'Selected: '+file.files[0].name+' · will verify against Java '+v+' when you search.':'Choose the Java '+v+' client JAR in data settings. The file stays on this device.';
 else if(map&&s==='official')message.textContent='Click Load map or Load regional preview. Verified cached data is reused first; if missing, needed ranges are retrieved directly from Mojang. No download on page open.';
 else if(map)message.textContent='Cache-only mode: no external download. If data is missing, open Advanced data settings and choose Automatic or a matching local JAR.';
 else if(s==='official')message.textContent='Official research source selected. Prepare data or run a search to request only needed file ranges from Mojang. Nothing is downloaded just by selecting this option.';
 else message.textContent='Cache mode selected. A matching local cache will be verified when you search. On your first visit, choose the official research source or a matching local JAR.';
}
$('choose-local')?.addEventListener('click',()=>{if($('choose-local').disabled)return;source.value='local';source.dispatchEvent(new Event('change'));file.focus();file.click();sync();});
$('choose-cache')?.addEventListener('click',()=>{if($('choose-cache').disabled)return;source.value='cache-only';source.dispatchEvent(new Event('change'));sync();});
$('choose-official')?.addEventListener('click',()=>{if($('choose-official').disabled)return;source.value='official';source.dispatchEvent(new Event('change'));sync();});
for(const e of [source,file,$('version')])e.addEventListener('change',()=>{if($('setup-result'))$('setup-result').textContent='';sync();});
new MutationObserver(sync).observe($('cancel'),{attributes:true,attributeFilter:['disabled']});sync();
