import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
import fs from 'node:fs';
fs.mkdirSync('site/results/atlas',{recursive:true});
const base=process.env.TEST_BASE||'http://127.0.0.1:8765';
const browser=await chromium.launch({executablePath:process.env.CHROME,headless:true,args:['--no-sandbox']});
try{
 for(const [name,width,height] of [['desktop',1440,1000],['mobile',390,844]]){
  const ctx=await browser.newContext({viewport:{width,height},acceptDownloads:true});
  const page=await ctx.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
  const done=()=>page.waitForFunction(()=>document.getElementById('cancel').disabled,undefined,{timeout:90000});
  const scan=async()=>{await page.locator('#scan').click();await done();assert.match(await page.locator('#status').innerText(),/^Complete/);};
  const go=async slug=>{await page.goto(base+'/'+slug+'/');await page.locator('#radius').selectOption('0');};
  await go('ore-finder');assert.match(await page.locator('#listMeta').innerText(),/Run a local scan/);
  assert.ok(await page.locator('#queryMineral').isVisible());
  await page.locator('#queryMineral').selectOption('diamond');await scan();
  assert.equal(await page.locator('#family').inputValue(),'diamond');
  await page.locator('#mode').selectOption('ore');
  const count=Number((await page.locator('#listMeta').innerText()).split(' results')[0].replaceAll(',',''));
  assert.equal(Number((await page.locator('#oreCount').innerText()).replaceAll(',','')),count);
  await page.locator('#x').fill('856');await scan();assert.equal(await page.locator('#family').inputValue(),'diamond');
  await page.locator('#dimension').selectOption('nether');assert.equal(await page.locator('#queryMineral').inputValue(),'all');
  await go('diamond-finder');assert.ok(await page.locator('#showVein').isHidden());assert.ok(await page.locator('#family').isHidden());assert.ok(await page.locator('#minY').isHidden());await scan();await page.locator('#map').scrollIntoViewIfNeeded();await page.screenshot({path:'site/results/atlas/diamond-result-'+name+'.png'});
  await page.locator('#mode').selectOption('biome');assert.ok(await page.locator('#biomeFamily').isVisible());assert.ok(await page.locator('#family').isHidden());
  await go('seed-map');await scan();assert.ok(await page.locator('#biomeFamily').isVisible());assert.ok(await page.locator('#biomeLegend').isVisible());await page.locator('#map').scrollIntoViewIfNeeded();await page.screenshot({path:'site/results/atlas/seed-result-'+name+'.png'});
  await page.locator('#liveMap').check();await done();await page.locator('#mapFocus').click();
  assert.ok(await page.locator('body').evaluate(e=>e.classList.contains('map-focused')));
  await page.locator('#zoomIn').click();await done();assert.match(await page.locator('#status').innerText(),/^Complete/);
  assert.ok(await page.locator('body').evaluate(e=>e.classList.contains('map-focused')));
  await page.locator('#mapFocus').click();await page.locator('#mode').selectOption('structure');assert.ok(await page.locator('#structureFamily').isVisible());
  await go('structure-finder');await page.locator('#seed').fill('0');await page.locator('#x').fill('616');await page.locator('#z').fill('728');await page.locator('#wideRadius').selectOption('512');
  await page.locator('#wideSearch').click();await done();assert.match(await page.locator('#status').innerText(),/^Wide search complete/);
  const rows=await page.locator('#wideList .wide-row').count();assert.ok(rows>0);
  await page.locator('#wideList .wide-row').first().getByRole('button',{name:'Scan here'}).click();await done();assert.match(await page.locator('#status').innerText(),/^Complete/);
  assert.equal(await page.locator('#wideList .wide-row').count(),rows);assert.ok(await page.locator('#wideExport').isEnabled());
  await page.locator('#wideTarget').selectOption('stronghold');assert.equal(await page.locator('#wideList .wide-row').count(),0);assert.ok(await page.locator('#wideExport').isDisabled());
  assert.ok(await page.locator('#exportPng').isEnabled(),'existing completed local map retained');
  assert.deepEqual(errors,[]);
  console.log('WORKSPACE_V148_PASS',JSON.stringify({viewport:name,filterPersistence:true,targetCount:true,modeControls:true,liveFocus:true,wideDrillDown:true,wideInvalidation:true,localMapRetained:true}));
  await ctx.close();
 }
}finally{await browser.close();}
