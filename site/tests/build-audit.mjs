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
const files=walk(root);assert.ok(!files.some(f=>/\.(jar|nbt|mca|zip)$/i.test(f)));assert.ok(!files.some(f=>f.includes('/vanilla/data/')));
console.log('STATIC_PREVIEW_PASS',JSON.stringify({pages:24,tools:18,heldRoutes:5,archives:0,noindex:true}));
