"""Audit official version-specific ore placement metadata in ephemeral files.
Only derived range metadata and identifiers are logged; no original game JSON distributed."""
import json,pathlib,sys,hashlib
root=pathlib.Path(sys.argv[1]);version=sys.argv[2]
base=root/"vanilla/data/minecraft/worldgen"
placed=base/"placed_feature";configured=base/("configured_feature" if version=="1.21.11" else "feature")
assert placed.is_dir() and configured.is_dir()
minerals={"diamond","iron","gold","copper","coal","emerald","redstone","lapis","ancient_debris","nether_gold","nether_quartz"}
def walk(v):
 if isinstance(v,dict):
  yield v
  for x in v.values():yield from walk(x)
 elif isinstance(v,list):
  for x in v:yield from walk(x)
def ore_ids(v):
 out=set()
 for d in walk(v):
  targets=d.get("targets")
  if not isinstance(targets,list):continue
  for t in targets:
   if not isinstance(t,dict):continue
   s=t.get("state")
   if isinstance(s,dict):s=s.get("Name",s.get("id"))
   if not isinstance(s,str):continue
   s=s.removeprefix("minecraft:").split("[")[0].removeprefix("deepslate_")
   f=s.removesuffix("_ore")
   if f in minerals and (s.endswith("_ore") or s=="ancient_debris"):out.add(f)
 return out
def anchor(v):
 if isinstance(v,int):return {"kind":"numeric","value":v}
 if isinstance(v,dict):
  for k in ("absolute","above_bottom","below_top"):
   if isinstance(v.get(k),int):return {"kind":k,"value":v[k]}
 return {"kind":"unsupported","keys":sorted(v.keys()) if isinstance(v,dict) else []}
def provider(v):
 if not isinstance(v,dict):return {"type":"unsupported"}
 typ=v.get("type","unknown")
 lo=v.get("min_inclusive",v.get("min"));hi=v.get("max_inclusive",v.get("max"))
 return {"type":typ,"min":anchor(lo),"max":anchor(hi),"plateau":v.get("plateau") if isinstance(v.get("plateau"),int) else None,"keys":sorted(v)}
rows=[];unresolved=[]
for p in sorted(placed.rglob("*.json")):
 obj=json.loads(p.read_text());feature=obj.get("feature")
 cfg=None;cfgid=None
 if isinstance(feature,str) and feature.startswith("minecraft:"):
  cfgid=feature;cp=configured/(feature[10:]+".json")
  if cp.is_file():cfg=json.loads(cp.read_text())
 elif isinstance(feature,dict):cfg=feature
 ids=ore_ids(cfg)
 # Inspect ore-like names too: unresolved formats are blockers, not silently skipped.
 name=p.relative_to(placed).as_posix().removesuffix(".json")
 if not ids:
  if name.startswith("ore_"):unresolved.append({"id":name,"configured":cfgid,"featureType":cfg.get("type") if isinstance(cfg,dict) else None})
  continue
 heights=[]
 for d in walk(obj.get("placement",[])):
  typ=d.get("type","")
  if isinstance(typ,str) and typ.endswith("height_range"):
   heights.append(provider(d.get("height")))
 rows.append({"id":name,"configured":cfgid,"families":sorted(ids),"heights":heights,"sourceSha256":hashlib.sha256(p.read_bytes()).hexdigest()})
coverage=sorted({f for row in rows for f in row["families"]})
print("ORE_HEIGHT_AUDIT",json.dumps({"version":version,"coverage":coverage,"rows":rows,"unresolvedOreLike":unresolved,"scope":"placement attempts only; not final ore frequency or safe/best mining height"}),flush=True)
assert set(coverage)==minerals,"Incomplete mineral coverage"
