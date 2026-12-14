"""Generate two independent temporary official worlds only after explicit EULA acceptance."""
import os, pathlib, subprocess, sys, time, json
if os.environ.get("ACCEPT_EULA") != "true":
    raise SystemExit("Explicit Minecraft EULA acceptance required; no server started.")
upstream, game, seed, out = sys.argv[1:]
root=pathlib.Path(game).resolve()
out=pathlib.Path(out).resolve()
def generate(index):
    directory=root / ("reference-" + seed + "-" + str(index))
    if directory.exists():
        raise SystemExit("Refusing to reuse a reference world")
    directory.mkdir()
    (directory/"eula.txt").write_text("eula=true\n")
    (directory/"server.properties").write_text("\n".join([
        "level-seed="+seed, "level-name=world", "server-ip=127.0.0.1",
        "server-port=25598", "online-mode=true", "enable-rcon=false",
        "enable-query=false", "view-distance=3", "simulation-distance=3",
        "generate-structures=true", "region-file-compression=deflate",
        "pause-when-empty-seconds=-1", "max-tick-time=-1",
        "difficulty=peaceful", "max-players=1", "spawn-protection=0"
    ])+"\n")
    log=directory/"server-console.log"
    with log.open("wb") as stream:
        p=subprocess.Popen(["java","-Xms512M","-Xmx3G","-jar",str(root/"server.jar"),"--nogui"],cwd=directory,stdin=subprocess.PIPE,stdout=stream,stderr=subprocess.STDOUT,text=True)
        def send(cmd):
            if p.poll() is not None: raise RuntimeError("Server exited unexpectedly")
            p.stdin.write(cmd+"\n");p.stdin.flush()
        def logtext(): return log.read_text(errors="replace")
        try:
            deadline=time.monotonic()+180
            while "Done (" not in logtext():
                if p.poll() is not None or time.monotonic()>deadline: raise RuntimeError("Server startup failed")
                time.sleep(2)
            send("tick freeze")
            send("gamerule "+("randomTickSpeed" if os.environ.get("VERSION")=="1.21.11" else "random_tick_speed")+" 0")
            targets=sorted(p.parent for p in out.glob("*/prediction.json"))
            if len(targets)!=6: raise RuntimeError("Expected six target windows")
            if index==2: targets.reverse()
            # Generate each window separately to bound concurrent forced chunks.
            for target in targets:
                pred=target/"prediction.json"
                x0,z0,x1,z1=map(int,json.loads(pred.read_text())["range"].split(","))
                if x1<x0 or z1<z0 or (x1-x0+5)*(z1-z0+5)>256:
                    raise RuntimeError("Invalid reference rectangle")
                send(f"execute in minecraft:overworld run forceload add {(x0-2)*16} {(z0-2)*16} {(x1+3)*16-1} {(z1+3)*16-1}")
                deadline=time.monotonic()+420
                while True:
                    send("save-all flush")
                    time.sleep(5)
                    r=subprocess.run(["node","reference/ready.mjs",upstream,str(directory/"world"),str(pred)],capture_output=True,text=True)
                    print(target.name,r.stdout.strip(),r.stderr.strip(),flush=True)
                    if r.returncode==0: break
                    if time.monotonic()>deadline: raise RuntimeError("Target chunks not all full: "+target.name)
                send("execute in minecraft:overworld run forceload remove all")
            send("stop")
            if p.wait(timeout=120)!=0: raise RuntimeError("Server shutdown failed")
        finally:
            if p.poll() is None:
                try: send("stop");p.wait(timeout=20)
                except Exception: p.kill();p.wait()
            print("SERVER_LOG_TAIL",logtext()[-6000:],flush=True)
    return str(directory/"world")
worlds=[generate(i) for i in [1,2]]
failed=[]
for query in sorted(out.glob("*/world-query-64.json")):
    subprocess.run(["node","reference/compare-world-query.mjs",upstream,str(query),*worlds],check=True)
    report=json.loads(query.with_name("world-query-64-accuracy.json").read_text())
    if any(m["fp"] or m["fn"] for k in ("biomes","starts") for m in report[k]["runs"]) or any(any(v for v in m.values()) for m in report["mismatches"]):
        failed.append(query.parent.name)
print("E44_MISMATCH_TARGETS",json.dumps(failed),flush=True)
if failed: raise SystemExit("Actual reference mismatch: "+", ".join(failed))
