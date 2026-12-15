import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const base=process.env.TEST_BASE||'http://127.0.0.1:8765';
const browser=await chromium.launch({executablePath:process.env.CHROME,headless:true,args:['--no-sandbox']});
try{
 for(const [name,width,height] of [['desktop',1440,1000],['mobile',390,844]]){
 const ctx=await browser.newContext({viewport:{width,height},acceptDownloads:true}),page=await ctx.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
 const done=()=>page.waitForFunction(()=>document.getElementById('cancel').disabled,undefined,{timeout:90000});
 const scale=()=>page.locator('#mapScale').count().then(()=>page.evaluate(()=>parseFloat(document.getElementById('mapScaleLine').style.width)/parseFloat(document.getElementById('mapScaleLabel').textContent)));
 const center=async()=>{const s=await page.locator('#mapCenter').innerText(),a=s.match(/X (-?\d+) \/ Z (-?\d+)/);assert.ok(a,s);return [Number(a[1]),Number(a[2])];};
 await page.goto(base+'/seed-map/');await page.locator('#seed').fill('0');await page.locator('#x').fill('-17');await page.locator('#z').fill('-5');await page.locator('#liveMap').check();await page.locator('#scan').click();await done();assert.match(await page.locator('#status').innerText(),/^Complete/);assert.ok(await page.locator('#mapHud').isVisible());
 const map=page.locator('#map');await map.scrollIntoViewIfNeeded();let box=await map.boundingBox();
 await page.mouse.move(box.x+box.width/2,box.y+box.height/2);assert.match(await page.locator('#mapInspect').innerText(),/^Sampled biome: .+ · Y 64 · sample X -18 \/ Z -6$/);
 const row=page.locator('#list .result').nth(20);await row.focus();const key=await row.getAttribute('data-result-key');await page.keyboard.press('Enter');assert.equal(await page.evaluate(()=>document.activeElement.dataset.resultKey),key);assert.equal(await page.locator('#list .result[aria-pressed=true]').getAttribute('data-result-key'),key);
 await page.locator('#selected').getByRole('button',{name:'Center on map'}).click();const target=await center();await page.locator('#zoomIn').click();await done();assert.match(await page.locator('#status').innerText(),/^Complete/);assert.deepEqual([Number(await page.locator('#x').inputValue()),Number(await page.locator('#z').inputValue())],target);
 await page.locator('#zoomOut').click();await done();await map.scrollIntoViewIfNeeded();box=await map.boundingBox();const before=await scale();
 await page.mouse.move(box.x+box.width/2,box.y+box.height/2);
 await page.evaluate(()=>{const e=document.getElementById('map'),b=e.getBoundingClientRect();for(let i=0;i<2;i++)e.dispatchEvent(new WheelEvent('wheel',{deltaY:-100,clientX:b.left+b.width/2,clientY:b.top+b.height/2,bubbles:true,cancelable:true}));});
 await page.waitForTimeout(350);await done();const after=await scale();assert.ok(after>before*1.4,JSON.stringify({before,after}));
 await page.locator('#showBiome').uncheck();await page.locator('#resetView').click();await done();await map.scrollIntoViewIfNeeded();box=await map.boundingBox();await page.mouse.click(box.x+box.width/2,box.y+box.height/2);assert.equal(await page.locator('#list .result[aria-pressed=true]').count(),0);
 await page.locator('#showBiome').check();await page.locator('#mapFocus').click();assert.ok(await page.locator('#mapHud').isVisible());await page.screenshot({path:'site/results/atlas/map-inspector-'+name+'.png'});
 await page.locator('#mapFocus').click();await page.locator('#clear').click();assert.ok(await page.locator('#mapHud').isHidden());assert.match(await page.locator('#mapInspect').innerText(),/Move over or tap/);
 assert.deepEqual(errors,[]);console.log('MAP_INTERACTION_V1410_PASS',JSON.stringify({viewport:name,negativeCoordinateSample:true,keyboardFocus:true,centeredZoom:true,wheelBurst:true,hiddenLayerSelectionBlocked:true,clearHud:true}));await ctx.close();
 }
}finally{await browser.close();}
