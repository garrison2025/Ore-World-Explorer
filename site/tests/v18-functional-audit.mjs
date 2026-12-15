import assert from 'node:assert/strict';
import fs from 'node:fs';
import {chromium} from 'playwright-core';
import {tools} from '../src/lib/tools.ts';
const base=process.env.TEST_BASE||'http://127.0.0.1:8765',versions=['1.21.11','26.3','26.4'];
const known=[
 ['woodland-mansion-finder',-221,-52,531,'0',8192],
 ['ancient-city-finder',50,79,90,'0',512],
 ['stronghold-finder',-87,71,142,'0',512],
 ['mineshaft-finder',-13,-7,148,'0',512],
 ['pillager-outpost-finder',36,103,11,'0',512],
 ['ruined-portal-finder',20,9,1,'0',512],
 ['end-city-finder',-76,-37,19,'0',512],
 ['village-finder',38,45,74,'0',512],
 ['nether-fortress-finder',15,2,129,'0',512],
 ['trial-chamber-finder',3,13,249,'123456789',512],
 ['bastion-finder',20,1,86,'123456789',512]
];
const browser=await chromium.launch({executablePath:process.env.CHROME,headless:true,args:['--no-sandbox']});
const report={revision:'atlas-v18.1.1',base,route:[],reference:[],edge:[],errors:[],unexpected:[],requests:{}};
const record=async(group,label,fn)=>{const start=Date.now();let data;try{data=await fn();report[group].push({label,pass:true,ms:Date.now()-start,...data});}catch(e){report[group].push({label,pass:false,ms:Date.now()-start,error:String(e.message).slice(0,1000)});}console.log('AUDIT_CASE',JSON.stringify({group,...report[group].at(-1)}));};
try{
 for(const version of versions){
  const ctx=await browser.newContext({viewport:{width:1440,height:1000},acceptDownloads:true});
  const page=await ctx.newPage();page.setDefaultTimeout(12000);
  page.on('pageerror',e=>report.errors.push({version,url:page.url(),message:e.message}));
  ctx.on('request',r=>{const url=r.url();if(url.startsWith('https://piston-data.mojang.com/v1/objects/'))report.requests[version]=(report.requests[version]||0)+1;else if(!url.startsWith(base+'/')&&!url.startsWith('blob:'))report.unexpected.push(url);});
  const go=async slug=>{const r=await page.goto(base+'/'+slug+'/');assert.equal(r.status(),200);assert.equal(await page.locator('meta[name=ui-revision]').getAttribute('content'),report.revision);if(slug!=='slime-chunk-finder'){await page.locator('#version').selectOption(version);await page.locator('#radius').selectOption('0');}};
  const done=async(id='#scan',prefix='Complete')=>{await page.locator(id).click();await page.waitForFunction(()=>document.getElementById('cancel').disabled,undefined,{timeout:90000});const status=await page.locator('#status').innerText();assert.ok(status.startsWith(prefix),status);return status;};
  const get=async id=>{const [d]=await Promise.all([page.waitForEvent('download'),page.locator('#'+id).click()]);return JSON.parse(fs.readFileSync(await d.path(),'utf8'));};
  const profile=async(x,z,seed)=>{await page.locator('#seed').fill(seed);await page.locator('#x').fill(String(x));await page.locator('#z').fill(String(z));await page.locator('#z').press('Tab');};
  for(const t of tools){
   await record('route',version+'/'+t.slug,async()=>{
    await go(t.slug);
    if(t.kind==='formula'){await page.locator('#slimeForm button[type=submit]').click();assert.match(await page.locator('#slimeStatus').innerText(),/^16 slime chunks \/ 225 checked$/);return {formulaVersionIndependent:true};}
    const status=await done();const meta=await page.locator('#mapMeta').innerText();assert.ok(meta.includes(version),meta);assert.ok(await page.locator('#exportPng').isEnabled());assert.ok(await page.locator('#mapEmpty').isHidden());const count=await page.locator('#list .result').count();return {status,visibleRows:count};
   });
  }
  for(const [slug,cx,cz,pieces,seed,radius] of known)await record('reference',version+'/'+slug,async()=>{
   await go(slug);await profile(radius===8192?0:cx*16+168,radius===8192?0:cz*16+8,seed);await page.locator('#wideRadius').selectOption(String(radius));await done('#wideSearch','Wide search complete');const d=await get('wideExport');assert.equal(d.version,version);const match=d.wide.rows.find(v=>v.cx===cx&&v.cz===cz);assert.ok(match,'Known start missing');assert.equal(match.pieceCount,pieces);return {cx,cz,pieces,checked:d.wide.checked};
  });
  if(version==='26.4'){
   await record('edge','surface result semantics',async()=>{await go('seed-map');await page.locator('#biomeSampling').selectOption('surface');await done();await page.locator('#list .result').first().click();const text=await page.locator('#selected').innerText();assert.match(text,/surface/i,'Selected surface sample not labelled as surface: '+text);const d=await get('exportJson');assert.equal(d.biomeSampling,'base-terrain-surface');assert.equal(d.biomeY,null);assert.ok(d.rows.every(r=>/surface/i.test(r.note)),'JSON row notes mislabel surface sampling');return {text};});
   await record('edge','height filter invalidates generated share',async()=>{await go('diamond-finder');await done();await page.locator('.share-disclosure summary').click();await page.locator('#createShare').click();const old=await page.locator('#shareUrl').inputValue();assert.ok(old.includes('prefs='));await page.locator('#applyBest').click();const visible=await page.locator('#shareUrl').isVisible(),after=await page.locator('#shareUrl').inputValue();assert.ok(!visible||after!==old,'Old share link remains after applying densest height band');await page.locator('#createShare').click();const fresh=await page.locator('#shareUrl').inputValue();assert.notEqual(fresh,old);await page.locator('#density').scrollIntoViewIfNeeded();const box=await page.locator('#density').boundingBox();await page.locator('#density').click({position:{x:box.width*.55,y:box.height*.45}});assert.ok(await page.locator('#shareUrl').isHidden(),'Density click must clear share output');return {visible};});
   await record('edge','zero-padded signed seed share parity',async()=>{await go('diamond-finder');await profile(840,1624,'000000000000000000000');await done();await page.locator('.share-disclosure summary').click();await page.locator('#createShare').click();const result=await page.locator('#shareStatus').innerText();assert.ok(await page.locator('#shareUrl').isVisible(),'Scan accepts seed, share rejects: '+result);const url=await page.locator('#shareUrl').inputValue();assert.equal(new URLSearchParams(new URL(url).hash.slice(1)).get('seed'),'0');await page.goto(url);assert.equal(await page.locator('#seed').inputValue(),'0');return {result};});
   await record('edge','non-ore section click preserves result mode',async()=>{await go('diamond-finder');await done();await page.locator('#mode').selectOption('cluster');await page.locator('.share-disclosure summary').click();await page.locator('#createShare').click();const old=await page.locator('#shareUrl').inputValue();await page.locator('#section').scrollIntoViewIfNeeded();const b=await page.locator('#section').boundingBox();await page.locator('#section').click({position:{x:38,y:18}});assert.match(await page.locator('#sectionHover').innerText(),/Not an ore result/);assert.equal(await page.locator('#mode').inputValue(),'cluster');assert.equal(await page.locator('body').getAttribute('data-result-mode'),'cluster');assert.equal(await page.locator('#shareUrl').inputValue(),old);return {mode:'cluster'};});
   await record('edge','invalid out-of-range seed blocked',async()=>{await go('seed-map');await page.locator('#seed').fill('9223372036854775808');await page.locator('#scan').click();assert.match(await page.locator('#status').innerText(),/signed 64-bit/);assert.ok(await page.locator('#exportPng').isDisabled());});
   await record('edge','negative extreme seed formula and bounds',async()=>{await go('slime-chunk-finder');await page.locator('#slimeSeed').fill('-9223372036854775808');await page.locator('#slimeX').fill('-29999000');await page.locator('#slimeZ').fill('29999000');await page.locator('#slimeRadius').selectOption('15');await page.locator('#slimeForm button[type=submit]').click();assert.match(await page.locator('#slimeStatus').innerText(),/961 checked$/);return {status:await page.locator('#slimeStatus').innerText()};});
   await record('edge','end and nether surface disabled',async()=>{await go('seed-map');for(const d of ['nether','end']){await page.locator('#dimension').selectOption(d);assert.ok(await page.locator('#biomeSampling').isDisabled());assert.equal(await page.locator('#biomeSampling').inputValue(),'fixed');await done();assert.match(await page.locator('#mapMeta').innerText(),new RegExp(d,'i'));}});
   await record('edge','fresh offline failure recovers',async()=>{const c=await browser.newContext(),p=await c.newPage();try{await c.route('https://piston-data.mojang.com/**',r=>r.abort());await p.goto(base+'/diamond-finder/');await p.locator('#radius').selectOption('0');await p.locator('#scan').click();await p.waitForFunction(()=>document.getElementById('cancel').disabled,undefined,{timeout:90000});const s=await p.locator('#status').innerText();assert.match(s,/Scan failed/);assert.ok(await p.locator('.map-data-settings').getAttribute('open')!==null);assert.ok(await p.locator('#exportPng').isDisabled());await c.unroute('https://piston-data.mojang.com/**');await p.locator('#scan').click();await p.waitForFunction(()=>document.getElementById('cancel').disabled,undefined,{timeout:90000});assert.match(await p.locator('#status').innerText(),/^Complete/);return {failure:s};}finally{await c.close();}});
  }
  await ctx.close();
 }
}finally{await browser.close();fs.mkdirSync('site/results/functional-audit',{recursive:true});fs.writeFileSync('site/results/functional-audit/report.json',JSON.stringify(report,null,2));const totals=Object.fromEntries(['route','reference','edge'].map(k=>[k,{total:report[k].length,passed:report[k].filter(v=>v.pass).length,failed:report[k].filter(v=>!v.pass).length}]));console.log('V18_FUNCTIONAL_AUDIT',JSON.stringify({...totals,errors:report.errors,unexpected:report.unexpected,requests:report.requests}));}

assert.equal(report.route.length,54);assert.equal(report.reference.length,33);assert.equal(report.edge.length,8);assert.deepEqual(report.errors,[]);assert.deepEqual(report.unexpected,[]);assert.deepEqual([...report.route,...report.reference,...report.edge].filter(v=>!v.pass),[],'Functional cases must all pass');
