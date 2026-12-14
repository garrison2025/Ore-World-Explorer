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

# Geometry entry is a derived observation of the height gate, not voxel accuracy.
js_gate=set()
for line in js:
    if line.startswith("EMERALD_GEOMETRY "):
        j=json.loads(line.split(" ",1)[1])
        js_gate.add((j["x"],j["y"],j["z"]))
gates=collections.defaultdict(set)
gate_hooks={}
for line in official:
    p=line.split()
    if p and p[0]=="GEOMETRY": gates[p[1]].add(tuple(map(int,p[2:5])))
    if p and p[0]=="GEOMETRY_HOOK": gate_hooks[p[1]]=int(p[2])
assert js_gate and js_gate<=pred, "JS gate observations invalid"
assert all(gate_hooks.get(pid)==1 and gates[pid] and gates[pid]<=truth for pid,truth in worlds.items()), "Missing official geometry observations"
for pid,truth in sorted(worlds.items()):
    shared=pred&truth
    only_js=shared&js_gate-gates[pid]
    only_official=shared&gates[pid]-js_gate
    print("GATE_COMPARE",json.dumps({"pid":pid,"shared_origins":len(shared),"js_gate":len(js_gate),"official_gate":len(gates[pid]),"shared_gate_agreement":len(shared)-len(only_js)-len(only_official),"js_only_gate":sorted(only_js),"official_only_gate":sorted(only_official)}),flush=True)

# Group state transitions by origin. Keep repeated isolated-context observations.
js_states=collections.defaultdict(set)
official_states=collections.defaultdict(set)
for line in js:
    if line.startswith(("EMERALD_RNG_IN ","EMERALD_RNG_OUT ")):
        k,payload=line.split(" ",1)
        j=json.loads(payload)
        js_states[(k.removeprefix("EMERALD_"),(j["x"],j["y"],j["z"]))].add(j["state"])
for line in official:
    p=line.split()
    if p and p[0] in ("RNG_IN","RNG_OUT"):
        official_states[(p[1],p[0],tuple(map(int,p[2:5])))].add(p[5])
for pid,truth in sorted(worlds.items()):
    shared=pred&truth
    assert all(js_states[(stage,pos)] and official_states[(pid,stage,pos)] for pos in shared for stage in ("RNG_IN","RNG_OUT")), "Missing RNG state"
    same_in={pos for pos in shared if js_states[("RNG_IN",pos)] & official_states[(pid,"RNG_IN",pos)]}
    diff_out={pos for pos in same_in if not js_states[("RNG_OUT",pos)] & official_states[(pid,"RNG_OUT",pos)]}
    print("RNG_COMPARE",json.dumps({"pid":pid,"shared":len(shared),"same_input_state":len(same_in),"same_input_different_output":len(diff_out),"examples":sorted(diff_out)[:20],"different_input_examples":sorted(shared-same_in)[:20]}),flush=True)
