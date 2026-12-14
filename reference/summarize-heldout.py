"""Strict aggregate for E13 official held-out reports, including incomplete coverage.
Usage: python3 reference/summarize-heldout.py REPORT_DIRECTORY
Input: extracted *-accuracy.json artifacts. No network or game data needed.
"""
import collections
import hashlib
import json
import pathlib
import sys

VERSIONS = ("1.21.11", "26.3", "26.4")
DIMS = ("overworld", "nether")
OW = [x+"_ore" for x in ("diamond","iron","gold","copper","coal","emerald","redstone","lapis")]
IDS = {"overworld": {"minecraft:"+x for x in OW+["deepslate_"+x for x in OW]+["raw_iron_block","raw_copper_block"]},
       "nether": {"minecraft:"+x for x in ("ancient_debris","nether_gold_ore","nether_quartz_ore")}}

def expected():
    out = {}
    for i in range(20):
        h = hashlib.sha256(("ore-world-explorer-heldout-v1:"+str(i)).encode()).digest()
        seed = str(int.from_bytes(h[:8],"big",signed=True))
        for dim,p in (("overworld",8),("nether",16)):
            x=int.from_bytes(h[p:p+4],"big")%2049-1024
            z=int.from_bytes(h[p+4:p+8],"big")%2049-1024
            for version in VERSIONS:
                out[(version,seed,dim)] = (i,f"{x},{z},{x+9},{z+9}")
    return out

def counts(r):
    vals=tuple(r[k] for k in ("tp","fp","fn"))
    if any(type(x) is not int or x<0 for x in vals):
        raise ValueError("Invalid TP/FP/FN")
    if r["predicted"]!=vals[0]+vals[1] or r["reference"]!=vals[0]+vals[2]:
        raise ValueError("Inconsistent denominators")
    return vals

def metric(vals):
    tp,fp,fn=vals
    return {"tp":tp,"fp":fp,"fn":fn,
            "precision":tp/(tp+fp) if tp+fp else None,
            "recall":tp/(tp+fn) if tp+fn else None}

def sum_counts(rows):
    return tuple(map(sum,zip(*rows))) if rows else (0,0,0)

def family(id):
    return id.replace("minecraft:","").removeprefix("deepslate_")

def summarize(reports):
    plan=expected()
    seen=set()
    values=collections.defaultdict(list)
    family_values=collections.defaultdict(list)
    for j in reports:
        key=(j["version"],j["seed"],j["dimension"])
        if key not in plan or key in seen:
            raise ValueError("Unexpected or duplicate sample: "+str(key))
        if j["range"]!=plan[key][1] or j["structures"] is not True or j["mode"]!="isolated":
            raise ValueError("Incorrect benchmark profile")
        if j["identicalRegionSets"] or len(j["provenance"])!=2:
            raise ValueError("Invalid reference provenance")
        if set(j["byBlock"])!=IDS[key[2]]:
            raise ValueError("Wrong mineral inventory")
        seen.add(key)
        fs=collections.defaultdict(list)
        for id,block in j["byBlock"].items():
            runs=block["runs"]
            if len(runs)!=2: raise ValueError("Missing reference replicate")
            for n,r in enumerate(runs):
                c=counts(r)
                values[(key[0],key[2],id)].append((plan[key][0],n,c))
                fs[(family(id),n)].append(c)
        for (fam,n),rows in fs.items():
            family_values[(key[0],key[2],fam)].append((plan[key][0],n,sum_counts(rows)))
        for n,a in enumerate(j["aggregate"]["runs"]):
            if counts(a)!=sum_counts([counts(b["runs"][n]) for b in j["byBlock"].values()]):
                raise ValueError("Aggregate mismatch")
    def rows(source):
        result=[]
        for (version,dim,id),items in sorted(source.items()):
            pooled=metric(sum_counts([x[2] for x in items]))
            per=[metric(c) for _,_,c in items]
            ps=[x["precision"] for x in per if x["precision"] is not None]
            rs=[x["recall"] for x in per if x["recall"] is not None]
            covered=len({i for i,n,c in items})
            p,r=pooled["precision"],pooled["recall"]
            # A pooled pass is not a production approval or evidence of every local case.
            status="incomplete" if covered<20 else "insufficient" if p is None or r is None else "pooled_pass" if p>=.98 and r>=.95 else "below_target"
            result.append(dict(version=version,dimension=dim,mineral=id,samples=covered,replicates=len(items),
                               pooled=pooled,min_precision=min(ps,default=None),min_recall=min(rs,default=None),
                               nonempty_prediction_samples=len({i for i,n,c in items if c[0]+c[1]}),
                               nonempty_reference_samples=len({i for i,n,c in items if c[0]+c[2]}),status=status))
        return result
    missing=sorted(plan.keys()-seen)
    return {"complete":not missing,"received_reports":len(seen),"expected_reports":len(plan),
            "target_chunks":100*len(seen),"reference_observations":200*len(seen),
            "missing":[dict(version=v,seed=s,dimension=d,sample=plan[(v,s,d)][0]) for v,s,d in missing],
            "by_mineral_family":rows(family_values),"by_block_id":rows(values)}

if __name__=="__main__":
    root=pathlib.Path(sys.argv[1])
    if not root.is_dir(): raise SystemExit("Report directory required")
    files=sorted(root.rglob("*-accuracy.json"))
    if not files: raise SystemExit("No official reports found")
    summary=summarize([json.loads(p.read_text()) for p in files])
    print(json.dumps(summary,indent=2))
    if not summary["complete"]: sys.exit(2)
