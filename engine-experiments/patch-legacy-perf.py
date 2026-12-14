"""Research-only exact arithmetic optimization of pinned legacy engine.

All variants preserve floating-point evaluation order. No ore, biome, terrain
or random semantics intentionally change. Full block/ore parity is mandatory.
"""
import pathlib,sys,subprocess
root=pathlib.Path(sys.argv[1])
mode=sys.argv[2]
assert mode in ("baseline","gradient","memo","combined")
assert subprocess.check_output(["git","-C",str(root),"rev-parse","HEAD"],text=True).strip()=="d32ae4aa06371d2c1bd91e6566aa365c6e734144"
def replace(s,a,b):
    if s.count(a)!=1: raise RuntimeError("Source anchor changed: "+a[:80])
    return s.replace(a,b)
if mode in ("gradient","combined"):
    f=root/"demo/vanilla/legacy/noise.js"
    s=f.read_text()
    # Hoist an allocation in the hottest octave method, retain exact arithmetic.
    s=replace(s,"const EPS = Math.fround(1.0e-7);","const grad = (h, rx, ry, rz) => { h &= 15; return GX[h] * rx + GY[h] * ry + GZ[h] * rz; };\nconst EPS = Math.fround(1.0e-7);")
    s=replace(s,"    const g = (h, rx, ry, rz) => { h &= 15; return GX[h] * rx + GY[h] * ry + GZ[h] * rz; };","    const g = grad;")
    f.write_text(s)
if mode in ("memo","combined"):
    f=root/"demo/vanilla/legacy/density.js"
    s=f.read_text()
    # Only cache completed NoiseChunk evaluations, never during corner construction.
    # Include context and all coordinates, and distinguish interpolation fill mode.
    old="      case 'cache_2d': case 'cache_once': case 'cache_all_in_cell': case 'blend_density': return compile(n.input);"
    new="""      case 'cache_2d': case 'cache_once': case 'cache_all_in_cell': {
        const a = compile(n.input);
        let context=null, lx=0, ly=0, lz=0, lk=-1, filling=false, value=0;
        return (x,y,z,k) => {
          if(k===K_POINT || !nc.active || nc.corners.size!==nc.interps.length)
            return a(x,y,z,k);
          if(context===nc.corners && filling===nc.filling && x===lx && y===ly && z===lz && k===lk) return value;
          const v=a(x,y,z,k);
          context=nc.corners; filling=nc.filling; lx=x; ly=y; lz=z; lk=k; value=v;
          return v;
        };
      }
      case 'blend_density': return compile(n.input);"""
    s=replace(s,old,new)
    f.write_text(s)
print("LEGACY_CANDIDATE",mode,flush=True)
