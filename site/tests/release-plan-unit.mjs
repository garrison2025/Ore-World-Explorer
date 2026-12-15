import assert from 'node:assert/strict';
import {PUBLIC_PATHS,PREVIEW_ORIGIN,pageSeo,releasePlan} from '../src/lib/seo.mjs';
const origin='https://example.test',p=releasePlan(origin);
assert.equal(PUBLIC_PATHS.length,24);
assert.equal(new Set(PUBLIC_PATHS).size,24);
assert.equal(Object.keys(p.canonicalByPath).length,24);
assert.deepEqual(Object.values(p.canonicalByPath),PUBLIC_PATHS.map(v=>origin+v));
assert.deepEqual([...p.sitemapXml.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m=>m[1]),Object.values(p.canonicalByPath));
assert.equal(p.robotsTxt,'User-agent: *\nAllow: /\nSitemap: https://example.test/sitemap.xml\n');
const blocks=p.headersTxt.trim().split(/\n\n+/);
assert.equal(blocks.length,25);
assert.equal(blocks[0],'/*\n  X-Robots-Tag: noindex, nofollow\n  X-Content-Type-Options: nosniff\n  Referrer-Policy: no-referrer\n  X-Frame-Options: SAMEORIGIN');
assert.deepEqual(blocks.slice(1),PUBLIC_PATHS.map(v=>origin+v+'\n  ! X-Robots-Tag'));
assert.ok(!p.headersTxt.includes('https://example.test/*'));
assert.ok(!p.headersTxt.includes(PREVIEW_ORIGIN+'/'));
assert.ok(!p.headersTxt.includes(origin+'/404.html'));
assert.deepEqual(p.bulkRedirects,[
 {sourceUrl:'ore-world-explorer.pages.dev',targetUrl:origin,statusCode:301,preserveQueryString:true,subpathMatching:true,preservePathSuffix:true,includeSubdomains:false},
 {sourceUrl:'www.example.test',targetUrl:origin,statusCode:301,preserveQueryString:true,subpathMatching:true,preservePathSuffix:true,includeSubdomains:false}
]);
for(const bad of ['http://example.test','https://example.test/path','https://example.test/?q=1','https://example.test/#x','https://user@example.test','https://example.test:8443','https://ore-world-explorer.pages.dev','https://branch.ore-world-explorer.pages.dev','https://pages.dev','https://www.example.test','https://127.0.0.1','https://bad_underscore.test','https://example.test.','https://*.test'])assert.throws(()=>releasePlan(bad),bad);
for(const path of PUBLIC_PATHS){const preview=pageSeo({path,title:'Fixture',description:'Fixture'}),production=pageSeo({path,title:'Fixture',description:'Fixture',origin,production:true});assert.equal(preview.robots,'noindex,nofollow');assert.equal(preview.canonical,null);assert.equal(production.canonical,p.canonicalByPath[path]);assert.equal(production.robots,'index,follow');}
for(const path of ['/404.html','/missing/','/bedrock-ore-finder/']){const e=pageSeo({path,title:'Missing',description:'Missing',origin,production:true});assert.equal(e.robots,'noindex,nofollow');assert.equal(e.canonical,null);}
console.log('RELEASE_CONFIG_UNIT_PASS',JSON.stringify({routes:24,headerBlocks:25,redirects:2,invalidOrigins:15,previewDefault:true,unknownNoindex:true,fixtureOnly:true}));
