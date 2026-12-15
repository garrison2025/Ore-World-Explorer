import fs from 'node:fs';
import assert from 'node:assert/strict';
import {tools} from '../src/lib/tools.ts';
const root=new URL('../dist/',import.meta.url);
for(const slug of ['',...tools.map(t=>t.slug),'accuracy','about','privacy','terms','disclaimer']){
 const page=fs.readFileSync(new URL((slug?slug+'/':'')+'index.html',root),'utf8');
 assert.match(page,/noindex,nofollow/);assert.equal((page.match(/<h1[ >]/g)||[]).length,1,slug);
 if(tools.some(t=>t.slug===slug))assert.match(page,/id="(?:query|slimeForm)"/,slug);
}
for(const slug of ['bedrock-ore-finder','spawner-finder','end-gateway-finder','world-save-inspector','nether-portal-calculator','contact'])assert.ok(!fs.existsSync(new URL(slug+'/index.html',root)));
assert.ok(!fs.existsSync(new URL('sitemap.xml',root)));assert.match(fs.readFileSync(new URL('robots.txt',root),'utf8'),/Disallow: \/\s/);
function walk(url){return fs.readdirSync(url,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(new URL(e.name+'/',url)):[new URL(e.name,url).pathname]);}
const files=walk(root);
// Check generated pages and static resources, including same-page and cross-page fragments.
// External URLs are deliberately outside this offline check.
const origin='https://preview.invalid';
const routes=['',...tools.map(t=>t.slug),'accuracy','about','privacy','terms','disclaimer'];
const pages=new Map(routes.map(s=>['/'+(s?s+'/':''),new URL((s?s+'/':'')+'index.html',root)]));
assert.ok(fs.existsSync(new URL('404.html',root)),'Cloudflare custom error document missing');
pages.set('/404.html',new URL('404.html',root));
let localLinks=0,fragments=0;
for(const [route,file] of pages){
 const html=fs.readFileSync(file,'utf8');
 assert.match(html,/noindex,nofollow/,route);
 const ids=new Set(Array.from(html.matchAll(/\sid="([^"]+)"/g),m=>m[1]));
 for(const m of html.matchAll(/<(?:a|link|script|img|source)\b[^>]*?\s(?:href|src)="([^"]+)"/gi)){
  const raw=m[1].replaceAll('&amp;','&');
  const url=new URL(raw,origin+route);if(url.origin!==origin)continue;
  const target=url.pathname;localLinks++;
  if(pages.has(target)){
   if(url.hash){const id=decodeURIComponent(url.hash.slice(1));const targetIds=target===route?ids:new Set(Array.from(fs.readFileSync(pages.get(target),'utf8').matchAll(/\sid="([^"]+)"/g),x=>x[1]));assert.ok(targetIds.has(id),route+' broken fragment '+raw);fragments++;}
  }else{
   assert.ok(!target.endsWith('/'),route+' unknown route '+raw);
   const asset=new URL('.'+target,root);assert.ok(fs.existsSync(asset)&&fs.statSync(asset).isFile(),route+' missing static resource '+raw);
   assert.ok(!target.endsWith('/index.html'),route+' noncanonical page link '+raw);
  }
 }
}
assert.match(fs.readFileSync(pages.get('/404.html'),'utf8'),/<h1>This page is not available\.<\/h1>/);
console.log('STATIC_LINK_INTEGRITY_PASS',JSON.stringify({contentPages:24,errorDocument:1,localLinks,fragments,scope:'generated HTML href/src and local fragment targets'}));
// Extend the existing asset audit: never publish the original asset/datapack
// directories or archive formats; the only JSON files in the static site are
// the three integrity-only manifests. This is a publication check, not legal clearance.
assert.ok(!files.some(f=>/\.(jar|nbt|mca|mcr|mcworld|mcpack|zip)$/i.test(f)));
assert.ok(!files.some(f=>/\/(?:data|assets)\/minecraft\/|\/vanilla\/data\/|\/datapacks?\//i.test(f)));
const pins=['1.21.11','26.3','26.4'];
assert.deepEqual(files.filter(f=>f.endsWith('.json')).map(f=>f.split('/').slice(-2).join('/')).sort(),pins.map(v=>'pins/'+v+'.json').sort());
for(const v of pins){
 const pin=JSON.parse(fs.readFileSync(new URL('pins/'+v+'.json',root),'utf8'));
 assert.deepEqual(Object.keys(pin).sort(),['files','inventoryHash','sha1','size','version']);assert.equal(pin.version,v);
 assert.match(pin.sha1,/^[a-f0-9]{40}$/);assert.match(pin.inventoryHash,/^[a-f0-9]{64}$/);
 assert.ok(Number.isSafeInteger(pin.size)&&pin.size>0);assert.ok(Object.keys(pin.files).length>0);
 for(const [name,rec] of Object.entries(pin.files)){
  assert.match(name,/^data\/minecraft\/(?:worldgen|tags|structure)\//);
  assert.deepEqual(Object.keys(rec).sort(),['sha256','size']);assert.match(rec.sha256,/^[a-f0-9]{64}$/);
  assert.ok(Number.isSafeInteger(rec.size)&&rec.size>=0);
 }
}
assert.match(fs.readFileSync(new URL('NOTICE.txt',root),'utf8'),/not Minecraft game data/);
assert.ok(fs.existsSync(new URL('seedcraft/LICENSE',root)));
console.log('E56_PUBLICATION_ASSET_CHECK',JSON.stringify({integrityOnlyPins:3,notice:true,originalAssetDirectories:0,scope:'paths and manifest schemas, not content-level licensing review'}));
const headers=fs.readFileSync(new URL('_headers',root),'utf8');assert.match(headers,/^\/\*\s*\n/m);assert.match(headers,/X-Robots-Tag: noindex, nofollow/);assert.match(headers,/X-Content-Type-Options: nosniff/);assert.match(headers,/Referrer-Policy: no-referrer/);assert.match(headers,/X-Frame-Options: SAMEORIGIN/);
console.log('STATIC_PREVIEW_PASS',JSON.stringify({pages:24,tools:18,heldRoutes:5,archives:0,noindex:true}));
