import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {tools} from '../src/lib/tools.ts';
const base=process.env.TEST_BASE||'http://127.0.0.1:8765';
const browser=await chromium.launch({executablePath:process.env.CHROME,headless:true,args:['--no-sandbox']});
fs.mkdirSync('site/results/editorial',{recursive:true});
const report=[];
try{
 const page=await browser.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));
 for(const width of [1440,768,390,320]){
  await page.setViewportSize({width,height:width>=768?1000:844});
  for(const tool of tools){
   await page.goto(base+'/'+tool.slug+'/');assert.equal(await page.locator('meta[name=ui-revision]').getAttribute('content'),'atlas-v18.1');
   const g=page.locator('#tool-guide'),cols=g.locator('.guide-columns'),main=g.locator('.guide-main'),aside=g.locator('.guide-aside');
   assert.ok(await g.isVisible());assert.equal(await g.locator('.guide-steps>li').count(),3);assert.equal(await g.locator('dt').count(),3);assert.ok(await g.locator('.related a').count()>=3);
   const geom=await g.evaluate(e=>{const b=e.getBoundingClientRect(),c=e.querySelector('.guide-columns'),m=e.querySelector('.guide-main'),a=e.querySelector('.guide-aside'),h=e.querySelector('#guide-title'),p=e.querySelector('.guide-steps p'),cs=getComputedStyle(p);return {width:b.width,columns:getComputedStyle(c).gridTemplateColumns,main:m.getBoundingClientRect().toJSON(),aside:a.getBoundingClientRect().toJSON(),heading:parseFloat(getComputedStyle(h).fontSize),body:parseFloat(cs.fontSize),line:parseFloat(cs.lineHeight),overflow:e.scrollWidth>e.clientWidth+2,docOverflow:document.documentElement.scrollWidth>innerWidth+2};});
   assert.ok(!geom.overflow&&!geom.docOverflow,tool.slug+' '+width+' '+JSON.stringify(geom));assert.ok(geom.heading>=23&&geom.body>=15&&geom.line>=24);
   if(width>=768){assert.ok(geom.aside.left>geom.main.right+10);assert.ok(geom.aside.width>=210);}else assert.ok(geom.aside.top>=geom.main.bottom+12);
   assert.equal(await g.locator('.editorial-faq').getAttribute('open'),'');await g.locator('.editorial-faq summary').click();assert.equal(await g.locator('.editorial-faq').getAttribute('open'),null);await g.locator('.editorial-faq summary').click();assert.ok(await g.locator('.editorial-faq p').isVisible());
   if([1440,390].includes(width))await g.screenshot({path:'site/results/editorial/'+tool.slug+'-'+width+'.png'});
   report.push({slug:tool.slug,width,guideWidth:geom.width,mainWidth:geom.main.width,asideWidth:geom.aside.width,heading:geom.heading,body:geom.body,line:geom.line});
  }
  for(const slug of ['accuracy','about','privacy','terms','disclaimer']){
   await page.goto(base+'/'+slug+'/');assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),slug+' '+width);assert.equal(await page.locator('h1').count(),1);
   if([1440,390].includes(width))await page.locator(slug==='accuracy'?'.reference-guide':'.document-guide').first().screenshot({path:'site/results/editorial/'+slug+'-'+width+'.png'});
   report.push({slug,width,overflow:false});
  }
 }
 assert.deepEqual(errors,[]);assert.equal(report.length,92);console.log('V181_EDITORIAL_LAYOUT_PASS',JSON.stringify({cases:report.length,tools:18,informationPages:5,widths:[1440,768,390,320],screenshots:46,faq:true,errors:0}));
}finally{fs.writeFileSync('site/results/editorial/layout.json',JSON.stringify(report,null,2));await browser.close();}
