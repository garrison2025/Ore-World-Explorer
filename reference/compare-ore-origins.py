"""Compare derived origin sets; never publish original game code or saves."""
import collections,json,pathlib,sys
js=pathlib.Path(sys.argv[1]).read_text().splitlines()
official=pathlib.Path(sys.argv[2]).read_text().splitlines()
pred=set()
for line in js:
    if line.startswith("EMERALD_ORIGIN "):
        j=json.loads(line.split(" ",1)[1])
        pred.add((j["x"],j["y"],j["z"]))
worlds=collections.defaultdict(set)
hooks={}
errors=[]
for line in official:
    parts=line.split()
    if not parts: continue
    if parts[0]=="ORIGIN": worlds[parts[1]].add(tuple(map(int,parts[2:5])))
    if parts[0]=="HOOK": hooks[parts[1]]=int(parts[2])
    if "_ERROR" in parts[0]: errors.append(line)
print("TRACE_HOOKS",json.dumps(hooks),"ERRORS",json.dumps(errors),flush=True)
assert not errors and len(worlds)==2 and all(hooks.get(pid)==1 for pid in worlds), "Missing official observations"
assert pred and all(worlds.values()), "Empty origin set"
for pid,truth in sorted(worlds.items()):
    chunks=collections.defaultdict(lambda: [0,0,0])
    for i,points in enumerate((pred&truth,pred-truth,truth-pred)):
        for x,y,z in points: chunks[(x//16,z//16)][i]+=1
    print("ORIGIN_COMPARE",json.dumps({"pid":pid,"predicted":len(pred),"official":len(truth),"common":len(pred&truth),"pred_only":len(pred-truth),"official_only":len(truth-pred),"chunk_counts":[[x,z,*v] for (x,z),v in sorted(chunks.items())],"pred_only_example":sorted(pred-truth)[:12],"official_only_example":sorted(truth-pred)[:12]}),flush=True)
print("OFFICIAL_REPEAT_DIFFERENCE",len(set.symmetric_difference(*worlds.values())),flush=True)
