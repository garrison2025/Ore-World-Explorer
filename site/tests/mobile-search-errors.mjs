// Browser UI only: worker summary fixtures exercise error placement and recovery, not Minecraft accuracy.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {chromium,devices} from 'playwright-core';

const base='http://127.0.0.1:8765';
const browser=await chromium.launch({executablePath:process.env.CHROME});
try{
 const page=await browser.newPage({...devices['Pixel 7'],viewport:{width:320,height:760}}),errors=[];
 page.setDefaultTimeout(10000);
 page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/*',async route=>{
  const {origin,pathname}=new URL(route.request().url());
  if(origin!==base)return route.abort();
  if(pathname==='/pins/26.3.json')return route.fulfill({json:{version:'26.3',files:{},inventoryHash:'ui-test'}});
  if(pathname==='/workbench/biome-registry.mjs')return route.fulfill({contentType:'text/javascript',body:'export const biomeRegistry={}'});
  const path=pathname.startsWith('/workbench/')?'../../research'+pathname:
    pathname==='/engine-experiments/slime-chunk.mjs'?'../..'+pathname:
    '../dist'+pathname+(pathname.endsWith('/')?'index.html':'');
  const body=await readFile(new URL(path,import.meta.url)).catch(()=>null);
  if(!body)return route.fulfill({status:404});
  const contentType=path.endsWith('.mjs')?'text/javascript':path.endsWith('.css')?'text/css':
    path.endsWith('.html')?'text/html; charset=utf-8':'application/octet-stream';
  return route.fulfill({body,contentType});
 });
 await page.addInitScript(()=>{
  window.Worker=class MobileSearchFixture{
   postMessage({id,version,dimension,seed,wide,y,surface}){
    if(!wide)throw Error('Expected a wider query');
    if(wide.kind==='biome'&&wide.target==='definitely_not_a_biome'){
     queueMicrotask(()=>this.onmessage({data:{id,type:'error',error:'Error: Unknown biome for this version and dimension\n    at locateBiome (fixture)'}}));
     return;
    }
    const sample={...wide.origin,id:'minecraft:plains',ix:16,iz:16};
    const q=wide.kind==='region'?{...wide,y,surface,step:32,checked:1,samples:[sample],legend:[{id:sample.id,count:1}],semantics:'UI fixture'}:
      {...wide,checked:1,candidates:1,generated:1,effectiveRadius:wide.radius,reason:'fixture',rows:[{id:'minecraft:fortress',x:wide.origin.x,z:wide.origin.z,y:null,distance:0,pieceCount:1}],semantics:'UI fixture'};
    queueMicrotask(()=>this.onmessage({data:{id,version,dimension,seed,type:'complete',cached:true,elapsedMs:1,wide:q}}));
   }
   terminate(){}
  };
 });
 const el=id=>page.locator('#'+id);
 const viewport=locator=>locator.evaluate(e=>{const r=e.getBoundingClientRect();return {top:r.top,bottom:r.bottom,height:innerHeight};});
 for(const [slug,button,error,result] of [['seed-map','regionLoad','regionInputError','regionSvg'],['nether-fortress-finder','wideSearch','wideInputError','wideList']]){
  await page.goto(base+'/'+slug+'/');
  await el('version').selectOption('26.3');
  await el('seed').fill('9223372036854775808');
  if(slug!=='seed-map'){
   await el(button).evaluate(b=>{for(let p=b.parentElement;p;p=p.parentElement)if(p instanceof HTMLDetailsElement)p.open=true;});
  }
  await el(button).evaluate(e=>e.scrollIntoView({block:'center',behavior:'instant'}));
  const y=await page.evaluate(()=>scrollY);
  await el(button).tap();
  assert.match(await el('status').textContent(),/signed 64-bit/);
  const alert=el(error);assert.equal(await alert.getAttribute('role'),'alert');
  assert.match(await alert.textContent(),/signed 64-bit/);
  const rect=await viewport(alert);assert.ok(rect.top>=0&&rect.bottom<=rect.height,JSON.stringify(rect));
  assert.equal(await el('seed').getAttribute('aria-invalid'),'true');
  assert.ok((await el('seed').getAttribute('aria-describedby')).includes('seedInputError'));
  assert.ok(Math.abs((await page.evaluate(()=>scrollY))-y)<80,'unexpected jump away from the active search');
  // A non-field error (a missing matching JAR) is also local and doesn't steal focus.
  await el('seed').fill('0');
  await page.locator('.map-data-settings').evaluate(d=>d.open=true);
  await el('source').selectOption('local');
  await el(button).evaluate(e=>e.scrollIntoView({block:'center',behavior:'instant'}));
  const beforeData=await page.evaluate(()=>scrollY);
  await el(button).tap();
  assert.match(await alert.textContent(),/Select the matching client JAR/);
  assert.ok(Math.abs((await page.evaluate(()=>scrollY))-beforeData)<80);
  assert.notEqual(await el('seed').getAttribute('aria-invalid'),'true');
  await el('source').selectOption('cache-only');
  assert.equal(await alert.textContent(),'');
  assert.notEqual(await el('seed').getAttribute('aria-invalid'),'true');
  await el(button).tap();
  await el(result).waitFor({state:'visible'});
  if(slug==='seed-map')assert.equal(await el(result).locator('[data-sample]').count(),1);
  else assert.equal(await el(result).locator('.wide-row').count(),1);
  assert.match(await el('status').textContent(),/(Regional preview|Wide search) complete/);
  console.log(JSON.stringify({slug,errorRect:rect,corrected:await el('status').textContent(),scope:'worker fixture; real browser UI'}));
 }
 await page.goto(base+'/biome-finder/');
 await el('version').selectOption('26.3');
 const field=el('wideBiome'),trigger=el('wideSearch'),inline=el('wideInputError');
 await trigger.evaluate(b=>{for(let p=b.parentElement;p;p=p.parentElement)if(p instanceof HTMLDetailsElement)p.open=true;});
 await field.fill('plains');await trigger.tap();
 await el('wideList').locator('.wide-row').first().waitFor();
 assert.ok(await el('wideExport').isEnabled());
 // Programmatic edit without an input event deliberately keeps the old result until rejection.
 await field.evaluate(e=>e.value='definitely_not_a_biome');
 await trigger.evaluate(e=>e.scrollIntoView({block:'center',behavior:'instant'}));
 await trigger.tap();
 assert.match(await inline.textContent(),/Unknown biome for this version and dimension/);
 assert.equal(await inline.getAttribute('role'),'alert');
 const rect=await viewport(inline);assert.ok(rect.top>=0&&rect.bottom<=rect.height,JSON.stringify(rect));
 assert.equal(await field.getAttribute('aria-invalid'),'true');
 assert.ok((await field.getAttribute('aria-describedby')).includes('wideInputError'));
 assert.ok(await el('wideExport').isDisabled());assert.ok(await el('widePanel').isHidden());
 await field.fill('plains');
 assert.equal(await inline.textContent(),'');assert.notEqual(await field.getAttribute('aria-invalid'),'true');
 await trigger.tap();await el('wideList').locator('.wide-row').first().waitFor();
 assert.ok(await el('wideExport').isEnabled());
 console.log(JSON.stringify({slug:'biome-finder',rect,scope:'worker error/result fixture; real browser UI'}));
 assert.deepEqual(errors,[]);
}finally{await browser.close();}
