import {loadPinned} from '/engine-experiments/pinned-data-source.mjs';
let busy=false;
self.onmessage=async({data:m})=>{
 if(busy)return;busy=true;
 try{
  const pack=await loadPinned({pin:m.pin,mode:m.source,file:m.file,onProgress:(loaded,total)=>self.postMessage({id:m.id,type:'progress',loaded,total})});
  self.postMessage({id:m.id,type:'complete',source:pack.source,bytes:pack.bytes,entries:pack.files.size,cached:pack.source==='cache'||pack.cached===true});
 }catch(e){self.postMessage({id:m.id,type:'error',error:String(e.message??e)});}
 finally{busy=false;}
};
