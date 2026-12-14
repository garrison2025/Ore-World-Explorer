"""Download original game files into ephemeral workspace; never publish them."""
import hashlib, json, pathlib, sys, urllib.request, zipfile
version = sys.argv[1]
root = pathlib.Path(sys.argv[2]).resolve()
root.mkdir(parents=True, exist_ok=True)
def read(url):
    return urllib.request.urlopen(url, timeout=90).read()
manifest = json.loads(read("https://piston-meta.mojang.com/mc/game/version_manifest_v2.json"))
entry = next(x for x in manifest["versions"] if x["id"] == version and x["type"] == "release")
raw = read(entry["url"])
assert hashlib.sha1(raw).hexdigest() == entry["sha1"]
meta = json.loads(raw)
kinds = ["client"] + (["server"] if "--server" in sys.argv else [])
for kind in kinds:
    info = meta["downloads"][kind]
    data = read(info["url"])
    assert len(data) == info["size"] and hashlib.sha1(data).hexdigest() == info["sha1"]
    jar = root / (kind + ".jar")
    jar.write_bytes(data)
    print("VERIFIED", version, kind, info["sha1"], len(data), flush=True)
    if kind == "client":
        with zipfile.ZipFile(jar) as z:
            (root / "version.json").write_bytes(z.read("version.json"))
            for name in z.namelist():
                p = pathlib.PurePosixPath(name)
                if name.startswith("data/") and not name.endswith("/") and ".." not in p.parts:
                    dest = root / "vanilla" / name
                    dest.parent.mkdir(parents=True, exist_ok=True)
                    dest.write_bytes(z.read(name))
(root / "source.json").write_text(json.dumps({"version": version, "metadata_sha1": entry["sha1"], "client_sha1": meta["downloads"]["client"]["sha1"]}, indent=2))
