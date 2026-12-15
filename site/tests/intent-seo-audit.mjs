import fs from 'node:fs';import assert from 'node:assert/strict';import {tools} from '../src/lib/tools.ts';import {editorial} from '../src/lib/editorial.ts';
const audit=JSON.parse(fs.readFileSync(new URL('../data/keyword-intent-e49.json',import.meta.url),'utf8')),base=JSON.parse(fs.readFileSync(new URL('../data/keyword-audit.json',import.meta.url),'utf8'));
assert.equal(audit.sourceSha256,base.sourceSha256);assert.equal(audit.rows.length,149);assert.deepEqual(audit.rows.map(r=>r.row).sort((a,b)=>a-b),tools.flatMap(t=>t.sourceRows).sort((a,b)=>a-b));
const seen=new Set(),titles=new Set(),descs=new Set(),incoming=new Map(tools.map(t=>[t.slug,0])),counts={};
for(const row of audit.rows){assert.ok(!seen.has(row.keyword));seen.add(row.keyword);assert.ok(tools.find(t=>t.slug===row.route).sourceRows.includes(row.row));const c=counts[row.status]??={rows:0,volume:0,kd29Volume:0,kd29Cpc1Rows:0};c.rows++;c.volume+=row.volume;if(row.kd<=29){c.kd29Volume+=row.volume;if(row.cpc>=1)c.kd29Cpc1Rows++;}assert.equal(row.status==='excluded',Object.values(base.unsupportedWithinCore).flat().includes(row.row));}
assert.deepEqual(counts,audit.counts);assert.deepEqual(Object.fromEntries(Object.entries(counts).map(([k,v])=>[k,v.rows])),{matched:74,partial:32,excluded:36,ambiguous:7});
for(const t of tools){const rs=audit.rows.filter(r=>r.route===t.slug);assert.equal(rs.length,t.keywordRows);assert.equal(rs.reduce((s,r)=>s+r.volume,0),t.rawUSVolume);const e=editorial[t.slug];assert.ok(e.title.includes('Java')&&e.title.includes('for Minecraft')&&!e.title.startsWith('Minecraft'));assert.ok(!titles.has(e.title)&&!descs.has(e.description));titles.add(e.title);descs.add(e.description);assert.ok(e.related.length>=3);assert.equal(new Set(e.related).size,e.related.length);for(const s of e.related){assert.ok(s!==t.slug&&incoming.has(s));incoming.set(s,incoming.get(s)+1);}const html=fs.readFileSync(new URL('../dist/'+t.slug+'/index.html',import.meta.url),'utf8');assert.match(html,/noindex,nofollow/);assert.ok(html.includes(e.title));assert.ok(html.includes(e.question));assert.ok(html.includes('id="tool-guide"'));assert.ok(html.includes('property="og:title"'));assert.ok(html.includes('<title>'+e.title+' | Ore &amp; World Explorer</title>')||html.includes('<title>'+e.title+' | Ore &#38; World Explorer</title>')||html.includes('<title>'+e.title+' | Ore & World Explorer</title>'),t.slug+' keyword-first title');assert.ok(html.includes('Not approved by or associated with Mojang or Microsoft.'));for(const s of e.related)assert.ok(html.includes('href="/'+s+'/"'));assert.ok(html.includes('application/ld+json'),'factual page and tool schema missing');}
const home=fs.readFileSync(new URL('../dist/index.html',import.meta.url),'utf8');assert.match(home,/<title>Java Exploration Tools for Minecraft \| Ore (?:&amp;|&#38;|&) World Explorer<\/title>/);assert.ok(home.includes('Not approved by or associated with Mojang or Microsoft.'));for(const t of tools)assert.ok(home.includes('href="/'+t.slug+'/"'));const links=tools.reduce((s,t)=>s+editorial[t.slug].related.length,0);
console.log('E49_INTENT_SEO_PASS',JSON.stringify({rows:149,counts,uniqueTitles:titles.size,uniqueDescriptions:descs.size,toolGuides:18,relatedLinks:links,homeLinks:18,noindex:true,independentTop10Serp:false}));

const supplemental=JSON.parse(fs.readFileSync(new URL('../data/keyword-targets-2026-12-15.json',import.meta.url),'utf8'));
assert.equal(supplemental.rows.length,3);
assert.equal(new Set(supplemental.rows.map(r=>r.row)).size,3);
for(const r of supplemental.rows){
 assert.ok(!audit.rows.some(x=>x.row===r.row),'Supplemental row must not double count historic core');
 assert.ok(tools.some(t=>t.slug===r.route));
 assert.ok(r.kd<=29&&r.cpc>=1);
 const e=editorial[r.route],html=fs.readFileSync(new URL('../dist/'+r.route+'/index.html',import.meta.url),'utf8');
 assert.ok(e.title.toLowerCase().includes(r.keyword),r.keyword+' title');
 assert.ok(e.description.toLowerCase().includes(r.keyword),r.keyword+' description');
 assert.ok(e.workflow.toLowerCase().includes(r.keyword),r.keyword+' visible workflow');
 if(r.keyword==='ore map'){
  assert.match(html,/<h2[^>]*>[^]*?Interactive Ore Map<\/h2>/);
  assert.match(e.meaning,/not a continuous world map or a live X-ray view/);
  assert.ok(!fs.existsSync(new URL('../dist/ore-map/index.html',import.meta.url)),'No duplicate route');
 }else assert.ok(tools.find(t=>t.slug===r.route).title.toLowerCase()===r.keyword);
}
const prim=supplemental.rows.filter(r=>r.priority==='primary'),eligible=audit.rows.filter(r=>r.status==='matched'&&r.kd<=29&&r.cpc>=1);
assert.deepEqual(supplemental.totals,{primaryTargetRows:counts.matched.rows+prim.length,primaryRawUSVolume:counts.matched.volume+prim.reduce((s,r)=>s+r.volume,0),kd29RawUSVolume:counts.matched.kd29Volume+prim.reduce((s,r)=>s+r.volume,0),kd29Cpc1Rows:eligible.length+prim.length,kd29Cpc1RawUSVolume:[...eligible,...prim].reduce((s,r)=>s+r.volume,0)});
console.log('VALIDATED_CORE_TARGETS_PASS',JSON.stringify({targets:supplemental.rows.length,pages:2,secondaryOreMap:true,...supplemental.totals,previewNoindex:true}));
