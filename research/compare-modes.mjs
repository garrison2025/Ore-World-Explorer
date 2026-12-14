import fs from 'node:fs';
import assert from 'node:assert/strict';
const dir=process.argv[2];
const read=name=>JSON.parse(fs.readFileSync(dir+'/'+name+'/prediction.json','utf8'));
const baseline=read('shared');
const points=p=>{const s=new Set(p.points.map(JSON.stringify));assert.equal(s.size,p.points.length);return s;};
function difference(a,b){
 assert.equal(a.version,b.version);assert.equal(a.seed,b.seed);assert.equal(a.dimension,b.dimension);assert.equal(a.range,b.range);
 const ids=new Set([...Object.keys(a.counts),...Object.keys(b.counts)]);
 const A=points(a),B=points(b);
 const summarize=(x,y)=>{let both=0;for(const k of x)if(y.has(k))both++;return {baseline:x.size,comparison:y.size,common:both,baselineOnly:x.size-both,comparisonOnly:y.size-both,jaccard:x.size+y.size-both?both/(x.size+y.size-both):null};};
 return {total:summarize(A,B),byBlock:Object.fromEntries([...ids].sort().map(id=>[id,summarize(new Set([...A].filter(k=>JSON.parse(k)[3]===id)),new Set([...B].filter(k=>JSON.parse(k)[3]===id)))]))};
}
const comparisons={};
for(const name of ['reverse','isolated','isolated-reverse','structures']){
 const p=read(name);comparisons[name]={...difference(baseline,p),ms:p.elapsedMs};
}
const iso=read('isolated'),isoRev=read('isolated-reverse');
const isolatedParity=difference(iso,isoRev);
assert.equal(isolatedParity.total.baselineOnly+isolatedParity.total.comparisonOnly,0,'Isolated request-order invariant failed');
const report={version:baseline.version,dimension:baseline.dimension,seed:baseline.seed,chunks:baseline.chunks.length,baselineMs:baseline.elapsedMs,counts:baseline.counts,comparisons,isolatedParity:isolatedParity.total};
fs.writeFileSync(dir+'/mode-report.json',JSON.stringify(report,null,2));
console.log('MODE_REPORT',JSON.stringify(report));
