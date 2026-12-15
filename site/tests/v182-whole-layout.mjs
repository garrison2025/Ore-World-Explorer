import {chromium} from 'playwright-core';
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {tools} from '../src/lib/tools.ts';
const base='https://ore-world-explorer.pages.dev';
const out='site/results/whole-layout';
fs.mkdirSync(out,{recursive:true});
const browser=await chromium.launch({executablePath:process.env.CHROME,headless:true,args:['--no-sandbox']});
const pages=[{slug:'',kind:'home'},...tools,...['accuracy','about','privacy','terms','disclaimer'].map(slug=>({slug,kind:'info'}))];
const report={revision:'atlas-v18.2',base,initial:[],computed:[],issues:[],errors:[],unexpected:[]};
const widths=[1920,1440,1024,768,390,320];
const ctx=await browser.newContext({viewport:{width:1440,height:1000},acceptDownloads:true});
ctx.on('request',r=>{const u=r.url();if(!u.startsWith(base+'/')&&!u.startsWith('https://piston-data.mojang.com/v1/objects/')&&!u.startsWith('blob:'))report.unexpected.push(u);});
const page=await ctx.newPage();page.on('pageerror',e=>report.errors.push({url:page.url(),error:e.message}));
const inspect=async(p)=>p.evaluate(()=>{
 const main=document.querySelector('#main-content'),header=document.querySelector('.site-header'),brand=header.querySelector('.site-brand'),nav=header.querySelector('nav'),foot=document.querySelector('.site-footer'),fnav=foot.querySelector('nav'),fp=foot.querySelector('p');
 const rect=e=>{if(!e)return null;const b=e.getBoundingClientRect();return {left:Math.round(b.left*10)/10,right:Math.round(b.right*10)/10,top:Math.round((b.top+scrollY)*10)/10,bottom:Math.round((b.bottom+scrollY)*10)/10,width:Math.round(b.width*10)/10,height:Math.round(b.height*10)/10};};
 const visible=e=>e.getClientRects().length&&getComputedStyle(e).visibility!=='hidden';
 const m=rect(main),s=getComputedStyle(main),rail={left:m.left+parseFloat(s.paddingLeft),right:m.right-parseFloat(s.paddingRight)};
 const sections=[...main.children].filter(e=>visible(e)&&!['SCRIPT','STYLE','LINK'].includes(e.tagName)).map(e=>({key:e.id||e.className||e.tagName,...rect(e)}));
 const buttons=[...document.querySelectorAll('main button,main select,main input:not([type=checkbox]),main summary,.site-header nav a,.site-footer nav a')].filter(visible);
 const clipped=buttons.filter(e=>e.tagName!=='SELECT'&&e.tagName!=='INPUT'&&e.scrollWidth>e.clientWidth+3).map(e=>({key:e.id||e.textContent.trim().slice(0,80),client:e.clientWidth,scroll:e.scrollWidth})).slice(0,30);
 const offscreen=buttons.filter(e=>{const b=e.getBoundingClientRect();return b.left< -2||b.right>innerWidth+2;}).map(e=>({key:e.id||e.textContent.trim().slice(0,80),...rect(e)})).slice(0,20);
 const h=rect(header),b=rect(brand),n=rect(nav),f=rect(foot),pn=rect(fp),fn=rect(fnav);
 const navOverlap=b.left<n.right&&b.right>n.left&&b.top<n.bottom&&b.bottom>n.top;
 const footerOverlap=pn.left<fn.right&&pn.right>fn.left&&pn.top<fn.bottom&&pn.bottom>fn.top;
 const workspace=main.querySelector(':scope > .workspace'),query=main.querySelector('#query'),map=main.querySelector('.map-panel'),results=main.querySelector('.results');
 const utility=['markers','local-worlds','tool-guide'].map(id=>{const e=document.getElementById(id);return e&&visible(e)?{id,...rect(e)}:null;}).filter(Boolean);
 const marker=document.querySelector('#markers'),markerEditor=document.querySelector('.marker-editor'),markerReview=document.querySelector('.marker-review');
 const mapEl=document.querySelector('#map')||document.querySelector('#slimeCanvas');
 const action=document.querySelector('#wideSearch:not([hidden])')||document.querySelector('#scan')||document.querySelector('#slimeForm button[type=submit]')||document.querySelector('#quickSlime button');
 return {viewport:innerWidth,documentWidth:document.documentElement.scrollWidth,documentHeight:document.documentElement.scrollHeight,rail,header:h,brand:b,nav:n,footer:f,footerText:pn,footerNav:fn,navOverlap,footerOverlap,sections,clipped,offscreen,workspace:rect(workspace),query:rect(query),map:rect(map),results:rect(results),mapCanvas:rect(mapEl),primary:action&&visible(action)?rect(action):null,utility,marker:rect(marker),markerEditor:rect(markerEditor),markerReview:rect(markerReview),emptyMarkers:marker?document.getElementById('markerList').children.length===0:null,completed:document.getElementById('status')?.textContent?.startsWith('Complete')||false};
});
const log=(group,entry)=>{report[group].push(entry);const {slug,width,state,metrics,error}=entry;if(error)report.issues.push({slug,width,state,kind:'execution',detail:error});else{
 if(metrics.documentWidth>width+2)report.issues.push({slug,width,state,kind:'page-overflow',detail:metrics.documentWidth});
 if(metrics.navOverlap||metrics.footerOverlap)report.issues.push({slug,width,state,kind:'navigation-overlap',detail:{header:metrics.navOverlap,footer:metrics.footerOverlap}});
 if(metrics.clipped.length||metrics.offscreen.length)report.issues.push({slug,width,state,kind:'control-overflow-review',detail:{clipped:metrics.clipped,offscreen:metrics.offscreen}});
 if(metrics.workspace){for(const u of metrics.utility){if(Math.abs(u.left-metrics.workspace.left)>2||Math.abs(u.right-metrics.workspace.right)>2)report.issues.push({slug,width,state,kind:'tool-rail-mismatch',detail:u});}}
 if(width>=1440&&slug&&tools.some(t=>t.slug===slug)&&state==='initial'){const left=metrics.brand.left-metrics.rail.left,right=metrics.rail.right-metrics.nav.right;if(Math.abs(left)>24||Math.abs(right)>24)report.issues.push({slug,width,state,kind:'header-rail-review',detail:{left,right}});}
 }console.log('LAYOUT_CASE',JSON.stringify({group,slug,width,state,ok:!error,overflow:metrics?metrics.documentWidth>width+2:null,height:metrics?.documentHeight}));};
