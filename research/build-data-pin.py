"""Build a derived integrity manifest from verified temporary official client JAR.
No original file content or JAR is published."""
import pathlib,sys,json,hashlib,zipfile
root=pathlib.Path(sys.argv[1])
source=json.loads((root/"source.json").read_text())
jar=root/"client.jar"
assert hashlib.sha1(jar.read_bytes()).hexdigest()==source["client_sha1"]
with zipfile.ZipFile(jar) as z:
    names=[i.filename for i in z.infolist() if i.filename.startswith("data/minecraft/") and not i.is_dir()]
    assert len(names)==len(set(names))
    files={}
    for name in sorted(names):
        b=z.read(name)
        files[name]={"size":len(b),"sha256":hashlib.sha256(b).hexdigest()}
pin={"version":source["version"],"sha1":source["client_sha1"],"size":jar.stat().st_size,"inventoryHash":hashlib.sha256(json.dumps(files,sort_keys=True,separators=(",",":")).encode()).hexdigest(),"files":files}
pathlib.Path(sys.argv[2]).write_text(json.dumps(pin,separators=(",",":")))
print("PIN_INVENTORY",json.dumps({"version":pin["version"],"entries":len(files),"bytes":sum(f["size"] for f in files.values()),"inventoryHash":pin["inventoryHash"]}),flush=True)
