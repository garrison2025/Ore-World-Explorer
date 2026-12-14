import {chromium} from 'playwright-core';import assert from 'node:assert/strict';import fs from 'node:fs';
const browser=await chromium.launch({executablePath:process.env.CHROME,headless:true,args:['--no-sandbox']});
try{
 const context=await browser.newContext({viewport:{width:1280,height:900},acceptDownloads:true});const page=await context.newPage();const errors=[],external=[];page.on('pageerror',e=>errors.push(e.message));context.on('request',r=>{if(!r.url().startsWith('http://127.0.0.1:8765/'))external.push(r.url());});await context.route('**/*',r=>r.request().url().startsWith('http://127.0.0.1:8765/')?r.continue():r.abort());
 const base='http://127.0.0.1:8765',results=[];
 const profile=async(x,z,seed='0')=>{await page.locator('#seed').fill(seed);await page.locator('#x').fill(String(x));await page.locator('#z').fill(String(z));await page.locator('#z').press('Tab');};
 const run=async(radius)=>{await page.locator('#wideRadius').selectOption(String(radius));await page.locator('#wideSearch').click();await page.waitForFunction(()=>/^Wide search (complete|failed)/.test(document.getElementById('status').textContent),{},{timeout:120000}).catch(async e=>{console.log('E46_TIMEOUT',page.url(),await page.locator('#status').innerText());throw e;});const status=await page.locator('#status').innerText();console.log('E46_CASE_STATUS',page.url(),status);assert.match(status,/^Wide search complete/,page.url());const [dl]=await Promise.all([page.waitForEvent('download'),page.locator('#wideExport').click()]);const d=JSON.parse(fs.readFileSync(await dl.path(),'utf8'));console.log('E46_CASE_RESULT',JSON.stringify({url:page.url(),kind:d.wide.kind,target:d.wide.target,checked:d.wide.checked,generated:d.wide.generated,elapsed:d.elapsedMs,rows:d.wide.rows.length}));return d;};
 await page.goto(base+'/woodland-mansion-finder/');await profile(0,0);await page.locator('#source').selectOption('local');await page.locator('#jar').setInputFiles(process.env.JAR_PATH);
 let d=await run(8192);assert.equal(d.wide.target,'woodland_mansion');let expected=d.wide.rows.find(r=>r.cx===-221&&r.cz===-52);assert.ok(expected);assert.equal(expected.pieceCount,531);assert.ok(d.wide.rows.every((r,i)=>!i||r.distance>=d.wide.rows[i-1].distance));results.push({family:d.wide.target,checked:d.wide.checked,generated:d.wide.generated,elapsed:d.elapsedMs,match:true});await page.screenshot({path:'site/results/wide-mansion.png',fullPage:true});
 // E44 selected positive targets, search origin offset beyond the maximum local radius.
 for(const [slug,cx,cz,count] of [['ancient-city-finder',50,79,90],['stronghold-finder',-87,71,142],['mineshaft-finder',-13,-7,148],['pillager-outpost-finder',36,103,11],['ruined-portal-finder',20,9,1],['end-city-finder',-76,-37,19]]){
  await page.goto(base+'/'+slug+'/');await profile(cx*16+8+160,cz*16+8);d=await run(512);expected=d.wide.rows.find(r=>r.cx===cx&&r.cz===cz);assert.ok(expected,slug+' '+JSON.stringify(d.wide));assert.equal(expected.pieceCount,count,slug);results.push({family:d.wide.target,checked:d.wide.checked,generated:d.wide.generated,elapsed:d.elapsedMs,match:true});
 }
 for(const [slug,cx,cz,count,seed] of [['village-finder',38,45,74,'0'],['nether-fortress-finder',15,2,129,'0'],['trial-chamber-finder',3,13,249,'123456789'],['bastion-finder',20,1,86,'123456789']]){
  await page.goto(base+'/'+slug+'/');await profile(cx*16+8+160,cz*16+8,seed);d=await run(512);expected=d.wide.rows.find(r=>r.cx===cx&&r.cz===cz);assert.ok(expected,slug+' '+JSON.stringify(d.wide));assert.equal(expected.pieceCount,count,slug);results.push({family:d.wide.target,checked:d.wide.checked,generated:d.wide.generated,elapsed:d.elapsedMs,match:true});
 }
 await page.goto(base+'/seed-map/');await profile(0,0);await page.locator('#radius').selectOption('4');await page.locator('#scan').click();
 const complete=async()=>{await page.waitForFunction(()=>document.getElementById('status').textContent.startsWith('Complete ·'),{},{timeout:120000});};
 await complete();assert.match(await page.locator('#status').innerText(),/map cache 0\/81 chunks/);
 await page.locator('#mode').selectOption('biome');
 const getLocal=async()=>{const [dl]=await Promise.all([page.waitForEvent('download'),page.locator('#exportJson').click()]);return JSON.parse(fs.readFileSync(await dl.path(),'utf8'));};
 const first=await getLocal();assert.equal(first.rows.length,1296);
 await page.locator('[data-pan="1,0"]').click();await complete();assert.match(await page.locator('#status').innerText(),/map cache 72\/81 chunks/);
 const second=await getLocal();const lookup=new Map(first.rows.map(v=>[v.x+','+v.z,v.title]));const overlap=second.rows.filter(v=>lookup.has(v.x+','+v.z));assert.equal(overlap.length,1152);assert.ok(overlap.every(v=>lookup.get(v.x+','+v.z)===v.title));
 await page.locator('#slice').fill('65');await page.locator('#slice').press('Tab');await page.locator('#scan').click();await complete();assert.match(await page.locator('#status').innerText(),/map cache 0\/81 chunks/);
 await page.screenshot({path:'site/results/map-cache.png',fullPage:true});
 await page.goto(base+'/biome-finder/');await profile(0,0);await page.locator('#wideBiome').fill('plains');d=await run(512);assert.equal(d.wide.step,32);assert.ok(d.wide.checked>700);assert.ok(d.wide.rows.every(r=>r.id==='minecraft:plains'&&r.y===64));results.push({family:'biome:plains',checked:d.wide.checked,matches:d.wide.matched,elapsed:d.elapsedMs});
 // Cancel before results return, then ensure next search can finish.
 await page.locator('#wideSearch').click();await page.locator('#cancel').click();assert.match(await page.locator('#status').innerText(),/Cancelled/);assert.ok(await page.locator('#wideExport').isDisabled());
 d=await run(512);assert.ok(d.wide.checked>700);await page.setViewportSize({width:390,height:844});assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));await page.screenshot({path:'site/results/wide-biome-mobile.png',fullPage:true});
 await page.goto(base+'/structure-finder/');await page.locator('#dimension').selectOption('nether');assert.equal(await page.locator('#wideTarget option').count(),3);await page.locator('#dimension').selectOption('end');assert.equal(await page.locator('#wideTarget').inputValue(),'end_city');
 assert.deepEqual(errors,[]);assert.deepEqual(external,[]);console.log('E46_WIDE_BROWSER_PASS',JSON.stringify({results,mapCache:{chunks:81,panHits:72,overlapSamples:1152,heightIsolation:true},cancelRecovery:true,dimensionTargets:true,mobileViewport:true,externalRequests:0}));
}finally{await browser.close();}
