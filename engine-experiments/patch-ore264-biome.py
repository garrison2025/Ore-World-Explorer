"""Research-only candidate: clamp the biome-query Y of 26.4 emerald attempts.

Applies to the exact audited upstream checkout only. The ore origin, geometry,
random draws, and all other versions/features remain untouched.
"""
import pathlib
import subprocess
import sys

root=pathlib.Path(sys.argv[1])
expected="d32ae4aa06371d2c1bd91e6566aa365c6e734144"
actual=subprocess.check_output(["git","-C",str(root),"rev-parse","HEAD"],text=True).strip()
if actual!=expected:
    raise SystemExit("Unreviewed upstream version: "+actual)
f=root/"demo/vanilla/features/placement.js"
s=f.read_text()
old="K.biomeHasFeature(ctx.L.biomeId(x, y, z), ctx.topId)"
new="K.biomeHasFeature(ctx.L.biomeId(x, K.v264 && ctx.topId === 'minecraft:ore_emerald' ? Math.max(ctx.L.minY,Math.min(ctx.L.maxY-1,y)) : y, z), ctx.topId)"
if s.count(old)!=1 or new in s:
    raise SystemExit("Unexpected source or already patched; refusing")
f.write_text(s.replace(old,new))
print("EMERALD_BIOME_Y_CANDIDATE",expected,flush=True)
