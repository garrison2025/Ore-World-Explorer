import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
const versions=['1.21.11','26.3','26.4'];
const base='http://127.0.0.1:8765',pins=new Map(versions.map(v=>[v,JSON.parse(fs.readFileSync('site/dist/pins/'+v+'.json','utf8'))]));
const urls=new Map(versions.map(v=>['https://piston-data.mojang.com/v1/objects/'+pins.get(v).sha1+'/client.jar',v]));
const browser=await chromium.launch({executablePath:process.env.CHROME,headless:true,args:['--no-sandbox']});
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
const digest=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
try{
 const context=await browser.newContext({viewport:{width:1280,height:900},acceptDownloads:true});
 const page=await context.newPage(),requests=[],responses=[],unexpected=[],errors=[],summary=[];
 page.on('pageerror',e=>errors.push(e.message));
 context.on('request',r=>{if(urls.has(r.url()))requests.push({version:urls.get(r.url()),range:r.headers().range,method:r.method(),referer:r.headers().referer??null});else if(!r.url().startsWith(base+'/'))unexpected.push(r.url());});
 context.on('response',r=>{if(urls.has(r.url()))responses.push({version:urls.get(r.url()),status:r.status(),length:Number(r.headers()['content-length']??0)});});
 let allowOfficial=false;
 await context.route('**/*',r=>r.request().url().startsWith(base+'/')||(allowOfficial&&urls.has(r.request().url()))?r.continue():r.abort());
 const at=async(slug,v)=>{await page.goto(base+'/'+slug+'/');await page.locator('#version').selectOption(v);assert.equal(await page.locator('#version').inputValue(),v);};
 const profile=async(x,z,seed='0')=>{await page.locator('#seed').fill(seed);await page.locator('#x').fill(String(x));await page.locator('#z').fill(String(z));await page.locator('#z').press('Tab');};
 const prep=async()=>{await page.locator('#prepare-data').click();await page.waitForFunction(()=>/^(Data ready|Preparation failed|Data verified,)/.test(document.getElementById('setup-result').textContent),{},{timeout:120000});return await page.locator('#setup-result').innerText();};
 const done=async(wide=false)=>{await page.waitForFunction(wide=> (wide?/^Wide search (complete|failed)/:/^(Complete ·|Scan failed)/).test(document.getElementById('status').textContent),wide,{timeout:120000});const s=await page.locator('#status').innerText();assert.match(s,wide?/^Wide search complete/:/^Complete ·/,page.url());};
 const get=async(id)=>{const [d]=await Promise.all([page.waitForEvent('download'),page.locator('#'+id).click()]);return JSON.parse(fs.readFileSync(await d.path(),'utf8'));};
 const localScan=async()=>{await page.locator('#scan').click();await done();return get('exportJson');};
 const wideScan=async(radius)=>{await page.locator('#wideRadius').selectOption(String(radius));await page.locator('#wideSearch').click();await done(true);return get('wideExport');};
 for(const v of versions){
  const pin=pins.get(v),n=requests.length,rt=Date.now(),routes=new Set();
  await at('diamond-finder',v);await page.locator('#choose-cache').click();assert.match(await prep(),/Verified local cache unavailable/,'cross-version cache must not be reused');
  await page.locator('#choose-official').click();assert.equal(requests.length,n);allowOfficial=true;const ready=await prep();allowOfficial=false;
  console.log('E51_PREP_RESULT',JSON.stringify({version:v,ready,requests:requests.length-n}));assert.match(ready,/^Data ready/);
  const rq=requests.slice(n),rs=responses.filter(x=>x.version===v);assert.ok(rq.length>0&&rq.every(r=>r.version===v&&r.method==='GET'&&/^bytes=\d+-\d+$/.test(r.range)&&r.referer===null));assert.equal(rs.length,rq.length);assert.ok(rs.every(r=>r.status===206));
  const nReady=requests.length,prepWallMs=Date.now()-rt;assert.equal(await page.locator('#source').inputValue(),'cache-only');
  await page.locator('#choose-cache').click();assert.match(await prep(),/^Data ready/);
  // Cross-version rejection uses a real but wrong-version official JAR, not merely a malformed blob.
  const wrong=versions[(versions.indexOf(v)+1)%versions.length];
  await page.locator('#source').selectOption('local');await page.locator('#jar').setInputFiles(process.env.GAME_DIR+'/game-'+wrong+'/client.jar');assert.match(await prep(),/does not match selected official version/);
  await page.locator('#choose-cache').click();assert.match(await prep(),/^Data ready/);
  const ore=[];
  for(const slug of ['diamond-finder','ore-finder','ancient-debris-finder']){
   await at(slug,v);await page.locator('#radius').selectOption('1');await page.locator('#mode').selectOption('ore');
   if(slug==='ancient-debris-finder')await profile(320,24,'123456789');
   const data=await localScan();assert.equal(data.version,v);assert.equal(data.dataHash,pin.inventoryHash);assert.ok(data.rows.length>0,slug+' must have positive rows');
   const exposure=await get('exposureExport'),section=await get('sectionExport');assert.ok(exposure.points.length>0&&section.sections.length>0);assert.equal(exposure.version,v);assert.equal(section.version,v);
   const cachedHash=digest([data.rows,exposure.points,section.sections]);
   await page.locator('#source').selectOption('local');await page.locator('#jar').setInputFiles(process.env.GAME_DIR+'/game-'+v+'/client.jar');
   const local=await localScan(),le=await get('exposureExport'),ls=await get('sectionExport');
   assert.equal(digest([local.rows,le.points,ls.sections]),cachedHash,slug+' local file vs verified cache mismatch');
   routes.add(slug);ore.push({slug,rows:data.rows.length,exposurePoints:exposure.points.length,sectionChunks:section.sections.length,hash:cachedHash,parity:true});
   console.log('E51_ORE_CASE',JSON.stringify({version:v,...ore.at(-1)}));
  }
  const starts=[];
  for(const [slug,cx,cz,pieces,seed,radius] of known){
   await at(slug,v);await profile(radius===8192?0:cx*16+168,radius===8192?0:cz*16+8,seed);const d=await wideScan(radius);
   assert.equal(d.version,v);const match=d.wide.rows.find(r=>r.cx===cx&&r.cz===cz);assert.ok(match,slug+' missing official start');assert.equal(match.pieceCount,pieces,slug);assert.ok(d.wide.rows.every((r,i)=>!i||r.distance>=d.wide.rows[i-1].distance));
   routes.add(slug);starts.push({slug,cx,cz,pieces,checked:d.wide.checked,generated:d.wide.generated,ms:d.elapsedMs});
   console.log('E51_START_CASE',JSON.stringify({version:v,...starts.at(-1)}));
  }
  await at('structure-finder',v);await profile(50*16+168,79*16+8);await page.locator('#wideTarget').selectOption('ancient_city');const generic=await wideScan(512);assert.ok(generic.wide.rows.some(r=>r.cx===50&&r.cz===79&&r.pieceCount===90));routes.add('structure-finder');
  await at('seed-map',v);await profile(0,0);await page.locator('#radius').selectOption('4');await page.locator('#mode').selectOption('biome');
  const map=await localScan();assert.equal(map.rows.length,1296);assert.equal(map.dataHash,pin.inventoryHash);assert.equal(map.version,v);
  await page.locator('[data-pan="1,0"]').click();await done();const shifted=await get('exportJson');const lookup=new Map(map.rows.map(r=>[r.x+','+r.z,r.title]));const common=shifted.rows.filter(r=>lookup.has(r.x+','+r.z));assert.equal(common.length,1152);assert.ok(common.every(r=>lookup.get(r.x+','+r.z)===r.title));assert.match(await page.locator('#status').innerText(),/map cache 72\/81 chunks/);routes.add('seed-map');
  const sample=map.rows[0];await at('biome-finder',v);await profile(sample.x,sample.z);await page.locator('#wideBiome').fill(sample.title.toLowerCase().replaceAll(' ','_'));const biome=await wideScan(512);assert.equal(biome.version,v);assert.ok(biome.wide.rows.some(r=>r.x===sample.x&&r.z===sample.z&&r.y===64));routes.add('biome-finder');
  await page.goto(base+'/slime-chunk-finder/');await page.locator('#slimeSeed').fill('0');await page.getByRole('button',{name:'Find slime chunks'}).click();assert.match(await page.locator('#slimeStatus').innerText(),/slime chunks/);routes.add('slime-chunk-finder');
  assert.equal(routes.size,18);assert.equal(requests.length,nReady,'unexpected official request after prepare');
  const row={version:v,entries:Object.keys(pin.files).length,uncompressedBytes:Object.values(pin.files).reduce((s,x)=>s+x.size,0),rangeRequests:rq.length,rangeResponseBytes:rs.reduce((s,x)=>s+x.length,0),prepWallMs,wrongVersionJarRejected:true,ore,starts,mapSamples:map.rows.length,overlap:common.length,biomeParity:true,genericStructure:true,slimeFormula:true,routes:routes.size,postPrepareRequests:requests.length-nReady};
  summary.push(row);console.log('E51_VERSION_PASS',JSON.stringify(row));
 }
 assert.deepEqual(unexpected,[]);assert.deepEqual(errors,[]);
 console.log('E51_MULTI_VERSION_PASS',JSON.stringify({versions:summary.map(({version,entries,rangeRequests,rangeResponseBytes,prepWallMs,routes,overlap})=>({version,entries,rangeRequests,rangeResponseBytes,prepWallMs,routes,overlap})),routeVersionChecks:54,selectedOfficialStartMatches:33,oreFileCachePairs:9,unrelatedExternalRequests:0,commercialPermission:false}));
}finally{await browser.close();}
