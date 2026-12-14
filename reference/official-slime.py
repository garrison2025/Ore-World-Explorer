"""Compare original official slime-chunk RNG method, not a reimplemented Java formula.
Game jars/libraries and mappings stay ephemeral. No actual mob spawn test."""
import hashlib,json,pathlib,re,subprocess,sys,urllib.request,zipfile
root=pathlib.Path(sys.argv[1]);version=sys.argv[2]
def read(url):
 with urllib.request.urlopen(url,timeout=90) as f:return f.read()
with zipfile.ZipFile(root/"server.jar") as z:
 jars=[]
 for n in z.namelist():
  if n.startswith(("META-INF/versions/","META-INF/libraries/")) and n.endswith(".jar"):
   p=root/"slime-cp"/n;p.parent.mkdir(parents=True,exist_ok=True);p.write_bytes(z.read(n));jars.append(str(p))
 assert jars
logical="net.minecraft.world.level.levelgen.WorldgenRandom"
random="net.minecraft.util.RandomSource"
method="seedSlimeChunk";nextint="nextInt"
if version=="1.21.11":
 manifest=json.loads(read("https://piston-meta.mojang.com/mc/game/version_manifest_v2.json"))
 e=next(x for x in manifest["versions"] if x["id"]==version)
 raw=read(e["url"]);assert hashlib.sha1(raw).hexdigest()==e["sha1"]
 m=json.loads(raw)["downloads"]["server_mappings"];b=read(m["url"]);assert hashlib.sha1(b).hexdigest()==m["sha1"]
 classes={};methods={};owner=None
 for line in b.decode().splitlines():
  c=re.fullmatch(r"(\S+) -> (\S+):",line)
  if c:owner=c[1];classes[owner]=c[2]
  elif owner in (logical,random):
   a=re.search(r"\b(seedSlimeChunk\(int,int,long,long\)|nextInt\(int\)) -> (\S+)$",line)
   if a:methods[(owner,a[1])]=a[2]
 method=methods[(logical,"seedSlimeChunk(int,int,long,long)")];nextint=methods[(random,"nextInt(int)")]
 logical=classes[logical];random=classes[random]
cp=":".join(jars)
print("SLIME_OFFICIAL_METHOD",json.dumps({"version":version,"class":logical,"method":method,"randomClass":random,"nextInt":nextint}),flush=True)
subprocess.run(["java","-cp",cp,"reference/OfficialSlime.java",logical,method,random,nextint,str(root/"slime-input.tsv"),str(root/"slime-official.tsv")],check=True)
