import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const base=process.env.TEST_BASE||'http://127.0.0.1:8765';
const browser=await chromium.launch({executablePath:process.env.CHROME,headless:true,args:['--no-sandbox']});
try{
 for(const [name,width,height] of [['desktop',1440,1000],['mobile',390,844]]){
 const ctx=await browser.newContext({viewport:{width,height},acceptDownloads:true,hasTouch:name==='mobile'}),page=await ctx.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
 const done=()=>page.waitForFunction(()=>document.getElementById('cancel').disabled,undefined,{timeout:90000});
 const scan=async()=>{await page.locator('#scan').click();await done();assert.match(await page.locator('#status').innerText(),/^Complete/);};
 const scale=()=>page.evaluate(()=>parseFloat(document.getElementById('mapScaleLine').style.width)/parseFloat(document.getElementById('mapScaleLabel').textContent));
 await page.goto(base+'/seed-map/');await page.locator('#radius').selectOption('0');await scan();const meta=await page.locator('#mapMeta').innerText();
 await page.locator('.map-data-settings summary').click();await page.locator('#source').selectOption('local');await page.locator('#jar').setInputFiles({name:'broken.jar',mimeType:'application/java-archive',buffer:Buffer.from('not a jar')});
 await page.locator('#scan').click();await done();assert.match(await page.locator('#status').innerText(),/Scan failed:.*Previous completed map restored/);assert.equal(await page.locator('#mapMeta').innerText(),meta);assert.ok(await page.locator('#exportPng').isEnabled());assert.ok(await page.locator('#mapEmpty').isHidden());
 await page.locator('#source').selectOption('official');await page.locator('#version').selectOption('26.3');assert.ok(await page.locator('#restorePrevious').isVisible());await page.locator('#restorePrevious').click();assert.equal(await page.locator('#version').inputValue(),'26.4');assert.equal(await page.locator('#mapMeta').innerText(),meta);
 await page.locator('#biomeLegend button[data-biome-key]:not([data-biome-key="all"])').first().click();assert.notEqual(await page.locator('#biomeFamily').inputValue(),'all');await page.locator('#biomeLegend button[data-biome-key="all"]').click();assert.equal(await page.locator('#biomeFamily').inputValue(),'all');
 await page.locator('#liveMap').check();await done();await page.locator('#mapFocus').click();const before=await scale();await page.locator('#map').scrollIntoViewIfNeeded();
 await page.evaluate(()=>{const c=document.getElementById('map'),r=c.getBoundingClientRect(),x=r.x+r.width/2,y=r.y+r.height/2;const send=(type,id,a,primary)=>c.dispatchEvent(new PointerEvent(type,{pointerId:id,pointerType:'touch',isPrimary:primary,button:0,clientX:a,clientY:y,bubbles:true}));send('pointerdown',101,x-30,true);send('pointerdown',102,x+30,false);send('pointermove',101,x-45,true);send('pointermove',102,x+45,false);send('pointerup',102,x+45,false);send('pointerup',101,x-45,true);});
 await done();assert.ok(await scale()>before*1.25,'two-touch zoom increases map scale');assert.ok(await page.locator('#mapHud').isVisible());await page.locator('#mapFocus').click();
 await page.goto(base+'/diamond-finder/');await page.locator('#radius').selectOption('0');await scan();
 await page.locator('#mode').selectOption('ore');assert.ok(await page.locator('#list .result').count()>0);await page.locator('#list .result').first().click();await page.locator('#selected').getByRole('button',{name:'Section through this ore'}).click();await done();assert.match(await page.locator('#sectionSelection').innerText(),/Selected ore highlighted/);
 await page.locator('#worldLabel').fill('Test world');await page.locator('#saveWorld').click();const favorite=page.locator('#favorites .project-row').filter({hasText:'Test world'});await favorite.getByRole('button',{name:'Rename'}).click();await favorite.getByLabel('New world name').fill('Renamed world');await favorite.getByRole('button',{name:'Save name'}).click();await page.locator('#favorites').getByText('Renamed world',{exact:false}).waitFor();
 await page.locator('#newMarker').click();await page.locator('#markerLabel').fill('Test marker');await page.locator('#saveMarker').click();await page.locator('#markerList').getByText('Test marker',{exact:false}).waitFor();await page.locator('#markerList .project-row').filter({hasText:'Test marker'}).getByRole('button',{name:'Scan here'}).click();await done();assert.match(await page.locator('#status').innerText(),/^Complete/);assert.ok(await page.locator('#markerList').getByText('Test marker',{exact:false}).isVisible());
 await page.locator('#clear').click();assert.ok(await page.locator('#restorePrevious').isHidden());
 assert.deepEqual(errors,[]);console.log('WORKSPACE_V1411_PASS',JSON.stringify({viewport:name,failedScanRecovery:true,previousWorldRestore:true,interactiveLegend:true,twoTouchZoom:true,oreSectionLinked:true,renameWorld:true,markerNavigation:true,explicitClear:true}));await ctx.close();
 }
}finally{await browser.close();}
