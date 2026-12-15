import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const base=process.env.TEST_BASE||'http://127.0.0.1:8765';
const browser=await chromium.launch({executablePath:process.env.CHROME,headless:true,args:['--no-sandbox']});
fs.mkdirSync('site/results/editorial',{recursive:true});
const results=[];
try{const ctx=await browser.newContext({acceptDownloads:true}),page=await ctx.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
for(const width of [1920,1440,768,390,320]){
 await page.setViewportSize({width,height:width>=768?1000:844});
 for(const slug of ['diamond-finder','seed-map','pillager-outpost-finder']){
  await page.goto(base+'/'+slug+'/');const ore=slug==='diamond-finder';
  const marker=page.locator('#markers'),idle=page.locator('#markerIdle'),form=page.locator('#markerForm');
  assert.ok(await idle.isVisible());assert.ok(await form.isHidden());
  const before=(await marker.boundingBox()).height;
  if(ore){assert.ok(await page.locator('#analysisIdle').isVisible());assert.ok(await page.locator('#density').isHidden());}
  await page.locator('#radius').selectOption('0');await page.locator('#scan').click();await page.waitForFunction(()=>document.getElementById('cancel').disabled,undefined,{timeout:120000});assert.match(await page.locator('#status').innerText(),/^Complete/);
  assert.ok(await idle.isHidden());assert.ok(await form.isVisible());assert.ok(await page.locator('#saveMarker').isEnabled());
  const a=await page.locator('.marker-editor').boundingBox(),b=await page.locator('.marker-review').boundingBox();if(width>=768)assert.ok(b.x>a.x+a.width+8);else assert.ok(b.y>=a.y+a.height+8);
  if(ore){assert.ok(await page.locator('#analysisIdle').isHidden());assert.ok(await page.locator('#density').isVisible());assert.ok(await page.locator('#section').evaluate(c=>c.width>0&&c.height>0));}
  await page.locator('#newMarker').click();await page.locator('#markerLabel').fill('Layout test');await page.locator('#saveMarker').click();assert.match(await page.locator('#markerList').innerText(),/Layout test/);
  const after=(await marker.boundingBox()).height;assert.ok(before<230&&after>before+80,slug+' '+width+' idle/ready height '+before+'/'+after);
  if([1920,390].includes(width)){await page.evaluate(()=>scrollTo(0,0));await page.screenshot({path:'site/results/editorial/ready-'+slug+'-'+width+'.png',fullPage:true});}
  await page.locator('#clear').click();assert.ok(await idle.isVisible());assert.ok(await form.isHidden());if(ore)assert.ok(await page.locator('#density').isHidden());
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2));
  results.push({slug,width,idleHeight:before,readyHeight:after,revealed:true,clearRestores:true});
 }
}
assert.deepEqual(errors,[]);assert.equal(results.length,15);console.log('V183_UTILITY_STATE_PASS',JSON.stringify({cases:15,results,errors:0}));await ctx.close();
}finally{await browser.close();}
