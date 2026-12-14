import fs from 'node:fs';
import assert from 'node:assert/strict';
import {slimeChunk,slimeGrid} from '../engine-experiments/slime-chunk.mjs';
const [dir,mode]=process.argv.slice(2);
if(mode==='input'){
 const rows=[];const seeds=['0','1','-1','123456789','-4172144997902289642','9223372036854775807','-9223372036854775808'];
 const edges=[-1875000,-65537,-46341,-46340,-1,0,1,46340,46341,65537,1875000];
 for(const s of seeds){
  for(let x=-8;x<=8;x++)for(let z=-8;z<=8;z++)rows.push([s,x,z]);
  for(const x of edges)for(const z of edges)rows.push([s,x,z]);
 }
 fs.writeFileSync(dir+'/slime-input.tsv',rows.map(r=>r.join('\t')).join('\n')+'\n');
}else{
 const input=fs.readFileSync(dir+'/slime-input.tsv','utf8').trim().split('\n');
 const actual=fs.readFileSync(dir+'/slime-official.tsv','utf8').trim().split('\n');
 assert.equal(input.length,actual.length);
 let matches=0,positive=0;
 for(let i=0;i<input.length;i++){
  const [seed,x,z,truth]=actual[i].split('\t');
  assert.equal([seed,x,z].join('\t'),input[i]);assert.ok(['true','false'].includes(truth));
  const got=slimeChunk(seed,Number(x),Number(z));if(got===(truth==='true'))matches++;
  positive+=Number(got);
 }
 assert.equal(matches,input.length);
 assert.equal(slimeGrid('0',[-2,-2,2,2]).length,25);
 assert.throws(()=>slimeChunk('9223372036854775808',0,0));
 console.log('SLIME_COMPARE',JSON.stringify({version:process.env.VERSION,queries:input.length,matches,positive,scope:'official RNG method only; no live mob spawning guarantee'}));
}
