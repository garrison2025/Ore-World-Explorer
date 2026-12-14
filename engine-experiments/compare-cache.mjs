import fs from 'node:fs';import assert from 'node:assert/strict';
const dir=process.argv[2];const read=k=>JSON.parse(fs.readFileSync(dir+'/'+k+'/prediction.json','utf8'));
const base=read('base');const rows=[];
const pointKeys=p=>p.points.map(JSON.stringify).sort();
const chunks=p=>Object.fromEntries(p.chunks.map(c=>[c.cx+','+c.cz,c.blockHash]));
for(const name of ['cached','reverse','small']){
 const p=read(name);
 for(const k of ['seed','dimension','version','range','structures','mode'])assert.equal(p[k],base[k]);
 assert.deepEqual(chunks(p),chunks(base),name+' full block state hash mismatch');
 assert.deepEqual(pointKeys(p),pointKeys(base),name+' ore coordinate mismatch');
 assert.ok(p.terrainCache.peakBytes<=p.terrainCache.budgetBytes);
 rows.push({name,ms:p.elapsedMs,rss:p.peakRssBytes,cache:p.terrainCache,oreDifferences:0,chunkHashDifferences:0});
}
assert.ok(rows[0].cache.hits>0,'cache not exercised');
const report={version:base.version,dimension:base.dimension,seed:base.seed,range:base.range,structures:base.structures,chunks:base.chunks.length,oreBlocks:base.oreBlocks,baselineMs:base.elapsedMs,baselineRss:base.peakRssBytes,rows};
fs.writeFileSync(dir+'/cache-report.json',JSON.stringify(report,null,2));console.log('CACHE_REPORT',JSON.stringify(report));
