"""Diagnostic hypotheses only, modifying a temporary pinned engine checkout."""
import sys,pathlib
root=pathlib.Path(sys.argv[1])
kind=sys.argv[2]
if kind=="biome-order":
    f=root/"demo/vanilla/features/index.js"
    s=f.read_text()
    old="K.legacy && biomeSource.possibleOrder ?"
    assert s.count(old)==1
    # Apply the table order only to 26.4, test all ores to detect collateral changes.
    f.write_text(s.replace(old,"(K.legacy || K.v264) && biomeSource.possibleOrder ?"))
elif kind=="biome-unzoomed":
    f=root/"demo/vanilla/features/index.js"
    s=f.read_text()
    old="  K.biomeHasFeature ="
    assert s.count(old)==1
    s=s.replace(old,"  K.emeraldDiagnosticBiome = (x,y,z) => biomeSource.getNoiseBiomeId(x>>2,y>>2,z>>2);\n"+old)
    f.write_text(s)
    f=root/"demo/vanilla/features/placement.js"
    s=f.read_text()
    old="K.biomeHasFeature(ctx.L.biomeId(x, y, z), ctx.topId)"
    assert s.count(old)==1
    f.write_text(s.replace(old,"K.biomeHasFeature(K.v264 && ctx.topId === 'minecraft:ore_emerald' ? K.emeraldDiagnosticBiome(x,y,z) : ctx.L.biomeId(x, y, z), ctx.topId)"))
else: raise SystemExit("unknown diagnostic")
