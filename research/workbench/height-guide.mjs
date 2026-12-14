import {HEIGHT_RULES} from './height-guide-data.mjs';
export function placementRules(version,family){
 if(!Object.hasOwn(HEIGHT_RULES,version))throw Error('Unsupported version');
 return HEIGHT_RULES[version].filter(r=>r.families.includes(family));
}
export function describeAnchor(a){
 if(a.kind==='absolute'||a.kind==='numeric')return 'Y '+a.value;
 if(a.kind==='above_bottom')return 'Bottom '+(a.value>=0?'+':'')+a.value;
 if(a.kind==='below_top')return 'Top − '+a.value;
 throw Error('Unknown anchor');
}
// Best observed band means maximal count of one selected mineral in this exact scan,
// with a deterministic lower-Y tie break. It is neither a universal optimum nor a route.
export function bestObservedBand(bins){
 if(!Array.isArray(bins)||bins.some(b=>!Number.isSafeInteger(b.y)||!Number.isSafeInteger(b.count)||b.count<0))throw Error('Invalid height histogram');
 const sorted=bins.filter(b=>b.count>0).slice().sort((a,b)=>b.count-a.count||a.y-b.y);
 if(!sorted.length)return null;
 return {minY:sorted[0].y,maxY:sorted[0].y+7,count:sorted[0].count,tiedBands:sorted.filter(b=>b.count===sorted[0].count).length};
}
