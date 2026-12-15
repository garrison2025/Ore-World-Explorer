import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
const base=process.env.TEST_BASE||'http://127.0.0.1:8765';
const browser=await chromium.launch({executablePath:process.env.CHROME,headless:true,args:['--no-sandbox']});
try{for(const [name,width,height] of [['desktop',1440,1000],['mobile',390,844]]){
 const ctx=await browser.newContext({viewport:{width,height}}),page=await ctx.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
 const done=()=>page.waitForFunction(()=>document.getElementById('cancel').disabled,undefined,{timeout:90000});
 async function click(id){await page.locator(id).click();await done();}
 await page.goto(base+'/seed-map/');await page.locator('#dimension').selectOption('overworld');await page.locator('#radius').selectOption('0');await page.locator('#biomeSampling').selectOption('surface');await click('#scan');
 assert.match(await page.locator('#status').innerText(),/^Complete/);assert.match(await page.locator('#mapMeta').innerText(),/base terrain surface/);
 await page.locator('#regionRadius').selectOption('512');await click('#regionLoad');assert.match(await page.locator('#status').innerText(),/^Regional preview complete/);assert.match(await page.locator('#regionMeta').innerText(),/Base terrain surface/);assert.match(await page.locator('#regionSelection').innerText(),/Y -?\d+/);
 await page.locator('.share-disclosure summary').click();await page.locator('#createShare').click();const url=await page.locator('#shareUrl').inputValue();await page.goto(url);assert.equal(await page.locator('#biomeSampling').inputValue(),'surface');
 await page.locator('#dimension').selectOption('nether');assert.equal(await page.locator('#biomeSampling').inputValue(),'fixed');assert.ok(await page.locator('#biomeSampling').isDisabled());
 await page.goto(base+'/biome-finder/');await page.locator('#dimension').selectOption('overworld');await page.locator('#wideRadius').selectOption('128');await click('#wideSearch');assert.match(await page.locator('#status').innerText(),/^Wide search complete/);assert.match(await page.locator('#wideMeta').innerText(),/8 block spacing/);
 await page.locator('#biomeSampling').selectOption('surface');await click('#wideSearch');assert.match(await page.locator('#status').innerText(),/^Wide search complete/);assert.match(await page.locator('#wideMeta').innerText(),/base terrain surface/);
 assert.deepEqual(errors,[]);await page.screenshot({path:'site/results/atlas/surface-biome-'+name+'.png'});await ctx.close();
 console.log('V152_SURFACE_BROWSER_PASS',JSON.stringify({viewport:name,surfaceMap:true,surfaceRegion:true,surfaceShare:true,dimensionGuard:true,fineBiomeSearch:true,surfaceBiomeSearch:true}));
}}finally{await browser.close();}
