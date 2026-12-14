"""Resolve legacy context method names against verified official mappings."""
import hashlib,json,re,urllib.request
def read(url):
    with urllib.request.urlopen(url,timeout=90) as f:return f.read()
manifest=json.loads(read("https://piston-meta.mojang.com/mc/game/version_manifest_v2.json"))
e=next(x for x in manifest["versions"] if x["id"]=="1.21.11")
raw=read(e["url"]);assert hashlib.sha1(raw).hexdigest()==e["sha1"]
m=json.loads(raw)["downloads"]["server_mappings"]
data=read(m["url"]);assert hashlib.sha1(data).hexdigest()==m["sha1"]
active=False;found={}
for line in data.decode().splitlines():
    if line and not line[0].isspace() and not line.startswith("#"):
        active=line=="net.minecraft.world.level.levelgen.DensityFunction$FunctionContext -> euj$b:"
    elif active:
        v=re.search(r"\bint (block[XYZ])\(\).* -> (\w+)$",line)
        if v:found[v[1]]=v[2]
assert set(found)=={"blockX","blockY","blockZ"},found
print(",".join(found[k] for k in ("blockX","blockY","blockZ")))
