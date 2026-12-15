import fs from 'node:fs';
import {init,parse} from 'es-module-lexer';
await init;
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {execFileSync} from 'node:child_process';
const site=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..'),root=path.dirname(site);
const [upstream,pins]=process.argv.slice(2);
if(!upstream||!pins)throw Error('Usage: node scripts/prepare-assets.mjs PINNED_SEEDCRAFT_DIR PIN_DIR');
const pinned='d32ae4aa06371d2c1bd91e6566aa365c6e734144';
if(execFileSync('git',['-C',upstream,'rev-parse','HEAD'],{encoding:'utf8'}).trim()!==pinned)throw Error('Unpinned engine');
const pub=path.join(site,'public');
function copy(from,to){fs.mkdirSync(path.dirname(to),{recursive:true});fs.copyFileSync(from,to);}
for(const dir of ['workbench','engine-experiments','seedcraft','pins'])fs.rmSync(path.join(pub,dir),{recursive:true,force:true});
for(const file of ['workbench.css','workbench.mjs','workbench-core.mjs','local-projects.mjs','slime.mjs','height-guide.mjs','height-guide-data.mjs','world-markers.mjs','map-view.mjs','setup-guide.mjs','share-link.mjs'])copy(path.join(root,'research/workbench',file),path.join(pub,'workbench',file));
for(const file of ['unified-ore-worker.mjs','world-query-worker.mjs','world-query.mjs','final-exposure.mjs','final-section.mjs','terrain-cache.mjs','ore-id.mjs','pinned-data-source.mjs','vein-segments.mjs','slime-chunk.mjs','wide-search.mjs','map-chunk-cache.mjs','prepare-data-worker.mjs'])copy(path.join(root,'engine-experiments',file),path.join(pub,'engine-experiments',file));
const seen=new Set();
function source(file){
 file=path.posix.normalize(file);
 if(seen.has(file))return;
 if(!file.startsWith('demo/')||!file.endsWith('.js'))throw Error('Unexpected upstream runtime file: '+file);
 seen.add(file);const input=path.join(upstream,file),body=fs.readFileSync(input,'utf8');
 copy(input,path.join(pub,'seedcraft',file));
 const [imports]=parse(body);
 for(const entry of imports){if(entry.n?.startsWith('.'))source(path.posix.join(path.posix.dirname(file),entry.n));}
}
for(const name of ['jar.js','inflate.js','nbt.js','vanilla/chunkgen.js','vanilla/decorate.js','vanilla/structures/index.js','vanilla/structures/place.js','vanilla/legacy/data.js'])source('demo/'+name);
copy(path.join(upstream,'LICENSE'),path.join(pub,'seedcraft/LICENSE'));
const biomeRegistry={};
for(const v of ['1.21.11','26.3','26.4']){const from=path.join(pins,v+'.json'),p=JSON.parse(fs.readFileSync(from,'utf8'));if(p.version!==v||!p.sha1||!p.inventoryHash||!p.files)throw Error('Bad pin '+v);copy(from,path.join(pub,'pins',v+'.json'));biomeRegistry[v]=Object.keys(p.files).map(name=>name.match(/^data\/minecraft\/worldgen\/biome\/([a-z0-9_]+)\.json$/)?.[1]).filter(Boolean).sort();if(!biomeRegistry[v].length)throw Error('Missing biome registry '+v);}
fs.writeFileSync(path.join(pub,'workbench','biome-registry.mjs'),'export const biomeRegistry = '+JSON.stringify(biomeRegistry)+';\n');
console.log('PREVIEW_ASSETS',JSON.stringify({upstream:pinned,sourceFiles:seen.size,gameArchives:0}));
