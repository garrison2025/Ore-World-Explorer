import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
import {tools} from '../src/lib/tools.ts';
const base=process.env.TEST_BASE||'http://127.0.0.1:8765';
const browser=await chromium.launch({executablePath:process.env.CHROME,headless:true,args:['--no-sandbox']});
try{
 for(const [name,width,height] of [['desktop',1440,1000],['mobile',390,844]]){
  const ctx=await browser.newContext({viewport:{width,height},acceptDownloads:true}),page=await ctx.newPage(),external=[],errors=[];
  page.on('pageerror',e=>errors.push(e.message));ctx.on('request',r=>{if(!r.url().startsWith(base+'/'))external.push(r.url());});
  await ctx.route('**/*',r=>r.request().url().startsWith(base+'/')||r.request().url().startsWith('https://piston-data.mojang.com/v1/objects/')?r.continue():r.abort());
  const done=()=>page.waitForFunction(()=>document.getElementById('cancel').disabled,undefined,{timeout:90000});
  const scan=async()=>{await page.locator('#scan').click();await done();assert.match(await page.locator('#status').innerText(),/^Complete/);};
  for(const [i,t] of tools.filter(t=>t.kind!=='formula').entries()){
   await page.goto(base+'/'+t.slug+'/');await page.locator('#radius').selectOption('0');
   assert.equal(await page.locator('#source').inputValue(),'official',t.slug);assert.ok(await page.locator('#source').isHidden());assert.equal(await page.locator('#choose-cache,#choose-official').count(),0);
   const n=external.length;if(i===0)assert.equal(n,0);
   await scan();assert.equal(await page.locator('#source').inputValue(),'official');if(i>0)assert.equal(external.length,n,t.slug+' reuses cache');
   if(t.kind!=='ore'){assert.ok(await page.locator('#family').isHidden());assert.ok(await page.locator('#density').isHidden());assert.ok(await page.locator('#guideFamily').isHidden());}
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2));
  }
  await page.goto(base+'/structure-finder/');await page.locator('#radius').selectOption('0');await page.locator('#dimension').selectOption('nether');await scan();
  await page.locator('#worldLabel').fill('Nether test world');await page.locator('#saveWorld').click();await page.locator('#favorites').getByText('Nether test world',{exact:false}).waitFor();
  await page.locator('#dimension').selectOption('overworld');assert.equal(await page.locator('#wideTarget').inputValue(),'village');
  const n=external.length;await page.locator('#favorites .project-row').filter({hasText:'Nether test world'}).getByRole('button',{name:'Restore'}).click();
  assert.equal(await page.locator('#dimension').inputValue(),'nether');assert.equal(await page.locator('#wideTarget').inputValue(),'fortress');assert.equal(await page.locator('#source').inputValue(),'official');assert.equal(external.length,n);
  await page.locator('.map-data-settings summary').click();await page.locator('#source').selectOption('cache-only');
  await page.locator('.share-disclosure summary').click();await page.locator('#createShare').click();const url=await page.locator('#shareUrl').inputValue();assert.ok(url.includes('#owe=1'));
  await page.locator('#dimension').selectOption('overworld');await page.goto(url);assert.equal(await page.locator('#dimension').inputValue(),'nether');assert.equal(await page.locator('#wideTarget').inputValue(),'fortress');assert.equal(await page.locator('#source').inputValue(),'cache-only');assert.equal(external.length,n);
  await page.goto(base+'/diamond-finder/');await page.locator('#radius').selectOption('0');await scan();await page.locator('.ore-result-filters summary').click();await page.locator('#minY').fill('100');await page.locator('#maxY').fill('0');await page.locator('#maxY').press('Tab');assert.match(await page.locator('#listMeta').innerText(),/valid Y range/);
  assert.deepEqual(errors,[]);console.log('ALL_DATA_TOOLS_V145_PASS',JSON.stringify({viewport:name,tools:17,oneClick:true,restoredDimension:true,sourcePreserved:true,shareNoExternal:true,invalidY:true,external:external.length}));await ctx.close();
 }
}finally{await browser.close();}
