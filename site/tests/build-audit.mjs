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
