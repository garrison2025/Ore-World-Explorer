// UI only; retrieval requires an explicit search/prepare action.
const $=id=>document.getElementById(id);
const source=$('source'),file=$('jar'),message=$('setup-message');
function sync(){
 if(!message)return;
 const busy=$('cancel')&&!$('cancel').disabled;
 const prepare=$('prepare-data');if(prepare)prepare.disabled=!!busy;
 const s=source.value,v=$('version').value;
 if(s==='local')message.textContent=file.files.length?'Selected: '+file.files[0].name+' · will verify against Java '+v+' when you search.':'Choose the Java '+v+' client JAR in Advanced data settings. The file stays on this device.';
 else if(s==='official')message.textContent='Run a search to reuse verified cached data first. If missing, required ranges are retrieved directly from Mojang. Nothing is downloaded on page open.';
 else message.textContent='Cache-only mode: no external download. If data is missing, open Advanced data settings and choose Automatic or a matching local JAR.';
}
for(const e of [source,file,$('version')])e.addEventListener('change',()=>{if($('setup-result'))$('setup-result').textContent='';sync();});
new MutationObserver(sync).observe($('cancel'),{attributes:true,attributeFilter:['disabled']});sync();
