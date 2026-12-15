import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
const base='http://127.0.0.1:8765';
const browser=await chromium.launch({executablePath:process.env.CHROME,headless:true,args:['--no-sandbox']});
try{
 const ctx=await browser.newContext({viewport:{width:1440,height:1000}}),page=await ctx.newPage(),external=[],errors=[];
 page.on('pageerror',e=>errors.push(e.message));ctx.on('request',r=>{if(!r.url().startsWith(base+'/'))external.push(r.url());});
 await ctx.route('**/*',r=>r.request().url().startsWith(base+'/')||r.request().url().startsWith('https://piston-data.mojang.com/v1/objects/')?r.continue():r.abort());
 const done=()=>page.waitForFunction(()=>document.getElementById('cancel').disabled,undefined,{timeout:90000});
 await page.goto(base+'/seed-map/');await page.locator('#radius').selectOption('0');
 assert.deepEqual(external,[]);assert.ok(await page.locator('#mapLoadOfficial').isVisible());
 await page.locator('#scan').click();await done();
 assert.match(await page.locator('#status').innerText(),/Verified local cache unavailable.*Load map with official data/);
 assert.ok(await page.locator('#mapEmpty').isVisible());assert.equal(await page.locator('#mapMeta').innerText(),'No computed data yet');assert.deepEqual(external,[]);
 await page.locator('#mapLoadOfficial').click();await done();assert.match(await page.locator('#status').innerText(),/^Complete/);
 assert.equal(await page.locator('#source').inputValue(),'cache-only');assert.ok(await page.locator('#mapEmpty').isHidden());assert.ok(external.length>0);
 const n=external.length;
 await page.locator('#regionRadius').selectOption('512');await page.locator('#regionLoad').click();await done();assert.match(await page.locator('#status').innerText(),/^Regional preview complete/);assert.equal(await page.locator('#regionSvg rect[data-sample]').count(),1089);
 await page.reload();await page.locator('#radius').selectOption('0');await page.locator('#scan').click();await done();assert.match(await page.locator('#status').innerText(),/^Complete/);assert.equal(external.length,n);
 assert.deepEqual(errors,[]);console.log('SEED_FIRST_USE_PASS',JSON.stringify({noExternalBeforeConsent:true,cacheMissRecovery:true,officialRequests:n,warmCacheNoExternal:true,regionSamples:1089,errorMapReset:true}));await ctx.close();
}finally{await browser.close();}
