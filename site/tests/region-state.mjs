// Fast UI regression: real generated Astro pages and source controls. A one-point
// worker response tests state transitions only, never terrain or accuracy.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {chromium} from 'playwright-core';

const base='http://127.0.0.1:8765';
const browser=await chromium.launch({executablePath:process.env.CHROME});
try {
  const page=await browser.newPage();
  const errors=[];
  page.setDefaultTimeout(5000);
  page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/*',async route=>{
    const {origin,pathname}=new URL(route.request().url());
    if(origin!==base) {errors.push(origin);return route.abort();}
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
    window.Worker=class RegionFixture {
      postMessage({id,version,dimension,seed,wide,y,surface}){
        if(wide?.kind!=='region')throw Error('Only region previews are supported in this fixture');
        const sample={...wide.origin,id:'minecraft:plains',ix:16,iz:16};
        queueMicrotask(()=>this.onmessage({data:{id,version,dimension,seed,type:'complete',cached:true,
          wide:{...wide,y,surface,step:32,checked:1,samples:[sample],legend:[{id:sample.id,count:1}],semantics:'UI fixture'}}}));
      }
      terminate(){}
    };
  });
  const field=id=>page.locator('#'+id);
  async function assertMap(present){
    assert.equal(await page.locator('#regionSvg [data-sample]').count(),present?1:0);
    assert.equal(await field('regionSvg').isHidden(),!present);
    for(const id of ['regionExport','regionDetail','regionFilter','regionZoomOut','regionSearchTarget'])
      assert.equal(await field(id).isDisabled(),!present,id);
    if(!present)assert.equal(await field('regionSelection').textContent(),'No sample selected.');
  }
  const load=async()=>{
    await field('regionLoad').click();
    await page.waitForFunction(()=>document.querySelector('#status').textContent.startsWith('Regional preview complete'));
    await assertMap(true);
  };
  for(const slug of ['seed-map','biome-finder']){
    await page.goto(base+'/'+slug+'/');
    await field('version').selectOption('26.3');
    await field('regionRadius').selectOption('512');
    await page.locator('.advanced-world summary').click();
    for(const id of ['seed','x','z','slice'])await field(id).fill('0');
    await load();
    for(const [id,v] of [['seed','000'],['x','29999800'],['z','-29999800'],['x','0'],['z','0']]){
      await field(id).fill(v);
      await assertMap(true);
    }
    for(const [id,v] of [['x','30000001'],['x','-29999801'],['z','29999801'],['z','-30000001'],
      ['x',''],['z',''],['z','0.5'],['slice','-65'],['slice','320'],['slice',''],['seed','0x0'],['seed','']]){
      await field(id).fill(v);
      await assertMap(false);
      await field('regionLoad').click();
      await assertMap(false);
      assert.match(await field('status').textContent(),/Invalid coordinates|height is outside|signed 64-bit/);
      await field(id).fill('0');
      await load();
    }
    // Also enforce validation at action time, even without input/change events.
    await field('x').evaluate(el=>el.value='30000001');
    await field('regionLoad').click();
    await assertMap(false);
    console.log(slug,'region invalidation, recovery and valid navigation passed (UI fixture)');
  }
  assert.deepEqual(errors,[]);
} finally {
  await browser.close();
}
