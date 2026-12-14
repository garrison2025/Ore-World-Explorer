"""Research-only changes to ephemeral upstream checkout; no production patch."""
import pathlib, sys, json
root, game = map(pathlib.Path,sys.argv[1:3])
mode=sys.argv[3]
f=root/"demo/vanilla/features/basic.js"
s=f.read_text()
if mode=="inspect":
    for kind in ["configured_feature","placed_feature"]:
        for p in sorted((game/"vanilla/data/minecraft/worldgen"/kind).glob("*emerald*.json")):
            print("EMERALD_CONFIG",kind,p.name,json.dumps(json.loads(p.read_text())),flush=True)
elif mode=="legacy-geometry":
    old="if (v264(K)) return ore264(K, j);"
    assert s.count(old)==1
    s=s.replace(old,"if (v264(K) && !JSON.stringify(j.targets).includes('emerald_ore')) return ore264(K, j);")
    f.write_text(s)
elif mode=="trace":
    # Only log unique candidate origin coordinates in the failing area; do not draw RNG or mutate world.
    old="if (v264(K)) return ore264(K, j);"
    assert s.count(old)==1
    s=s.replace(old, """if (v264(K)) {
    const place=ore264(K,j);
    if (!JSON.stringify(j.targets).includes('emerald_ore')) return place;
    const seen=new Set();
    const hex=n=>(n>>>0).toString(16).padStart(8,'0');
    const state=r=>hex(r.x.aH)+hex(r.x.aL)+':'+hex(r.x.bH)+hex(r.x.bL);
    return (L,r,x,y,z)=>{
      const k=x+','+y+','+z;
      if(x>=1440&&x<1520&&z>=-752&&z<-672&&!seen.has(k)){
        seen.add(k);console.log('EMERALD_ORIGIN',JSON.stringify({x,y,z,config:j}));
      }
      const watch=x>=1440&&x<1520&&z>=-752&&z<-672;
      if(watch)console.log('EMERALD_RNG_IN',JSON.stringify({x,y,z,state:state(r)}));
      const result=place(L,r,x,y,z);
      if(watch)console.log('EMERALD_RNG_OUT',JSON.stringify({x,y,z,state:state(r)}));
      return result;
    };
  }""")
    # Track the actual early-return decision in ore264 without changing it.
    gate="if (L.getHeight(HM.OCEAN_FLOOR_WG, xp, zp) >= yS) return doPlace(L, r, x0, x1, z0, z1, y0, y1, xS, zS, sXZ);"
    assert s.count(gate)==1
    s=s.replace(gate, """if (L.getHeight(HM.OCEAN_FLOOR_WG, xp, zp) >= yS) {
        if (JSON.stringify(j.targets).includes('emerald_ore') && ox>=1440 && ox<1520 && oz>=-752 && oz<-672)
          console.log('EMERALD_GEOMETRY',JSON.stringify({x:ox,y:oy,z:oz}));
        return doPlace(L, r, x0, x1, z0, z1, y0, y1, xS, zS, sXZ);
      }""")
    f.write_text(s)
else:
    raise SystemExit("Unknown mode")
