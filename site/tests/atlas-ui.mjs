import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {tools} from '../src/lib/tools.ts';
import {slimeGrid} from '../../engine-experiments/slime-chunk.mjs';
const base='http://127.0.0.1:8765';
const browser=await chromium.launch({executablePath:process.env.CHROME,headless:true,args:['--no-sandbox']});
fs.mkdirSync('site/results/atlas',{recursive:true});
try{
 const context=await browser.newContext({viewport:{width:1440,height:1000},acceptDownloads:true}),page=await context.newPage(),errors=[],external=[];
 page.on('pageerror',e=>errors.push(e.message));context.on('request',r=>{if(!r.url().startsWith(base+'/'))external.push(r.url());});await context.route('**/*',r=>r.request().url().startsWith(base+'/')?r.continue():r.abort());
 const measure=async()=>{assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),page.url()+' overflow');assert.equal(await page.locator('h1').count(),1);assert.deepEqual(await page.evaluate(()=>{const ids=[...document.querySelectorAll('[id]')].map(e=>e.id);return ids.filter((v,i)=>ids.indexOf(v)!==i)}),[]);};
 const snap=async(name)=>page.screenshot({path:'site/results/atlas/'+name+'.png'});
 for(const [name,width,height] of [['desktop',1440,1000],['mobile',390,844]]){
  await page.setViewportSize({width,height});await page.goto(base+'/');await measure();assert.equal(await page.locator('.home-directory .home-link').count(),18);await page.waitForFunction(()=>document.getElementById('quickOutput').textContent.includes('225 checked'));assert.equal(await page.locator('#quickOutput').innerText(),'16 slime chunks / 225 checked');await snap('home-'+name);
  await page.locator('#quickSeed').fill('12345');await page.locator('#quickX').fill('100');await page.locator('#quickZ').fill('-200');await page.locator('#quickSlime button').click();const expected=slimeGrid('12345',[-1,-20,13,-6]).filter(v=>v[2]).length;assert.equal(await page.locator('#quickOutput').innerText(),expected+' slime chunks / 225 checked');await page.locator('#quickSeed').fill('9223372036854775808');await page.locator('#quickSlime button').click();assert.match(await page.locator('#quickOutput').innerText(),/Invalid Java slime query/);
  await page.locator('#toolSearch').fill('Diamond Finder');assert.equal(await page.locator('.home-directory .home-link:visible').count(),1);await page.locator('#toolSearch').fill('nonexistentxyz');assert.ok(await page.locator('#noTools').isVisible());await page.locator('#toolSearch').fill('');assert.equal(await page.locator('.home-directory .home-link:visible').count(),18);
  for(const t of tools){await page.goto(base+'/'+t.slug+'/');await measure();assert.equal(await page.locator('h1').innerText(),t.title);if(t.kind==='formula'){assert.ok(await page.locator('#slimeForm').isVisible());}else{assert.ok(await page.locator('#query').isVisible());assert.ok(await page.locator('#map').isVisible());assert.ok(await page.locator('#setup-guide').isVisible());if(name==='mobile'){const q=await page.locator('#query').boundingBox(),m=await page.locator('#map').boundingBox();assert.ok(q.y<m.y&&q.y<760,t.slug+' first-screen controls');}if(t.dimension)assert.equal(await page.locator('#dimension').inputValue(),t.dimension);if(t.family)assert.equal(await page.locator('#family').inputValue(),t.family);}
   if(['diamond-finder','seed-map','woodland-mansion-finder','slime-chunk-finder'].includes(t.slug))await snap(t.slug+'-'+name);
  }
  for(const slug of ['accuracy','about','privacy','terms','disclaimer']){await page.goto(base+'/'+slug+'/');await measure();}
 }
 await page.setViewportSize({width:1440,height:1000});await page.goto(base+'/slime-chunk-finder/');await page.locator('#slimeSeed').fill('0');await page.locator('#slimeX').fill('0');await page.locator('#slimeZ').fill('0');await page.locator('#slimeRadius').selectOption('7');await page.locator('#slimeForm button[type=submit]').click();assert.match(await page.locator('#slimeStatus').innerText(),/^16 slime chunks \/ 225 checked$/);await snap('slime-result-desktop');
 await page.goto(base+'/diamond-finder/');await page.locator('#mapFocus').click();assert.ok(await page.locator('body').evaluate(e=>e.classList.contains('map-focused')));await page.locator('#mapFocus').click();assert.ok(await page.locator('#query').isVisible());
 await page.emulateMedia({reducedMotion:'reduce'});assert.equal(await page.locator('#scan').evaluate(e=>getComputedStyle(e).transitionDuration),'0s');
 assert.deepEqual(errors,[]);assert.deepEqual(external,[]);console.log('ATLAS_UI_PASS',JSON.stringify({pages:24,viewports:[1440,390],search:true,slimeReal:true,invalidSeed:true,expandedMap:true,reducedMotion:true,external:0,layoutOnlyForOre:true}));await context.close();
}finally{await browser.close();}
