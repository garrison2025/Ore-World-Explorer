"""Local-only official test world. Run only with explicit owner EULA acceptance."""
import os, pathlib, subprocess, sys, time, shutil
if os.environ.get("ACCEPT_EULA") != "true":
    raise SystemExit("Explicit Minecraft EULA acceptance required; no server started.")
upstream, game, seed, out = map(str, sys.argv[1:])
root=pathlib.Path(game).resolve()
out=pathlib.Path(out).resolve()
world=root / ("reference-" + seed)
if world.exists():
    raise SystemExit("Refusing to reuse an existing reference world")
world.mkdir()
(world/"eula.txt").write_text("eula=true\n")
(world/"server.properties").write_text("\n".join([
    "level-seed="+seed, "level-name=world", "server-ip=127.0.0.1",
    "server-port=25598", "online-mode=true", "enable-rcon=false",
    "enable-query=false", "view-distance=3", "simulation-distance=3",
    "generate-structures=false", "region-file-compression=deflate",
    "pause-when-empty-seconds=-1", "max-tick-time=-1",
    "difficulty=peaceful", "max-players=1", "spawn-protection=0"
])+"\n")
log=world/"server-console.log"
with log.open("wb") as stream:
    p=subprocess.Popen(["java","-Xms512M","-Xmx3G","-jar",str(root/"server.jar"),"--nogui"],cwd=world,stdin=subprocess.PIPE,stdout=stream,stderr=subprocess.STDOUT,text=True)
    def send(cmd):
        if p.poll() is not None: raise RuntimeError("Server exited unexpectedly")
        p.stdin.write(cmd+"\n");p.stdin.flush()
    def logtext():
        return log.read_text(errors="replace")
    try:
        deadline=time.monotonic()+180
        while "Done (" not in logtext():
            if p.poll() is not None or time.monotonic()>deadline: raise RuntimeError("Server startup failed")
            time.sleep(2)
        send("tick freeze")
        send("gamerule randomTickSpeed 0")
        send("gamerule random_tick_speed 0")
        # Force a two-chunk halo around the 3x3 targets, both dimensions.
        for dim in ["overworld","the_nether"]:
            send("execute in minecraft:"+dim+" run forceload add -48 -48 63 63")
        deadline=time.monotonic()+420
        while True:
            send("save-all flush")
            time.sleep(10)
            ready=True
            for dim in ["overworld","nether"]:
                pred=out/dim/"prediction.json"
                r=subprocess.run(["node","reference/compare.mjs",upstream,str(world/"world"),str(pred),"ready"],capture_output=True,text=True)
                if r.returncode!=0: ready=False
                print(r.stdout.strip(),flush=True)
            if ready: break
            if time.monotonic()>deadline: raise RuntimeError("Target chunks not all full")
        send("stop")
        if p.wait(timeout=120)!=0: raise RuntimeError("Server shutdown failed")
        for dim in ["overworld","nether"]:
            subprocess.run(["node","reference/compare.mjs",upstream,str(world/"world"),str(out/dim/"prediction.json"),"compare",str(out/(dim+"-accuracy.json"))],check=True)
    finally:
        if p.poll() is None:
            try: send("stop");p.wait(timeout=20)
            except Exception: p.kill();p.wait()
        print("SERVER_LOG_TAIL",logtext()[-6000:],flush=True)
