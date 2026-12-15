import fs from 'node:fs';
import {resolve4,resolve6,resolveMx} from 'node:dns/promises';
import assert from 'node:assert/strict';
import {PUBLIC_PATHS,releasePlan,PREVIEW_ORIGIN} from '../src/lib/seo.mjs';
const cfg=JSON.parse(fs.readFileSync('config/release-target.json','utf8'));
assert.equal(cfg.origin,'https://orefindertools.com');
assert.equal(cfg.releaseMode,'preview');assert.equal(cfg.indexingApproved,false);
const plan=releasePlan(cfg.origin),out={target:cfg,plan,hosts:[],routes:[],dns:[]};
fs.mkdirSync('results/domain-readiness',{recursive:true});
const host=new URL(cfg.origin).hostname;
for(const h of [host,'www.'+host])for(const [type,fn] of [['A',resolve4],['AAAA',resolve6],['MX',resolveMx]]){try{out.dns.push({host:h,type,records:await fn(h)});}catch(e){out.dns.push({host:h,type,error:e.code||String(e)});}}
async function probe(url){
 try{const r=await fetch(url,{redirect:'manual',signal:AbortSignal.timeout(20000),headers:{'User-Agent':'OreWorldExplorerReleaseCheck/1.0'}}),html=await r.text();return {url,status:r.status,location:r.headers.get('location'),robotsHeader:r.headers.get('x-robots-tag'),server:r.headers.get('server'),title:html.match(/<title>([^<]*)<\/title>/)?.[1],robots:html.match(/<meta name="robots" content="([^"]*)"/)?.[1],revision:html.match(/<meta name="ui-revision" content="([^"]*)"/)?.[1],canonical:html.match(/<link rel="canonical" href="([^"]*)"/)?.[1],oreMap:html.includes('Interactive Ore Map'),contact:html.includes('mailto:'+cfg.contact),body: url.endsWith('/robots.txt')?html.slice(0,1000):undefined};}
 catch(e){return {url,error:String(e.cause?.code||e.message)};}
}
for(const o of [cfg.origin,'https://www.'+host,PREVIEW_ORIGIN,'http://'+host,'http://www.'+host]){
 out.hosts.push(await probe(o+'/ore-finder/?domaincheck=1'));
 out.hosts.push(await probe(o+'/'));
}
out.routes.push(...await Promise.all(PUBLIC_PATHS.map(p=>probe(cfg.origin+p))));
for(const p of ['/robots.txt','/sitemap.xml','/404.html','/release-check-missing-123/'])out.routes.push(await probe(cfg.origin+p));
fs.writeFileSync('results/domain-readiness/report.json',JSON.stringify(out,null,2));
fs.writeFileSync('results/domain-readiness/production-plan.json',JSON.stringify(plan,null,2));
console.log('DOMAIN_READINESS',JSON.stringify({origin:cfg.origin,hosts:out.hosts,routes:out.routes,dns:out.dns,plannedCanonical:PUBLIC_PATHS.length,plannedRedirects:plan.bulkRedirects.length,indexingActivated:false}));