const known={
 'structure-finder':[38,45,'0'],'village-finder':[38,45,'0'],'nether-fortress-finder':[15,2,'0'],'bastion-finder':[20,1,'123456789'],'ancient-city-finder':[50,79,'0'],'trial-chamber-finder':[3,13,'123456789'],'end-city-finder':[-76,-37,'0'],'stronghold-finder':[-87,71,'0'],'mineshaft-finder':[-13,-7,'0'],'pillager-outpost-finder':[36,103,'0'],'ruined-portal-finder':[20,9,'0'],'woodland-mansion-finder':[-221,-52,'0']
};
async function go(slug){const r=await page.goto(base+'/'+(slug?slug+'/':''));assert.equal(r.status(),200);assert.equal(await page.locator('meta[name=ui-revision]').getAttribute('content'),report.revision);}
async function snap(slug,width,state){await page.evaluate(()=>scrollTo(0,0));await page.screenshot({path:out+'/'+(slug||'home')+'-'+width+'-'+state+'.jpg',type:'jpeg',quality:82,fullPage:true,animations:'disabled'});}
try{
 for(const width of widths){
  await page.setViewportSize({width,height:width>=768?1000:844});
  for(const item of pages){try{await go(item.slug);await page.evaluate(()=>document.fonts.ready);const metrics=await inspect(page);log('initial',{slug:item.slug||'home',width,state:'initial',metrics});if([1920,390].includes(width))await snap(item.slug,width,'initial');}catch(e){log('initial',{slug:item.slug||'home',width,state:'initial',error:String(e.message).slice(0,800)});}}
 }
 for(const width of [1440,390]){
  await page.setViewportSize({width,height:width===1440?1000:844});
  for(const t of tools){try{await go(t.slug);
   if(t.kind==='formula'){await page.locator('#slimeForm button[type=submit]').click();assert.match(await page.locator('#slimeStatus').innerText(),/16 slime chunks/);}
   else{await page.locator('#radius').selectOption('0');const sample=known[t.slug];if(sample){await page.locator('#seed').fill(sample[2]);await page.locator('#x').fill(String(sample[0]*16+8));await page.locator('#z').fill(String(sample[1]*16+8));await page.locator('#z').press('Tab');}await page.locator('#scan').click();await page.waitForFunction(()=>document.getElementById('cancel').disabled,undefined,{timeout:120000});assert.match(await page.locator('#status').innerText(),/^Complete/);}
   const metrics=await inspect(page);log('computed',{slug:t.slug,width,state:'computed',metrics});await snap(t.slug,width,'computed');
  }catch(e){log('computed',{slug:t.slug,width,state:'computed',error:String(e.message).slice(0,800)});}}
 }
}finally{await ctx.close();await browser.close();fs.writeFileSync(out+'/report.json',JSON.stringify(report,null,2));console.log('V182_WHOLE_LAYOUT_AUDIT',JSON.stringify({initial:report.initial.length,computed:report.computed.length,initialSuccess:report.initial.filter(x=>!x.error).length,computedSuccess:report.computed.filter(x=>!x.error).length,issueCounts:Object.fromEntries([...new Set(report.issues.map(x=>x.kind))].map(k=>[k,report.issues.filter(x=>x.kind===k).length])),errors:report.errors,unexpected:report.unexpected}));}
