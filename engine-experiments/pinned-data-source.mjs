import {readPinnedOreData} from '/seedcraft/demo/jar.js';
// Research only. Pin records contain independently generated file hashes, not game bytes.
const DB='ore-world-pinned-data-e32',STORE='packs',SCHEMA=1;
const hex=b=>Array.from(new Uint8Array(b),v=>v.toString(16).padStart(2,'0')).join('');
const sha256=async b=>hex(await crypto.subtle.digest('SHA-256',b));
const open=()=>new Promise((resolve,reject)=>{
 const q=indexedDB.open(DB,1);
 q.onupgradeneeded=()=>q.result.createObjectStore(STORE);
 let blocked=false;q.onblocked=()=>{blocked=true;reject(Error('Browser data storage blocked'));};q.onsuccess=()=>{if(blocked)q.result.close();else resolve(q.result);};q.onerror=()=>reject(q.error);
});
async function store(op,key,value){
 const db=await open();
 try{return await new Promise((resolve,reject)=>{
  const tx=db.transaction(STORE,op==='get'?'readonly':'readwrite'),s=tx.objectStore(STORE);
  const q=op==='get'?s.get(key):op==='put'?s.put(value,key):s.delete(key);
  let result;q.onsuccess=()=>{result=q.result;};tx.oncomplete=()=>resolve(result);
  tx.onabort=()=>reject(tx.error);tx.onerror=()=>reject(tx.error);
 });}finally{db.close();}
}
async function verify(pin,files){
 if(!(files instanceof Map)||files.size!==Object.keys(pin.files).length)throw Error('Data inventory mismatch');
 let bytes=0;
 for(const [name,v] of files){
   const rec=Object.hasOwn(pin.files,name)?pin.files[name]:null;
   if(!rec||!(v instanceof Uint8Array)||v.byteLength!==rec.size||await sha256(v)!==rec.sha256)throw Error('Data hash mismatch: '+name);
   bytes+=v.byteLength;
 }
 return bytes;
}
function checkPin(pin){
 if(!pin||!['1.21.11','26.3','26.4'].includes(pin.version)||!/^[a-f0-9]{40}$/.test(pin.sha1)||!/^[a-f0-9]{64}$/.test(pin.inventoryHash)||!pin.files||Object.keys(pin.files).length>30000)throw Error('Invalid pin');
}
export async function loadPinned({pin,mode,file=null,onProgress=()=>{}}){
 checkPin(pin);
 if(!['cache-only','official','local'].includes(mode))throw Error('Explicit source required');
 const key=SCHEMA+':'+pin.version+':'+pin.sha1+':'+pin.inventoryHash;
 const t=performance.now();
 if(mode!=='local'){
   let cached=null;
   try{cached=await store('get',key);}catch{}
   if(cached){
     try{const bytes=await verify(pin,cached);return {files:cached,bytes,source:'cache',cached:true,version:pin.version,ms:Math.round(performance.now()-t)};}
     catch{try{await store('delete',key);}catch{}}
   }
   if(mode==='cache-only')throw Error('Verified local cache unavailable');
 }
 if(mode==='local'&&!(file instanceof Blob))throw Error('Select a legitimate matching local client JAR');
 const files=await readPinnedOreData({pin,file:mode==='local'?file:null,onProgress});
 const bytes=await verify(pin,files);
 let cached=true;try{await store('put',key,files);}catch{cached=false;}
 return {files,bytes,source:mode,version:pin.version,ms:Math.round(performance.now()-t),cached};
}
export async function clearPinned(pin){
 checkPin(pin);await store('delete',SCHEMA+':'+pin.version+':'+pin.sha1+':'+pin.inventoryHash);
}
