import {chromium} from 'playwright-core';import assert from 'node:assert/strict';
const browser=await chromium.launch({executablePath:process.env.CHROME,headless:true,args:['--no-sandbox']});
try{const ctx=await browser.newContext({viewport:{width:390,height:844}}),page=await ctx.newPage(),errors=[],external=[];page.on('pageerror',e=>errors.push(e.message));ctx.on('request',r=>{if(!r.url().startsWith('http://127.0.0.1:8765/'))external.push(r.url());});await ctx.route('**/*',r=>r.request().url().startsWith('http://127.0.0.1:8765/')?r.continue():r.abort());
const base='http://127.0.0.1:8765';let routes=0;
for(const slug of ['diamond-finder','seed-map','biome-finder','woodland-mansion-finder']){
 await page.goto(base+'/'+slug+'/');await page.locator('#seed').fill('42');await page.locator('#mapFocus').click();assert.equal(await page.locator('#mapFocus').getAttribute('aria-pressed'),'true');assert.ok(await page.locator('.inputs').isHidden());assert.ok(await page.locator('#map').isVisible());
 await page.locator('.result-drawer>summary').click();assert.ok(await page.locator('#mode').isHidden());await page.locator('.result-drawer>summary').click();assert.ok(await page.locator('#mode').isVisible());
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
 await page.screenshot({path:'site/results/e57-'+slug+'-expanded-mobile.png'});
 await page.locator('#mapFocus').click();assert.ok(await page.locator('.inputs').isVisible());assert.equal(await page.locator('#seed').inputValue(),'42');assert.equal(await page.locator('#mapFocus').getAttribute('aria-pressed'),'false');routes++;
}
await page.setViewportSize({width:1440,height:1000});await page.goto(base+'/seed-map/');await page.locator('#mapFocus').click();assert.ok(await page.locator('.inputs').isHidden());assert.ok(await page.locator('#map').isVisible());await page.locator('#mapFocus').click();assert.ok(await page.locator('.inputs').isVisible());assert.deepEqual(errors,[]);assert.deepEqual(external,[]);console.log('E57_MAP_DRAWER_PASS',JSON.stringify({mobileRoutes:routes,desktop:true,restoredSeed:true,externalRequests:0,scope:'viewport interaction; not physical devices'}));
}finally{await browser.close();}
