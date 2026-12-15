// Build and validate release output separately; only approved main Pages builds may publish.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {PUBLIC_PATHS,releasePlan} from '../src/lib/seo.mjs';
const publish=process.argv.includes('--publish-prepared');
const cfg=JSON.parse(fs.readFileSync(new URL('../config/release-target.json',import.meta.url),'utf8'));
if(publish){assert.equal(process.env.CF_PAGES,'1');assert.equal(process.env.CF_PAGES_BRANCH,'main');assert.equal(cfg.releaseMode,'free-public');assert.equal(cfg.indexingApproved,true);assert.equal(cfg.advertisingApproved,false);}
else assert.ok(!process.env.CF_PAGES,'Do not use offline candidate build on Cloudflare Pages');
const cwd=fileURLToPath(new URL('../',import.meta.url));
const npm=process.env.npm_execpath;
assert.ok(npm,'Run via npm run build:release-candidate');
const build=(task,mode)=>execFileSync(process.execPath,[npm,'run',task],{cwd,stdio:'inherit',env:{...process.env,ORE_RELEASE_CANDIDATE:mode}});
const out=new URL('../dist-release-candidate/',import.meta.url);
fs.rmSync(out,{recursive:true,force:true});
// The established preview build performs keyword, original-asset, link and SEO audits.
if(!publish)build('build','0');
build('build:static','1');
const plan=releasePlan(cfg.origin);
assert.equal(plan.origin,'https://orefindertools.com');
assert.equal(PUBLIC_PATHS.length,24);
for(const path of PUBLIC_PATHS){
 const html=fs.readFileSync(new URL(path.slice(1)+'index.html',out),'utf8');
 const url=plan.canonicalByPath[path];
 const canon=[...html.matchAll(/<link\b[^>]*rel="canonical"[^>]*href="([^"]+)"[^>]*>/g)];
 assert.equal(canon.length,1,path+' canonical count');
 assert.equal(canon[0][1],url);
 assert.ok(!html.includes('Development preview · not a public release'),path+' release notice');
 assert.ok(html.includes('name="robots" content="index,follow"'),path+' robots');
 assert.ok(html.includes('property="og:url" content="'+url+'"'),path+' OG');
 assert.ok(html.includes('property="og:site_name" content="Ore Finder Tools"'),path+' brand');
 const match=html.match(/<script\b[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/);
 assert.ok(match,path+' schema');
 const graph=JSON.parse(match[1])['@graph'];
 assert.equal(graph.find(v=>v['@type']==='WebPage').url,url);
 assert.ok(!JSON.stringify(graph).includes('.pages.dev'),path+' preview schema');
 if(path==='/')assert.equal(graph.find(v=>v['@type']==='WebSite').name,'Ore Finder Tools');
}
const missing=fs.readFileSync(new URL('404.html',out),'utf8');
assert.ok(missing.includes('noindex,nofollow')&&!missing.includes('rel="canonical"'));
const walk=dir=>fs.readdirSync(dir,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(new URL(e.name+'/',dir)):[new URL(e.name,dir).pathname]);
assert.ok(!walk(out).some(f=>/\.(jar|nbt|mca|mcr|mcworld|mcpack|zip)$/i.test(f)));
fs.writeFileSync(new URL('sitemap.xml',out),plan.sitemapXml);
fs.writeFileSync(new URL('robots.txt',out),plan.robotsTxt);
fs.writeFileSync(new URL('_headers',out),plan.headersTxt);
assert.equal([...plan.sitemapXml.matchAll(/<loc>/g)].length,24);
assert.equal([...plan.headersTxt.matchAll(/! X-Robots-Tag/g)].length,24);
assert.match(fs.readFileSync(new URL('../dist/robots.txt',import.meta.url),'utf8'),/Disallow: \/\s/);
assert.ok(!fs.existsSync(new URL('../dist/sitemap.xml',import.meta.url)));
const noticePath=new URL('NOTICE.txt',out);
const notice=fs.readFileSync(noticePath,'utf8').replace('Development preview; not a commercial authorization.','Free public information tools; not a grant of game-data rights.').replace('This preview does not host','This site does not host').replace('Seeds and calculations stay local in this preview.','Seeds and calculations stay local.').replace('No ads or commercial launch are enabled in the preview.','No advertising is enabled.');
fs.writeFileSync(noticePath,notice);
assert.ok(notice.includes('not Minecraft game data'));
if(publish){const dist=new URL('../dist/',import.meta.url);fs.rmSync(dist,{recursive:true,force:true});fs.renameSync(out,dist);}
console.log('V19_OFFLINE_RELEASE_CANDIDATE_PASS',JSON.stringify({pages:24,canonicals:24,sitemap:24,hostSpecificHeaderExceptions:24,previewPreserved:true,productionOutputPrepared:publish,ads:false}));
