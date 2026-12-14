import {chromium} from 'playwright-core';import assert from 'node:assert/strict';import fs from 'node:fs';
const browser=await chromium.launch({executablePath:process.env.CHROME,headless:true,args:['--no-sandbox']});
const base='http://127.0.0.1:8765';
try{
 const context=await browser.newContext({viewport:{width:1280,height:900},acceptDownloads:true});const page=await context.newPage();const pin=JSON.parse(fs.readFileSync('site/dist/pins/26.4.json','utf8'));const official='https://piston-data.mojang.com/v1/objects/'+pin.sha1+'/client.jar';const requests=[],responses=[],unexpected=[],errors=[];
 page.on('pageerror',e=>errors.push(e.message));context.on('request',r=>{if(r.url()===official)requests.push({range:r.headers().range,method:r.method(),referer:r.headers().referer??null});else if(!r.url().startsWith(base+'/'))unexpected.push(r.url());});
 context.on('response',r=>{if(r.url()===official)responses.push({status:r.status(),length:Number(r.headers()['content-length']??0)});});
 await context.route('**/*',r=>r.request().url().startsWith(base+'/')||r.request().url()===official?r.continue():r.abort());
 await page.goto(base+'/diamond-finder/');await page.locator('#choose-cache').click();await page.locator('#prepare-data').click();
 const wait=()=>page.waitForFunction(()=>/^(Data ready|Preparation failed|Data verified,)/.test(document.getElementById('setup-result').textContent),{},{timeout:120000});
 await wait();assert.match(await page.locator('#setup-result').innerText(),/Verified local cache unavailable/);assert.equal(requests.length,0);
 await page.locator('#choose-official').click();assert.equal(await page.locator('#source').inputValue(),'official');assert.equal(requests.length,0,'selection alone must not download');
 await page.locator('#prepare-data').click();await wait();const direct=await page.locator('#setup-result').innerText();
 console.log('E50_OFFICIAL_RESULT',JSON.stringify({message:direct,requests:requests.length,responses:responses.length,statuses:[...new Set(responses.map(r=>r.status))],rangeBytes:responses.reduce((s,r)=>s+r.length,0)}));
 assert.match(direct,/^Data ready/);assert.ok(requests.length>0);assert.ok(requests.every(r=>r.method==='GET'&&/^bytes=\d+-\d+$/.test(r.range)&&r.referer===null));assert.ok(responses.length>0&&responses.every(r=>r.status===206));assert.equal(await page.locator('#source').inputValue(),'cache-only');
 const n=requests.length;
 await page.locator('#choose-cache').click();await page.locator('#prepare-data').click();await wait();assert.match(await page.locator('#setup-result').innerText(),/^Data ready/);assert.equal(requests.length,n,'cache preparation made official requests');
 await page.goto(base+'/diamond-finder/');await page.locator('#radius').selectOption('0');await page.locator('#scan').click();await page.waitForFunction(()=>document.getElementById('status').textContent.startsWith('Complete ·'),{},{timeout:120000});assert.equal(requests.length,n,'cached scan made official requests');
 const d1=await page.locator('#list').innerText();
 await page.locator('#source').selectOption('local');await page.locator('#jar').setInputFiles(process.env.JAR_PATH);await page.locator('#scan').click();await page.waitForFunction(()=>document.getElementById('status').textContent.startsWith('Complete ·'),{},{timeout:120000});assert.equal(await page.locator('#list').innerText(),d1);assert.equal(requests.length,n);
 await page.locator('#source').selectOption('local');await page.locator('#jar').setInputFiles({name:'wrong.jar',mimeType:'application/java-archive',buffer:Buffer.from('not a jar')});await page.locator('#prepare-data').click();await wait();assert.match(await page.locator('#setup-result').innerText(),/does not match selected official version/);assert.equal(requests.length,n);
 await page.locator('#choose-cache').click();await page.locator('#prepare-data').click();await page.locator('#cancel').click();assert.match(await page.locator('#setup-result').innerText(),/cancelled/i);await page.locator('#prepare-data').click();await wait();assert.match(await page.locator('#setup-result').innerText(),/^Data ready/);assert.equal(requests.length,n);
 assert.deepEqual(unexpected,[]);assert.deepEqual(errors,[]);await page.screenshot({path:'site/results/e50-ready.png',fullPage:true});
 console.log('E50_DATA_DELIVERY_PASS',JSON.stringify({version:'26.4',entries:Object.keys(pin.files).length,uncompressedBytes:Object.values(pin.files).reduce((s,r)=>s+r.size,0),rangeRequests:n,rangeResponseBytes:responses.reduce((s,r)=>s+r.length,0),cacheReuse:true,wrongJarRejected:true,cancelRecovery:true,localResultParity:true,unrelatedExternalRequests:0,commercialPermission:false}));
}finally{await browser.close();}
