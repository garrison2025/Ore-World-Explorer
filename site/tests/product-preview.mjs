import {chromium} from 'playwright-core';import assert from 'node:assert/strict';import {tools} from '../src/lib/tools.ts';
const browser=await chromium.launch({executablePath:process.env.CHROME,headless:true,args:['--no-sandbox']});
try{
 const ctx=await browser.newContext({viewport:{width:1440,height:1000}}),page=await ctx.newPage(),errors=[],external=[];page.on('pageerror',e=>errors.push(e.message));ctx.on('request',r=>{if(!r.url().startsWith('http://127.0.0.1:8765/'))external.push(r.url());});await ctx.route('**/*',r=>r.request().url().startsWith('http://127.0.0.1:8765/')?r.continue():r.abort());
 const base='http://127.0.0.1:8765',audits=[];
 const geometry=async()=>{assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),page.url()+' overflow');assert.equal(await page.locator('h1').count(),1);const dupe=await page.evaluate(()=>{const ids=[...document.querySelectorAll('[id]')].map(e=>e.id);return ids.filter((v,i)=>ids.indexOf(v)!==i)});assert.deepEqual(dupe,[]);};
 await page.goto(base+'/');await geometry();assert.equal(await page.locator('.tool-card').count(),18);assert.equal(await page.locator('.quick-grid a').count(),4);await page.screenshot({path:'site/results/e48-home-desktop.png',fullPage:true});
 for(const tool of tools){
  await page.setViewportSize({width:1440,height:1000});await page.goto(base+'/'+tool.slug+'/');await geometry();assert.equal(await page.locator('h1').innerText(),tool.title);
  if(tool.kind!=='formula')assert.ok(await page.locator('.metrics').isHidden(),'empty metrics hidden');
  if(tool.kind==='formula'){assert.equal(await page.locator('#setup-guide').count(),0);assert.ok(await page.locator('#slimeForm').isVisible());}
  else{
   assert.ok(await page.locator('#setup-guide').isVisible());assert.ok(await page.locator('#query').isVisible());assert.ok(await page.locator('#map').isVisible());
   if(tool.kind==='structure'||tool.kind==='biome'){assert.ok(await page.locator('#widePanel').isVisible());const w=await page.locator('#widePanel').boundingBox(),m=await page.locator('#map').boundingBox();assert.ok(w.y<m.y,'wide before detail');}
   else if(tool.kind==='map'){assert.equal(await page.locator('#widePanel').isVisible(),false);assert.ok(await page.locator('#liveMapLabel').isVisible());}
   if(tool.dimension)assert.equal(await page.locator('#dimension').inputValue(),tool.dimension);
   if(tool.family)assert.equal(await page.locator('#family').inputValue(),tool.family);
  }
  if(['diamond-finder','seed-map','woodland-mansion-finder','slime-chunk-finder'].includes(tool.slug))await page.screenshot({path:'site/results/e48-'+tool.slug+'-desktop.png',fullPage:true});
  await page.setViewportSize({width:390,height:844});await geometry();
  if(tool.kind!=='formula'){const q=await page.locator('#query').boundingBox(),m=await page.locator('#map').boundingBox();assert.ok(q.y<m.y,'mobile controls before map');assert.ok(q.y<760,'world settings must start in first mobile screen');if(['map','biome'].includes(tool.kind)){const rg=await page.locator('#regionPanel').boundingBox();assert.ok(q.y<rg.y,'world settings before region');}}
  if(['diamond-finder','seed-map','woodland-mansion-finder','slime-chunk-finder'].includes(tool.slug))await page.screenshot({path:'site/results/e48-'+tool.slug+'-mobile.png',fullPage:true});
  audits.push(tool.slug);
 }
 await page.goto(base+'/diamond-finder/');const chooser=page.waitForEvent('filechooser');await page.locator('#choose-local').click();await (await chooser).setFiles(process.env.JAR_PATH);assert.equal(await page.locator('#source').inputValue(),'local');assert.match(await page.locator('#setup-message').innerText(),/will verify/);await page.locator('#choose-cache').click();assert.equal(await page.locator('#source').inputValue(),'cache-only');assert.match(await page.locator('#setup-message').innerText(),/will be verified/);
 assert.deepEqual(errors,[]);assert.deepEqual(external,[]);console.log('E48_PRODUCT_PASS',JSON.stringify({routes:audits.length,desktop:1440,mobile:390,uniqueIds:true,setupChooser:true,cacheChoice:true,layoutGroups:true,externalRequests:0,scope:'geometry and interaction, not human screenshot review'}));
}finally{await browser.close();}
