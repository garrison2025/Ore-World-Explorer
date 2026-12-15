import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
const base=process.env.TEST_BASE||'http://127.0.0.1:8765';
const browser=await chromium.launch({executablePath:process.env.CHROME,headless:true,args:['--no-sandbox']});
try{
 for(const [name,width,height] of [['desktop',1440,1000],['mobile',390,844]]){
 const ctx=await browser.newContext({viewport:{width,height}}),page=await ctx.newPage(),external=[],errors=[];
 page.on('pageerror',e=>errors.push(e.message));ctx.on('request',r=>{if(!r.url().startsWith(base+'/'))external.push(r.url());});
 await ctx.route('**/*',r=>r.request().url().startsWith(base+'/')||r.request().url().startsWith('https://piston-data.mojang.com/v1/objects/')?r.continue():r.abort());
 const done=()=>page.waitForFunction(()=>document.getElementById('cancel').disabled,undefined,{timeout:90000});
 await page.goto(base+'/seed-map/');await page.locator('#radius').selectOption('0');
 assert.deepEqual(external,[]);assert.equal(await page.locator('#scan').innerText(),'Load map');assert.equal(await page.locator('#source').inputValue(),'official');assert.ok(await page.locator('#source').isHidden());assert.equal(await page.locator('#choose-cache,#choose-official,#mapLoadOfficial').count(),0);
 await page.locator('#scan').click();await done();assert.match(await page.locator('#status').innerText(),/^Complete/);
 assert.equal(await page.locator('#source').inputValue(),'official');assert.ok(await page.locator('#mapEmpty').isHidden());assert.ok(external.length>0);
 const n=external.length;
 await page.locator('#regionRadius').selectOption('512');await page.locator('#regionLoad').click();await done();assert.match(await page.locator('#status').innerText(),/^Regional preview complete/);assert.equal(await page.locator('#regionSvg rect[data-sample]').count(),1089);
 await page.reload();await page.locator('#radius').selectOption('0');await page.locator('#scan').click();await done();assert.match(await page.locator('#status').innerText(),/^Complete/);assert.equal(external.length,n);
 await page.locator('.map-data-settings summary').click();await page.locator('#source').selectOption('cache-only');await page.locator('#scan').click();await done();assert.match(await page.locator('#status').innerText(),/^Complete/);assert.equal(external.length,n);
 // Changing version to a not-yet-cached one in explicit offline mode must fail without a network request.
 await page.locator('#version').selectOption('26.3');await page.locator('#scan').click();await done();
 assert.match(await page.locator('#status').innerText(),/Verified local cache unavailable.*Advanced data settings/);assert.ok(await page.locator('#source').isVisible());assert.ok(await page.locator('#mapEmpty').isVisible());assert.equal(await page.locator('#mapMeta').innerText(),'No computed data yet');assert.equal(external.length,n);
 await page.locator('#source').selectOption('official');await page.locator('#scan').click();await done();assert.match(await page.locator('#status').innerText(),/^Complete/);assert.ok(external.length>n);assert.deepEqual(errors,[]);
 console.log('SEED_V144_PASS',JSON.stringify({viewport:name,noExternalOnOpen:true,oneClick:true,warmCache:true,offlineMode:true,versionRecovery:true,regionSamples:1089,firstRequests:n,errors:0}));await ctx.close();
 }
}finally{await browser.close();}
