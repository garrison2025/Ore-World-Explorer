import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
const browser=await chromium.launch({executablePath:process.env.CHROME,headless:true,args:['--no-sandbox']});
const base='http://127.0.0.1:8765';
try{
 for(const blocked of [false,true]){
  const context=await browser.newContext(),page=await context.newPage(),external=[],errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  context.on('request',r=>{if(!r.url().startsWith(base+'/'))external.push(r.url());});
  await context.route('**/*',async r=>{
    const url=r.request().url();if(!url.startsWith(base+'/'))return r.abort();
    if(blocked&&/\/engine-experiments\/(?:unified-ore-worker|world-query-worker|prepare-data-worker)\.mjs$/.test(url)){
     const res=await r.fetch();return r.fulfill({response:res,body:"Object.defineProperty(globalThis,'indexedDB',{value:{open(){throw Error('Injected storage denial')}}});\n"+await res.text()});
    }
    return r.continue();
  });
  const cases=[['diamond-finder','scan','Complete ·'],['biome-finder','wideSearch','Wide search complete'],['seed-map','regionLoad','Regional preview complete']];
  for(const [slug,button,prefix] of cases){
   await page.goto(base+'/'+slug+'/');
   await page.locator('#radius').selectOption('0');if(slug==='seed-map')await page.locator('.map-data-settings summary').click();await page.locator('#source').selectOption('local');await page.locator('#jar').setInputFiles(process.env.JAR_PATH);
   if(button==='wideSearch')await page.locator('#wideRadius').selectOption('512');
   if(button==='regionLoad')await page.locator('#regionRadius').selectOption('512');
   await page.locator('#'+button).click();await page.waitForFunction(p=>document.getElementById('status').textContent.startsWith(p)&&document.getElementById('cancel').disabled,prefix,{timeout:120000});
   assert.equal(await page.locator('#source').inputValue(),blocked?'local':'cache-only',slug);assert.equal(await page.locator('#jarLabel').isVisible(),blocked,slug);
   assert.equal((await page.locator('#status').innerText()).includes('Browser storage unavailable'),blocked,slug);
   if(blocked){await page.locator('#'+button).click();await page.waitForFunction(p=>document.getElementById('status').textContent.startsWith(p)&&document.getElementById('cancel').disabled,prefix,{timeout:120000});assert.equal(await page.locator('#source').inputValue(),'local');}
  }
  assert.deepEqual(errors,[]);assert.deepEqual(external,[]);await context.close();
 }
 console.log('E63_CACHE_PERSISTENCE_PASS',JSON.stringify({routes:3,normalAndDenied:true,retryOnDenial:true,externalRequests:0}));
}finally{await browser.close();}
