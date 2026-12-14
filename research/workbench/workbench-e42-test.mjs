import assert from 'node:assert/strict';
import fs from 'node:fs';
import {slimeGrid} from '../../engine-experiments/slime-chunk.mjs';
import {clusterOre} from './workbench-core.mjs';
import {chromium} from 'playwright-core';
const browser=await chromium.launch({executablePath:process.env.CHROME,headless:true,args:['--no-sandbox']});
try{
 const ctx=await browser.newContext({viewport:{width:1440,height:1000},acceptDownloads:true});
 const errors=[],external=[];
 ctx.on('request',r=>{if(!r.url().startsWith('http://127.0.0.1:8765/'))external.push(r.url());});
 await ctx.route('**/*',r=>r.request().url().startsWith('http://127.0.0.1:8765/')?r.continue():r.abort());
 const page=await ctx.newPage();page.on('pageerror',e=>errors.push(String(e)));
 const base=JSON.parse(fs.readFileSync('results/iron/prediction.json','utf8')),pan=JSON.parse(fs.readFileSync('results/pan/prediction.json','utf8'));
 const waitComplete=async(expected)=>{
   await page.waitForFunction(()=>document.getElementById('status').textContent.startsWith('Complete ·'),{},{timeout:120000});
   assert.equal(Number((await page.locator('#oreCount').innerText()).replaceAll(',','')),expected.points.length);
   assert.equal(await page.locator('#progress').evaluate(e=>e.value===e.max),true);
   assert.ok(await page.locator('#list .result').count()>0);
 };
 await page.goto('http://127.0.0.1:8765/');
 await page.locator('#source').selectOption('local');
 await page.locator('#jar').setInputFiles(process.env.JAR_PATH);
 await page.locator('#scan').click();await waitComplete(base);
 assert.equal(await page.locator('#source').inputValue(),'cache-only');
 const expectedSlime=slimeGrid(base.seed,base.range.split(',').map(Number)).filter(v=>v[2]);
 await page.locator('#showSlime').check();
 await page.locator('#mode').selectOption('slime');
 assert.equal(await page.locator('#list .result').count(),expectedSlime.length);
 if(expectedSlime.length){
  const [d]=await Promise.all([page.waitForEvent('download'),page.locator('#exportJson').click()]);
  const q=JSON.parse(fs.readFileSync(await d.path(),'utf8'));
  assert.deepEqual(q.rows.map(v=>[Math.floor(v.x/16),Math.floor(v.z/16)]).map(JSON.stringify).sort(),expectedSlime.map(v=>v.slice(0,2)).map(JSON.stringify).sort());
 }
 await page.locator('#showSlime').uncheck();await page.locator('#mode').selectOption('cluster');
 
 const exactSection=async(file)=>{
   const [d]=await Promise.all([page.waitForEvent('download'),page.locator('#sectionExport').click()]);
   const q=JSON.parse(fs.readFileSync(await d.path(),'utf8')),expected=JSON.parse(fs.readFileSync(file,'utf8'));
   const rows=q.sections.flatMap(s=>s.columns.flatMap(c=>c.runs.flatMap(([y,n,id])=>Array.from({length:n},(_,i)=>[c.x,y+i,s.z,id]))));
   assert.deepEqual(rows,expected);assert.equal(rows.length,80*384);return rows.length;
 };
 const sectionCells=await exactSection('results/iron/section-reference.json');
 const exposureCheck=async(file)=>{
  const [d]=await Promise.all([page.waitForEvent('download'),page.locator('#exposureExport').click()]);
  const q=JSON.parse(fs.readFileSync(await d.path(),'utf8')),expected=JSON.parse(fs.readFileSync(file,'utf8'));
  assert.deepEqual(q.points.map(JSON.stringify).sort(),expected.map(JSON.stringify).sort());
  const counts=Object.fromEntries(['exposed','buried','unknown'].map(k=>[k,q.points.filter(p=>p[4]===k).length]));
  return counts;
 };
 const exposureCounts=await exposureCheck('results/iron/exposure-reference.json');
 await page.locator('#mode').selectOption('ore');
 for(const status of ['exposed','buried','unknown']){
  await page.locator('#exposure').selectOption(status);
  const text=await page.locator('#listMeta').innerText();
  assert.equal(Number(text.split(' results')[0].replaceAll(',','')),exposureCounts[status]);
 }
 await page.locator('#exposure').selectOption('all');
 await page.locator('#mode').selectOption('cluster');
 
 const heightSum=()=>page.locator('#densityTable tbody tr').evaluateAll(rows=>rows.reduce((n,r)=>n+Number(r.cells[1].textContent),0));
 assert.equal(await heightSum(),base.points.length);
 await page.locator('#family').selectOption('iron');
 assert.equal(await heightSum(),base.points.filter(p=>/:(deepslate_)?iron_ore$|:raw_iron_block$/.test(p[3])).length);
 const counts=new Map();
 for(const p of base.points.filter(p=>/:(deepslate_)?iron_ore$|:raw_iron_block$/.test(p[3]))){
  const y=Math.floor(p[1]/8)*8;counts.set(y,(counts.get(y)??0)+1);
 }
 const best=[...counts].sort((a,b)=>b[1]-a[1]||a[0]-b[0])[0];
 assert.ok(best);
 assert.match(await page.locator('#localBest').innerText(),new RegExp('Y '+best[0]+' to '+(best[0]+7)));
 await page.locator('#applyBest').click();assert.equal(await page.locator('#minY').inputValue(),String(best[0]));assert.equal(await page.locator('#maxY').inputValue(),String(best[0]+7));
 await page.locator('#minY').fill('-64');await page.locator('#minY').press('Tab');await page.locator('#maxY').fill('319');await page.locator('#maxY').press('Tab');
 await page.locator('#guideFamily').selectOption('diamond');
 assert.equal(await page.locator('#guideRows tr').count(),8);
 await page.locator('#guideFamily').selectOption('ancient_debris');
 assert.equal(await page.locator('#guideRows tr').count(),2);
 
 await page.locator('#family').selectOption('all');
 await page.locator('#worldLabel').fill('Iron research world');
 await page.locator('#saveWorld').click();
 await page.locator('#favorites .project-row').filter({hasText:'Iron research world'}).waitFor();
 await page.locator('#history .project-row').first().waitFor();
 const groups=clusterOre(base.points,base.range.split(',').map(Number));
 assert.equal(Number((await page.locator('#clusterCount').innerText()).replaceAll(',','')),groups.length);
 assert.equal(await page.locator('#mode').inputValue(),'cluster');
 await page.locator('#sort').selectOption('3d');await page.locator('#next').click();
 assert.match(await page.locator('#selected').innerText(),/cluster/);
 await page.getByRole('button',{name:'Mark visible blocks',exact:true}).click();
 assert.ok(await page.getByRole('button',{name:'Unmark visible blocks',exact:true}).isVisible());
 await page.locator('#next').click();assert.ok(await page.getByRole('button',{name:'Mark visible blocks',exact:true}).isVisible());
 const [jsonDownload]=await Promise.all([page.waitForEvent('download'),page.locator('#exportJson').click()]);
 const json=JSON.parse(fs.readFileSync(await jsonDownload.path(),'utf8'));
 assert.equal(json.seed,base.seed);assert.equal(json.mode,'cluster');assert.equal(json.rows.length,groups.length);
 const actual=json.rows.flatMap(v=>v.members).map(JSON.stringify).sort();
 assert.deepEqual(actual,base.points.map(JSON.stringify).sort());
 for(const row of json.rows){assert.ok(Math.abs(row.distance3d-Math.hypot(row.x-json.origin.x,row.y-json.origin.y,row.z-json.origin.z))<1e-9);}
 const [pngDownload]=await Promise.all([page.waitForEvent('download'),page.locator('#exportPng').click()]);
 assert.equal(fs.readFileSync(await pngDownload.path()).subarray(0,8).toString('hex'),'89504e470d0a1a0a');
 await page.locator('#mode').selectOption('ore');await page.locator('#sort').selectOption('distance');
 await page.locator('#next').click();
 await page.getByRole('button',{name:'Mark ore',exact:true}).click();
 assert.ok(await page.getByRole('button',{name:'Unmark ore',exact:true}).isVisible());
 assert.equal(await page.evaluate(()=>Object.keys(localStorage).filter(k=>k.startsWith('ore-research-progress-v1:')).length),1);
 await page.locator('#family').selectOption('iron');
 assert.ok(await page.locator('#list .result').count()>0);
 await page.locator('#mode').selectOption('vein');
 assert.ok(await page.locator('#list .result').count()>0);
 await page.locator('#zoomIn').click();await page.locator('#resetView').click();
 await page.locator('#showBiome').uncheck();await page.locator('#showBiome').check();
 await page.locator('#mode').selectOption('ore');
 const [download]=await Promise.all([page.waitForEvent('download'),page.locator('#export').click()]);
 assert.equal(download.suggestedFilename(),'ore-world-results.csv');
 const csv=fs.readFileSync(await download.path(),'utf8');
 assert.ok(csv.startsWith('seed,version,dimension,type,name,x,y,z,horizontal_distance,marked'));
 assert.ok(csv.includes('"26.4","overworld","ore"'));
 assert.ok(csv.includes("\"'-4172144997902289642\""));
 await page.screenshot({path:'results/workbench-desktop.png',fullPage:true});
 await page.locator('[data-pan="1,0"]').click();await waitComplete(pan);await exposureCheck('results/pan/exposure-reference.json');
 assert.equal(await page.locator('#x').inputValue(),'856');
 // Profile change invalidates old results.
 await page.locator('#seed').fill('9223372036854775808');
 await page.locator('#seed').press('Tab');await page.locator('#scan').click();
 assert.match(await page.locator('#status').innerText(),/signed 64-bit/);
 await page.locator('#seed').fill('-4172144997902289642');await page.locator('#x').fill('840');await page.locator('#x').press('Tab');
 await page.locator('#scan').click();await page.locator('#cancel').click();
 assert.match(await page.locator('#status').innerText(),/Cancelled/);
 await page.locator('#scan').click();await waitComplete(base);
 await page.locator('#clear').click();assert.equal(await page.locator('#oreCount').innerText(),'—');assert.ok(await page.locator('#export').isDisabled());
 await page.locator('#scan').click();await waitComplete(base);
 await page.locator('#z').fill('1625');await page.locator('#z').press('Tab');
 await page.locator('#scan').click();await waitComplete(base);
 await exactSection('results/section-next/section-reference.json');
 await page.reload();
 await page.locator('#favorites .project-row').filter({hasText:'Iron research world'}).waitFor();
 await page.locator('#favorites .project-row').filter({hasText:'Iron research world'}).getByRole('button',{name:'Restore',exact:true}).click();
 assert.equal(await page.locator('#z').inputValue(),'1624');
 assert.equal(await page.locator('#oreCount').innerText(),'—');
 await page.locator('#scan').click();await waitComplete(base);
 await exactSection('results/iron/section-reference.json');
 await page.locator('#favorites .project-row').filter({hasText:'Iron research world'}).getByRole('button',{name:'Delete',exact:true}).click();
 await page.waitForFunction(()=>document.getElementById('favorites').textContent==='None yet.');
 await page.locator('#clearHistory').click();
 await page.waitForFunction(()=>document.getElementById('history').textContent==='None yet.');
 await page.setViewportSize({width:390,height:844});await page.screenshot({path:'results/workbench-mobile.png',fullPage:true});
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'mobile horizontal overflow');
 
 const fresh=await browser.newContext({viewport:{width:390,height:844},acceptDownloads:true});
 const requests=[];fresh.on('request',r=>requests.push(r.url()));
 await fresh.route('**/*',r=>r.request().url().startsWith('http://127.0.0.1:8765/')?r.continue():r.abort());
 const slime=await fresh.newPage();
 await slime.goto('http://127.0.0.1:8765/slime.html');
 await slime.locator('#slimeSeed').fill('-9223372036854775808');
 await slime.locator('#slimeX').fill('-1');await slime.locator('#slimeZ').fill('-17');
 await slime.locator('#slimeRadius').selectOption('15');
 await slime.getByRole('button',{name:'Find slime chunks'}).click();
 const truth=slimeGrid('-9223372036854775808',[-16,-17,14,13]).filter(v=>v[2]);
 assert.equal(await slime.locator('#slimeList p').count(),truth.length);
 assert.equal(await slime.locator('#slimeStatus').innerText(),truth.length+' slime chunks / 961 checked');
 const [sd]=await Promise.all([slime.waitForEvent('download'),slime.locator('#slimeExport').click()]);
 const actualSlime=fs.readFileSync(await sd.path(),'utf8').trim().split(/\r?\n/).slice(1).map(r=>r.split(',').slice(0,2).map(Number)).map(JSON.stringify).sort();
 assert.deepEqual(actualSlime,truth.map(v=>v.slice(0,2)).map(JSON.stringify).sort());
 await slime.locator('#slimeSeed').fill('9223372036854775808');
 await slime.getByRole('button',{name:'Find slime chunks'}).click();assert.match(await slime.locator('#slimeStatus').innerText(),/Invalid Java slime query/);
 assert.ok(await slime.locator('#slimeExport').isDisabled());
 assert.ok(await slime.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
 assert.ok(requests.every(u=>u.startsWith('http://127.0.0.1:8765/')&&!/\/pins\/|\/seedcraft\/|\.jar(?:\?|$)/.test(u)));
 await fresh.close();
 assert.equal(external.length,0);assert.deepEqual(errors,[]);
 console.log('WORKBENCH_SUMMARY',JSON.stringify({version:'26.4',fullQueries:6,localBestBand:true,versionGuide:true,slimeMap:true,standaloneSlimeQueries:961,standaloneSlimePositive:truth.length,standaloneNoGameData:true,exposureCounts,exposureParity:true,exposurePanParity:true,exposureFilter:true,sectionCells,sectionParity:true,sectionCacheZIsolation:true,densityCounts:true,worldRestoreDelete:true,historyClear:true,clusters:groups.length,clusterMembersExact:true,groupProgress:true,distance3d:true,jsonExport:true,pngExport:true,clearRecovery:true,basePoints:base.points.length,panPoints:pan.points.length,localProgress:true,filteredCsv:true,invalidSeedRejected:true,cancelRecovery:true,mobileViewportNoOverflow:true,externalRequests:0,scope:'CI Chromium and mobile viewport only; no physical device or production approval'}));
}finally{await browser.close();}
