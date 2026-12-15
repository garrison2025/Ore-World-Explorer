import fs from 'node:fs';
import assert from 'node:assert/strict';
import {tools} from '../src/lib/tools.ts';
import {editorial} from '../src/lib/editorial.ts';
import {PUBLIC_PATHS,PREVIEW_ORIGIN,pageSeo,releasePlan,jsonLd} from '../src/lib/seo.mjs';
const root=new URL('../dist/',import.meta.url);
const plan=releasePlan('https://example.test');
assert.equal(PUBLIC_PATHS.length,24);
assert.equal(new Set(PUBLIC_PATHS).size,24);
assert.equal(Object.keys(plan.canonicalByPath).length,24);
assert.deepEqual([...plan.sitemapXml.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m=>m[1]),PUBLIC_PATHS.map(p=>'https://example.test'+p));
assert.match(plan.robotsTxt,/Sitemap: https:\/\/example\.test\/sitemap\.xml/);
for(const bad of ['http://example.test','https://example.test/path','https://example.test/?q=1','https://ore-world-explorer.pages.dev','https://example.test/#x','https://user@example.test'])assert.throws(()=>releasePlan(bad));
assert.ok(jsonLd({name:'</script>'}).includes('\\u003c'));
let schemaPages=0,appSchemas=0,breadcrumbs=0,websiteSchemas=0;
for(const path of PUBLIC_PATHS){
 const html=fs.readFileSync(new URL(path.slice(1)+'index.html',root),'utf8');
 const matches=[...html.matchAll(/<script\b[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g)];
 assert.equal(matches.length,1,path+' schema count');
 const schema=JSON.parse(matches[0][1]);assert.equal(schema['@context'],'https://schema.org');
 const graph=schema['@graph'],page=graph.find(v=>v['@type']==='WebPage'),t=tools.find(v=>path==='/'+v.slug+'/');
 assert.equal(page.url,PREVIEW_ORIGIN+path,path);assert.equal(page.inLanguage,'en');assert.ok(page.name&&page.description);
 assert.equal(page.isPartOf['@id'],PREVIEW_ORIGIN+'/#website');
 assert.ok(html.includes('property="og:url" content="'+PREVIEW_ORIGIN+path+'"'),path+' OG URL');
 assert.match(html,/name="robots" content="noindex,nofollow"/);assert.ok(!/rel="canonical"/.test(html),path);
 const app=graph.find(v=>v['@type']==='WebApplication'),crumb=graph.find(v=>v['@type']==='BreadcrumbList'),website=graph.find(v=>v['@type']==='WebSite');
 if(path==='/'){assert.equal(website.url,PREVIEW_ORIGIN+'/');websiteSchemas++;}else assert.equal(website,undefined);
 if(t){assert.equal(app.name,t.title);assert.equal(app.url,page.url);assert.equal(app.description,editorial[t.slug].description);assert.equal(app.isAccessibleForFree,true);assert.equal(crumb.itemListElement[0].item,PREVIEW_ORIGIN+'/');assert.equal(crumb.itemListElement[1].item,page.url);assert.equal(crumb.itemListElement[1].name,t.title);assert.ok(html.includes('aria-label="Breadcrumb"'));assert.equal(page.mainEntity['@id'],app['@id']);assert.equal(page.breadcrumb['@id'],crumb['@id']);appSchemas++;breadcrumbs++;}
 else{assert.equal(app,undefined);assert.equal(crumb,undefined);}
 assert.ok(!/aggregateRating|reviewCount|SearchAction|FAQPage|"offers"/.test(matches[0][1]));
 const release=pageSeo({path,title:page.name,description:page.description,tool:t,origin:plan.origin,production:true});
 assert.equal(release.canonical,plan.canonicalByPath[path]);assert.equal(release.robots,'index,follow');assert.ok(!JSON.stringify(release.schema).includes(PREVIEW_ORIGIN));
 schemaPages++;
}
const missing=fs.readFileSync(new URL('404.html',root),'utf8');assert.ok(!missing.includes('application/ld+json'));assert.ok(!/rel="canonical"/.test(missing));assert.match(missing,/noindex,nofollow/);
assert.equal(pageSeo({path:'/404/',title:'Missing',description:'Missing',origin:plan.origin,production:true}).robots,'noindex,nofollow');
assert.ok(!fs.existsSync(new URL('sitemap.xml',root)));
assert.match(fs.readFileSync(new URL('_headers',root),'utf8'),/X-Robots-Tag: noindex, nofollow/);
assert.match(fs.readFileSync(new URL('robots.txt',root),'utf8'),/Disallow: \/\s/);
console.log('V151_SEO_RELEASE_PASS',JSON.stringify({schemaPages,websiteSchemas,appSchemas,breadcrumbs,productionCanonicalFixture:24,sitemapFixture:24,previewNoindex:true,previewSitemap:false,unsupportedClaims:0,actualProductionDomain:false}));
