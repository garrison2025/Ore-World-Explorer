"""Research-only source tracking at actual ore-vein rule, not proximity inference."""
import pathlib,sys,subprocess
root=pathlib.Path(sys.argv[1])
assert subprocess.check_output(["git","-C",str(root),"rev-parse","HEAD"],text=True).strip()=="d32ae4aa06371d2c1bd91e6566aa365c6e734144"
def edit(path,changes):
    f=root/path
    s=f.read_bytes()
    for old,new in changes:
        old,new=old.encode('ascii'),new.encode('ascii')
        assert s.count(old)==1, (path,old)
        s=s.replace(old,new)
    f.write_bytes(s)
edit("demo/vanilla/legacy/terrain.js",[
    ("if (s === -1 && settings.ore_veins_enabled) s = oreVein(bx, by, bz);",
     "if (s === -1 && settings.ore_veins_enabled) { s = oreVein(bx, by, bz); if(s!==-1) globalThis.__veinTrace?.(bx,by,bz,STATES.names[s]); }")
])
edit("demo/vanilla/surface.js",[
    ("if (r.nextFloat() < rich && gap() < 0) return r.nextFloat() < rawChance ? raw : ore;",
     "if (r.nextFloat() < rich && gap() < 0) { const s=r.nextFloat() < rawChance ? raw : ore; if(C===mainC) globalThis.__veinTrace?.(x,y,z,STATES.names[s]); return s; }")
])
edit("demo/vanilla/features/world.js",[
    ("return recordOf(cx, cz, c.blocks, c.heightmap);",
     "const r=recordOf(cx, cz, c.blocks, c.heightmap); r.veinSources=c.veinSources??new Map(); return r;"),
    ("c.blocks[((y - minY) * 16 + (z & 15)) * 16 + (x & 15)] = id;",
     "const i=((y - minY) * 16 + (z & 15)) * 16 + (x & 15); c.veinSources?.delete(i); c.blocks[i] = id;"),
    ("    blocks[i] = id;",
     "    c.veinSources?.delete(i); blocks[i] = id;")
])
edit("demo/vanilla/decorate.js",[
    ("cx, cz, minY, height: cg.gen.height, blocks, states: STATES.names, heightmaps: hm,",
     "cx, cz, minY, height: cg.gen.height, blocks, states: STATES.names, heightmaps: hm, veinSources: rec.veinSources,")
])
print("VEIN_TRACE_PATCH",flush=True)
