"""Inventory actual official server signatures without distributing game files."""
import hashlib,io,json,pathlib,re,subprocess,sys,urllib.request,zipfile
root=pathlib.Path(sys.argv[1]); version=sys.argv[2]
def read(url):
    with urllib.request.urlopen(url,timeout=90) as f: return f.read()
with zipfile.ZipFile(root/"server.jar") as jar:
    nested=[n for n in jar.namelist() if n.startswith("META-INF/versions/") and n.endswith(".jar")]
    assert len(nested)==1, nested
    inner=jar.read(nested[0])
target=root/"inspect-server.jar";target.write_bytes(inner)
with zipfile.ZipFile(io.BytesIO(inner)) as z:
    classes={n[:-6].replace("/",".") for n in z.namelist() if n.endswith(".class")}
match=lambda n: bool(re.search(r"OreVein|Veinifier|MaterialRule.*(?:Ore|Vein)",n,re.I))
selected={n:n for n in classes if match(n)}
if not selected:
    manifest=json.loads(read("https://piston-meta.mojang.com/mc/game/version_manifest_v2.json"))
    e=next(x for x in manifest["versions"] if x["id"]==version)
    raw=read(e["url"]); assert hashlib.sha1(raw).hexdigest()==e["sha1"]
    mapping=json.loads(raw)["downloads"].get("server_mappings")
    if mapping:
        data=read(mapping["url"]); assert hashlib.sha1(data).hexdigest()==mapping["sha1"]
        for line in data.decode().splitlines():
            m=re.fullmatch(r"(\S+) -> (\S+):",line)
            if m and match(m[1]) and m[2] in classes: selected[m[1]]=m[2]
    else: print("NO_SERVER_MAPPINGS",version)
if not selected:
    print("NO_VEIN_CLASSES",version)
for name,actual in sorted(selected.items()):
    result=subprocess.run(["javap","-p","-s","-classpath",str(target),actual],text=True,capture_output=True,check=True)
    # Only class and method signatures, not bytecode or original implementations.
    signatures=[x.strip() for x in result.stdout.splitlines() if "(" in x or x.strip().startswith("descriptor:")]
    print("VEIN_HOOK_SIGNATURE",json.dumps({"version":version,"logicalClass":name,"runtimeClass":actual,"signatures":signatures}),flush=True)
print("VEIN_HOOK_INVENTORY",json.dumps({"version":version,"classes":len(selected)}),flush=True)
