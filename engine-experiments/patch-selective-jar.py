"""Expose pinned, narrowly scoped JAR data access for the research adapter.
Upstream MIT code remains pinned; do not distribute original game content."""
import pathlib,sys,subprocess
root=pathlib.Path(sys.argv[1])
assert subprocess.check_output(["git","-C",str(root),"rev-parse","HEAD"],text=True).strip()=="d32ae4aa06371d2c1bd91e6566aa365c6e734144"
f=root/"demo/jar.js"
s=f.read_bytes()
assert s.count(b"async function listZip(")==1 and s.count(b"async function readEntries(")==1
# Reuse exactly the audited ZIP reader; expose a research-only entry.
s+=b"""
// Ore World Explorer research adapter: only pinned data paths, no game assets.
export async function readPinnedOreData({pin,file=null,onProgress=()=>{}}){
    if(!pin || !/^[a-f0-9]{40}$/.test(pin.sha1)||!Number.isSafeInteger(pin.size)||pin.size<=0||pin.size>128*1024*1024)throw Error('Invalid pinned JAR');
    const digest=async bytes=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-1',bytes)),b=>b.toString(16).padStart(2,'0')).join('');
    let read;
    if(file){
        if(file.size!==pin.size||await digest(await file.arrayBuffer())!==pin.sha1)throw Error('Local JAR does not match selected official version');
        read=async(a,b)=>new Uint8Array(await file.slice(a,b).arrayBuffer());
    }else{
        // Research direct source: no proxy, credentials, referrer, or redirects.
        read=async(a,b)=>{
            if(!Number.isSafeInteger(a)||!Number.isSafeInteger(b)||a<0||b<=a||b>pin.size)throw Error('Invalid pinned range');
            const res=await fetch(jarUrl(pin.sha1),{headers:{Range:'bytes='+a+'-'+(b-1)},cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer',redirect:'error'});
            if(res.status!==206)throw Error('Official range request failed (HTTP '+res.status+')');
            const bytes=new Uint8Array(await res.arrayBuffer());
            if(bytes.length!==b-a)throw Error('Official range length mismatch');
            const contentRange=res.headers.get('content-range');
            if(contentRange&&contentRange!=='bytes '+a+'-'+(b-1)+'/'+pin.size)throw Error('Official content range mismatch');
            return bytes;
        };
    }
    const {entries}=await listZip(read,pin.size);
    const want=entries.filter(e=>Object.hasOwn(pin.files,e.name)&&!e.name.endsWith('/'));
    if(want.length!==Object.keys(pin.files).length||!want.length||want.length>30000||want.some(e=>e.size>16*1024*1024||![0,8].includes(e.method))||want.reduce((s,e)=>s+e.size,0)>64*1024*1024||new Set(want.map(e=>e.name)).size!==want.length)throw Error('Unexpected data inventory');
    return (await readEntries(read,want,onProgress)).files;
}
"""
f.write_bytes(s)
print("PINNED_JAR_ADAPTER_PATCH",flush=True)
