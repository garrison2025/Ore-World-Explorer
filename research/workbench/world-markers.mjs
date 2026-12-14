// Local-only markers and geometric visit order.
export const MARK_LIMIT=200;
export const markerStorageKey=p=>'ore-world-markers-v1:'+JSON.stringify([p.seed,p.version,p.dimension,p.pin.inventoryHash]);
export function cleanMarker(m){
 if(!m||!Number.isSafeInteger(m.x)||!Number.isSafeInteger(m.z)||Math.abs(m.x)>29999800||Math.abs(m.z)>29999800||(m.y!==null&&(!Number.isSafeInteger(m.y)||Math.abs(m.y)>2048))||typeof m.label!=='string'||typeof m.note!=='string'||typeof m.visited!=='boolean')throw Error('Invalid marker coordinates or fields');
 const label=m.label.trim(),note=m.note.trim();
 if(!label||label.length>80||note.length>500)throw Error('Label required (80 chars max); note 500 chars max');
 return {key:'marker:'+JSON.stringify([m.x,m.y,m.z]),x:m.x,y:m.y,z:m.z,label,note,visited:m.visited};
}
export function readMarkers(storage,p){
 const data=JSON.parse(storage.getItem(markerStorageKey(p))??'[]');
 if(!Array.isArray(data)||data.length>MARK_LIMIT)throw Error('Invalid local marker collection');
 const rows=data.map(cleanMarker);
 if(new Set(rows.map(m=>m.key)).size!==rows.length)throw Error('Duplicate local markers');
 return rows;
}
export function putMarker(rows,input,oldKey=null){
 const m=cleanMarker(input);
 if(rows.some(v=>v.key===m.key&&v.key!==oldKey))throw Error('Marker already exists; edit it instead');
 if(oldKey!==null&&!rows.some(v=>v.key===oldKey))throw Error('Marker no longer exists');
 const next=[...rows.filter(v=>v.key!==oldKey),m];
 if(next.length>MARK_LIMIT)throw Error('Maximum 200 markers per world; delete one first');
 return next;
}
export function writeMarkers(storage,p,rows){storage.setItem(markerStorageKey(p),JSON.stringify(rows));}
export function explorationOrder(rows,origin){
 const remaining=rows.filter(v=>!v.visited).map(cleanMarker),steps=[];let x=origin.x,z=origin.z,total=0;
 while(remaining.length){
  remaining.sort((a,b)=>Math.hypot(a.x-x,a.z-z)-Math.hypot(b.x-x,b.z-z)||a.key.localeCompare(b.key));
  const m=remaining.shift(),distance=Math.hypot(m.x-x,m.z-z);total+=distance;steps.push({...m,distance,cumulative:total});x=m.x;z=m.z;
 }
 return {steps,total};
}
export function structureFamily(id){
 const s=id.replace(/^minecraft:/,'');
 if(s==='mansion')return 'woodland_mansion';
 for(const f of ['village','mineshaft','ruined_portal'])if(s===f||s.startsWith(f+'_'))return f;
 return s;
}
