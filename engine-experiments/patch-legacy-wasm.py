"""Patch only audited legacy noise module; build candidate separately."""
import pathlib,sys,subprocess
root=pathlib.Path(sys.argv[1])
assert subprocess.check_output(["git","-C",str(root),"rev-parse","HEAD"],text=True).strip()=="d32ae4aa06371d2c1bd91e6566aa365c6e734144"
f=root/"demo/vanilla/legacy/noise.js"
s=f.read_bytes()
anchor=b"export class Octave {"
assert s.count(anchor)==1
prefix=b"""// E24 research: exact WASM arithmetic, bounded permutation slots.
const wasmURL=new URL('./legacy-octave.wasm',import.meta.url);
const wasmBytes=typeof process!=='undefined'&&process.versions?.node
 ? await (await import('node:fs/promises')).readFile(wasmURL)
 : await (await fetch(wasmURL)).arrayBuffer();
const wasmInstance=(await WebAssembly.instantiate(wasmBytes,{})).instance;
const sampleWasm=wasmInstance.exports.octave_sample;
const memory=wasmInstance.exports.memory;
const slots=new WeakMap();
let nextSlot=Number(wasmInstance.exports.__heap_base.value);
function slot(o){
 let ptr=slots.get(o);
 if(ptr!==undefined)return ptr;
 ptr=nextSlot;nextSlot+=256;
 if(nextSlot>16*1024*1024)throw Error('WASM permutation memory cap');
 if(nextSlot>memory.buffer.byteLength)memory.grow(Math.ceil((nextSlot-memory.buffer.byteLength)/65536));
 new Uint8Array(memory.buffer,ptr,256).set(o.p);
 slots.set(o,ptr);return ptr;
}
"""
s=s.replace(anchor,prefix+anchor)
anchor=b"  sample(x, y, z, xr, yr, zr, yr0) {"
assert s.count(anchor)==1
s=s.replace(anchor,b"""  sample(x, y, z, xr, yr, zr, yr0) {
    return sampleWasm(slot(this),x,y,z,xr,yr,zr,yr0);
  }
  sampleReference(x, y, z, xr, yr, zr, yr0) {""")
f.write_bytes(s)
print("LEGACY_WASM_PATCH",flush=True)
