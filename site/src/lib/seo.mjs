import {tools} from './tools.ts';

// One verified content-route inventory; no placeholders, parameter URLs or 404.
export const PREVIEW_ORIGIN='https://ore-world-explorer.pages.dev';
export const PUBLIC_PATHS=Object.freeze(['/',...tools.map(t=>'/'+t.slug+'/'),...['accuracy','about','privacy','terms','disclaimer'].map(s=>'/'+s+'/')]);
export function normalizeOrigin(value){
 if(typeof value!=='string'||!value)throw Error('Provide the approved HTTPS origin');
 const u=new URL(value);
 if(u.protocol!=='https:'||u.username||u.password||u.port||u.pathname!=='/'||u.search||u.hash||!u.hostname.includes('.'))throw Error('Use an HTTPS origin with no path, query, credentials or port');
 return u.origin;
}
const abs=(origin,path)=>new URL(path,origin).href;
const isPreviewHost=origin=>new URL(origin).hostname.endsWith('.pages.dev');
export function pageSeo({path,title,description,tool,origin=PREVIEW_ORIGIN,production=false}){
 origin=normalizeOrigin(origin);
 if(production&&isPreviewHost(origin))throw Error('A final custom domain is required');
 const known=PUBLIC_PATHS.includes(path);
 if(!known)return {robots:'noindex,nofollow',canonical:null,url:null,schema:null};
 const url=abs(origin,path),home=abs(origin,'/'),website=home+'#website',page=url+'#page';
 const graph=[];
 if(path==='/')graph.push({'@type':'WebSite','@id':website,name:'Ore & World Explorer',url:home,inLanguage:'en'});
 const webPage={'@type':'WebPage','@id':page,url,name:title,description,inLanguage:'en',isPartOf:{'@id':website}};
 if(tool){
  if(path!=='/'+tool.slug+'/')throw Error('Tool and route mismatch');
  const app=url+'#app',crumb=url+'#breadcrumb';
  webPage.mainEntity={'@id':app};webPage.breadcrumb={'@id':crumb};
  graph.push({'@type':'WebApplication','@id':app,name:tool.title,url,description,applicationCategory:'UtilitiesApplication',browserRequirements:'Requires JavaScript',isAccessibleForFree:true,inLanguage:'en',mainEntityOfPage:{'@id':page}});
  graph.push({'@type':'BreadcrumbList','@id':crumb,itemListElement:[{'@type':'ListItem',position:1,name:'All tools',item:home},{'@type':'ListItem',position:2,name:tool.title,item:url}]});
 }
 graph.push(webPage);
 return {robots:production?'index,follow':'noindex,nofollow',canonical:production?url:null,url,schema:{'@context':'https://schema.org','@graph':graph}};
}
export const jsonLd=schema=>JSON.stringify(schema).replace(/</g,'\\u003c');
export function releasePlan(approvedOrigin){
 const origin=normalizeOrigin(approvedOrigin);
 if(isPreviewHost(origin))throw Error('Use an approved custom domain, not a Pages preview');
 const canonicalByPath=Object.fromEntries(PUBLIC_PATHS.map(path=>[path,abs(origin,path)]));
 const escapeXML=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
 const sitemapXml='<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'+Object.values(canonicalByPath).map(url=>'  <url><loc>'+escapeXML(url)+'</loc></url>').join('\n')+'\n</urlset>\n';
 return {origin,canonicalByPath,sitemapXml,robotsTxt:'User-agent: *\nAllow: /\nSitemap: '+origin+'/sitemap.xml\n',htmlRobots:'index,follow',previewRobots:'noindex,nofollow',errorRobots:'noindex,nofollow',note:'Configuration plan only. Does not publish files or change the live preview.'};
}
