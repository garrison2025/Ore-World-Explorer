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
 for(const width of [1920,1440,1024,900,768,751,750,390,320]){
  await page.setViewportSize({width,height:width>=768?1000:844});
  for(const tool of tools){
   await page.goto(base+'/'+tool.slug+'/');assert.equal(await page.locator('meta[name=ui-revision]').getAttribute('content'),'atlas-v18.3');
   const g=page.locator('#tool-guide'),cols=g.locator('.guide-columns'),main=g.locator('.guide-main'),aside=g.locator('.guide-aside');
   assert.ok(await g.isVisible());const heading=await g.locator('.guide-intro').evaluate(e=>{const s=getComputedStyle(e),a=e.querySelector('.guide-kicker').getBoundingClientRect(),b=e.querySelector('h2').getBoundingClientRect(),c=e.querySelector('.guide-lead').getBoundingClientRect();return {background:s.backgroundColor,display:s.display,height:e.clientHeight,ordered:b.top>=a.bottom&&c.top>=b.bottom,contained:c.bottom<=e.getBoundingClientRect().bottom};});assert.equal(heading.display,'block');assert.equal(heading.background,'rgba(0, 0, 0, 0)');assert.ok(heading.ordered&&heading.contained,tool.slug+' '+width+' heading '+JSON.stringify(heading));assert.equal(await g.locator('.guide-steps>li').count(),3);assert.equal(await g.locator('dt').count(),3);assert.ok(await g.locator('.related a').count()>=3);
   const geom=await g.evaluate(e=>{const b=e.getBoundingClientRect(),c=e.querySelector('.guide-columns'),m=e.querySelector('.guide-main'),a=e.querySelector('.guide-aside'),h=e.querySelector('#guide-title'),p=e.querySelector('.guide-steps p'),cs=getComputedStyle(p);return {width:b.width,columns:getComputedStyle(c).gridTemplateColumns,main:m.getBoundingClientRect().toJSON(),aside:a.getBoundingClientRect().toJSON(),heading:parseFloat(getComputedStyle(h).fontSize),body:parseFloat(cs.fontSize),line:parseFloat(cs.lineHeight),overflow:e.scrollWidth>e.clientWidth+2,docOverflow:document.documentElement.scrollWidth>innerWidth+2};});
   assert.ok(!geom.overflow&&!geom.docOverflow,tool.slug+' '+width+' '+JSON.stringify(geom));
   const rails=await page.evaluate(()=>{const main=document.querySelector('#main-content'),g=document.getElementById('tool-guide'),base=main.querySelector(':scope > .workspace')||main.querySelector(':scope > .analysis-grid:has(#slimeForm)');if(!base)throw Error('Missing page rail');const b=base.getBoundingClientRect();const nodes=Array.from(main.querySelectorAll(':scope > .panel,:scope > .analysis-grid,:scope > .workspace')).filter(e=>e.getClientRects().length>0);return {base:{left:b.left,right:b.right},guide:{left:g.getBoundingClientRect().left,right:g.getBoundingClientRect().right},sections:nodes.map(e=>({id:e.id||e.className,left:e.getBoundingClientRect().left,right:e.getBoundingClientRect().right}))};});
   for(const el of rails.sections){assert.ok(Math.abs(el.left-rails.base.left)<=2&&Math.abs(el.right-rails.base.right)<=2,tool.slug+' '+width+' inconsistent page rail '+JSON.stringify({base:rails.base,section:el}));}
   if(tool.kind!=='formula'){assert.ok(await page.locator('#markerIdle').isVisible());assert.ok(await page.locator('#markerForm').isHidden());assert.ok(await page.locator('#markers').evaluate(e=>e.getBoundingClientRect().height<230));if(tool.kind==='ore'){assert.ok(await page.locator('#analysisIdle').isVisible());assert.ok(await page.locator('#ore-analysis').isHidden());}else assert.ok(await page.locator('#analysisIdle').isHidden());}
   const shell=await page.evaluate(()=>{const m=document.querySelector('main'),h=document.querySelector('.site-header'),f=document.querySelector('.site-footer'),r=m.getBoundingClientRect(),s=getComputedStyle(m),b=h.querySelector('.site-brand').getBoundingClientRect(),n=h.querySelector('nav').getBoundingClientRect(),fr=f.getBoundingClientRect(),fs=getComputedStyle(f);return {left:r.left+parseFloat(s.paddingLeft),right:r.right-parseFloat(s.paddingRight),brand:b.left,nav:n.right,footerLeft:fr.left+parseFloat(fs.paddingLeft),footerRight:fr.right-parseFloat(fs.paddingRight)};});assert.ok(Math.abs(shell.left-shell.brand)<=2&&Math.abs(shell.right-shell.nav)<=2&&Math.abs(shell.left-shell.footerLeft)<=2&&Math.abs(shell.right-shell.footerRight)<=2,tool.slug+' '+width+' shell '+JSON.stringify(shell));
   if([1920,390].includes(width)&&['pillager-outpost-finder','diamond-finder','seed-map','slime-chunk-finder'].includes(tool.slug)){await page.screenshot({path:'site/results/editorial/whole-'+tool.slug+'-'+width+'.png',fullPage:true});}assert.ok(geom.heading>=23&&geom.body>=15&&geom.line>=24);
   if(width>750){assert.ok(geom.aside.left>geom.main.right+10);assert.ok(geom.aside.width>=210);}else assert.ok(geom.aside.top>=geom.main.bottom+12);
   assert.equal(await g.locator('.editorial-faq').getAttribute('open'),'');await g.locator('.editorial-faq summary').click();assert.equal(await g.locator('.editorial-faq').getAttribute('open'),null);await g.locator('.editorial-faq summary').click();assert.ok(await g.locator('.editorial-faq p').isVisible());
   if([1440,390].includes(width))await g.screenshot({path:'site/results/editorial/'+tool.slug+'-'+width+'.png'});
   report.push({slug:tool.slug,width,alignedSections:rails.sections.length,guideWidth:geom.width,mainWidth:geom.main.width,asideWidth:geom.aside.width,heading:geom.heading,body:geom.body,line:geom.line});
  }
  for(const slug of ['accuracy','about','privacy','terms','disclaimer']){
   await page.goto(base+'/'+slug+'/');const overflow=await page.evaluate(()=>({width:innerWidth,scroll:document.documentElement.scrollWidth,culprits:Array.from(document.querySelectorAll('main *')).filter(e=>{const b=e.getBoundingClientRect();return b.width>0&&b.right>innerWidth+2&&!e.closest('.guide-table')}).slice(0,10).map(e=>({tag:e.tagName,cls:e.className,right:e.getBoundingClientRect().right}))}));assert.ok(overflow.scroll<=width+2,slug+' '+width+' '+JSON.stringify(overflow));const head=page.locator('.document-heading');assert.equal(await head.evaluate(e=>getComputedStyle(e).display),'block');assert.equal(await head.evaluate(e=>getComputedStyle(e).backgroundColor),'rgba(0, 0, 0, 0)');assert.equal(await page.locator('h1').count(),1);
   if([1440,390].includes(width))await page.locator(slug==='accuracy'?'.reference-guide':'.document-guide').first().screenshot({path:'site/results/editorial/'+slug+'-'+width+'.png'});
   report.push({slug,width,overflow:false});
  }
 }
 assert.deepEqual(errors,[]);assert.equal(report.length,207);console.log('V183_ALIGNED_LAYOUT_PASS',JSON.stringify({cases:report.length,tools:18,informationPages:5,widths:[1920,1440,1024,900,768,751,750,390,320],screenshots:54,alignedToolPages:162,faq:true,errors:0}));
}finally{fs.writeFileSync('site/results/editorial/layout.json',JSON.stringify(report,null,2));await browser.close();}
