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
elif kind=="remove-height-gate":
    f=root/"demo/vanilla/features/basic.js"
    s=f.read_text()
    old="""    for (let xp = xS; xp < xS + sXZ; xp++) for (let zp = zS; zp < zS + sXZ; zp++)
      if (L.getHeight(HM.OCEAN_FLOOR_WG, xp, zp) >= yS) return doPlace(L, r, x0, x1, z0, z1, y0, y1, xS, zS, sXZ);
    return false;"""
    assert s.count(old)==1, "Pinned ore264 gate changed"
    f.write_text(s.replace(old,"    return doPlace(L, r, x0, x1, z0, z1, y0, y1, xS, zS, sXZ);"))
elif kind in ("clamp-biome-y","clamp-biome-interior-y","clamp-biome-quart-y"):
    # 26.4 emerald attempts can exceed the world height. Evaluate boundary handling
    # only for this placed feature; retain all other mineral code unchanged.
    f=root/"demo/vanilla/features/placement.js"
    s=f.read_text()
    old="K.biomeHasFeature(ctx.L.biomeId(x, y, z), ctx.topId)"
    assert s.count(old)==1
    variants={
        "clamp-biome-y":"Math.max(ctx.L.minY,Math.min(ctx.L.maxY-1,y))",
        "clamp-biome-interior-y":"Math.max(ctx.L.minY+2,Math.min(ctx.L.maxY-2,y))",
        "clamp-biome-quart-y":"Math.max(ctx.L.minY+2,Math.min(ctx.L.maxY-3,y))"
    }
    y=variants[kind]
    new="K.biomeHasFeature(ctx.L.biomeId(x, K.v264 && ctx.topId === 'minecraft:ore_emerald' ? "+y+" : y, z), ctx.topId)"
    f.write_text(s.replace(old,new))
else: raise SystemExit("unknown diagnostic")
