import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
const browser=await chromium.launch({executablePath:process.env.CHROME,headless:true,args:['--no-sandbox']});
try{
 const context=await browser.newContext({viewport:{width:1440,height:1000},acceptDownloads:true});const page=await context.newPage();const errors=[],external=[];
 page.on('pageerror',e=>errors.push(e.message));
 context.on('request',r=>{if(!r.url().startsWith('http://127.0.0.1:8765/'))external.push(r.url());});
 await context.route('**/*',r=>r.request().url().startsWith('http://127.0.0.1:8765/')?r.continue():r.abort());
 const base='http://127.0.0.1:8765';
 await page.goto(base+'/');assert.equal(await page.locator('.tool-card').count(),18);await page.screenshot({path:'site/results/home.png',fullPage:true});
 await page.goto(base+'/slime-chunk-finder/');await page.locator('#slimeSeed').fill('0');await page.getByRole('button',{name:'Find slime chunks'}).click();assert.match(await page.locator('#slimeStatus').innerText(),/slime chunks/);
 await page.goto(base+'/diamond-finder/');assert.equal(await page.locator('#dimension').inputValue(),'overworld');assert.equal(await page.locator('#family').inputValue(),'diamond');
 await page.locator('#source').selectOption('local');await page.locator('#jar').setInputFiles(process.env.JAR_PATH);await page.locator('#radius').selectOption('1');await page.locator('#scan').click();
 const complete=async()=>{await page.waitForFunction(()=>document.getElementById('status').textContent.startsWith('Complete ·'),{},{timeout:120000});};
 await complete();assert.equal(await page.locator('#family').inputValue(),'diamond');await page.screenshot({path:'site/results/diamond.png',fullPage:true});
 await page.goto(base+'/end-city-finder/');assert.equal(await page.locator('#dimension').inputValue(),'end');assert.equal(await page.locator('#mode').inputValue(),'structure');assert.equal(await page.locator('#structureFamily').inputValue(),'end_city');
 await page.locator('#seed').fill('0');await page.locator('#x').fill('-1208');await page.locator('#z').fill('-584');await page.locator('#z').press('Tab');await page.locator('#scan').click();await complete();
 assert.equal(await page.locator('#list .result').count(),1);assert.match(await page.locator('#list').innerText(),/End City/);assert.match(await page.locator('#status').innerText(),/map and structures only/);
 await page.goto(base+'/biome-finder/');assert.equal(await page.locator('#mode').inputValue(),'biome');await page.locator('#radius').selectOption('1');await page.locator('#scan').click();await complete();
 assert.ok(await page.locator('#biomeFamily option').count()>1);const type=await page.locator('#biomeFamily option').nth(1).getAttribute('value');await page.locator('#biomeFamily').selectOption(type);assert.ok(await page.locator('#list .result').count()>0);
 await page.setViewportSize({width:390,height:844});assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));await page.screenshot({path:'site/results/biome-mobile.png',fullPage:true});
 await page.goto(base+'/ancient-debris-finder/');assert.equal(await page.locator('#dimension').inputValue(),'nether');assert.equal(await page.locator('#family').inputValue(),'ancient_debris');
 assert.deepEqual(errors,[]);assert.deepEqual(external,[]);
 console.log('E45_BROWSER_PASS',JSON.stringify({home:18,slime:true,diamond:true,endCity:true,biome:true,netherPreset:true,externalRequests:0,mobileViewport:true}));
}finally{await browser.close();}
