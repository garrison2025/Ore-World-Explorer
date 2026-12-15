// Local-only bounded query history and saved worlds. No JAR, seed upload or remote sync.
import {cleanPreferences} from './share-link.mjs';
const DB='ore-world-projects-v1',STORE='records',LIMIT={history:30,favorites:50};
function open(){return new Promise((resolve,reject)=>{const q=indexedDB.open(DB,1);q.onupgradeneeded=()=>q.result.createObjectStore(STORE);q.onsuccess=()=>resolve(q.result);q.onerror=()=>reject(q.error);q.onblocked=()=>reject(Error('Project store blocked'));});}
function clean(p){
 const {seed,version,dimension,x,z,y,playerY,radius}=p;
 if(typeof seed!=='string'||! /^-?\d{1,19}$/.test(seed)||BigInt.asIntN(64,BigInt(seed))!==BigInt(seed)||!['1.21.11','26.3','26.4'].includes(version)||!['overworld','nether','end'].includes(dimension)||![x,z,y,playerY,radius].every(Number.isSafeInteger)||Math.abs(x)>29999800||Math.abs(z)>29999800||Math.abs(playerY)>2048||radius<0||radius>4||y<(dimension==='overworld'?-64:0)||y>(dimension==='overworld'?319:dimension==='end'?255:127))throw Error('Invalid saved world');
 const out={seed,version,dimension,x,z,y,playerY,radius};if(p.prefs)out.prefs=cleanPreferences(p.prefs);return out;
}
const key=p=>JSON.stringify([p.seed,p.version,p.dimension,p.x,p.z,p.y,p.playerY,p.radius]);
async function transaction(kind,fn){
 if(!Object.hasOwn(LIMIT,kind))throw Error('Invalid collection');
 const db=await open();
 try{return await new Promise((resolve,reject)=>{
  const tx=db.transaction(STORE,'readwrite'),s=tx.objectStore(STORE),q=s.get(kind);let out;
  q.onsuccess=()=>{try{const current=Array.isArray(q.result)?q.result.filter(v=>{try{clean(v);return typeof v.key==='string';}catch{return false;}}).slice(0,LIMIT[kind]):[];out=fn(current);s.put(out,kind);}catch(e){tx.abort();reject(e);}};
  tx.oncomplete=()=>resolve(out);tx.onabort=()=>reject(tx.error??Error('Project transaction aborted'));tx.onerror=()=>reject(tx.error);
 });}finally{db.close();}
}
export const listProjects=kind=>transaction(kind,a=>a);
export function saveProject(kind,profile,label=''){
 const p=clean(profile),k=key(p),row={...p,key:k,label:String(label).trim().slice(0,80),savedAt:new Date().toISOString()};
 return transaction(kind,a=>[row,...a.filter(v=>v.key!==k)].slice(0,LIMIT[kind]));
}
export function renameProject(kind,k,label){const name=String(label).trim().slice(0,80);if(!name)throw Error('Enter a world name.');return transaction(kind,a=>a.map(v=>v.key===k?{...v,label:name}:v));}
export const removeProject=(kind,k)=>transaction(kind,a=>a.filter(v=>v.key!==k));
export const clearProjects=kind=>transaction(kind,()=>[]);
