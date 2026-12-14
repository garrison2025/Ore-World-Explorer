// Mineral identity ignores block-state properties, but preserves normal/deepslate IDs.
export function oreBlockId(state){
 if(typeof state!=='string'||!state)throw Error('Unreadable block state');
 const i=state.indexOf('[');
 return i<0?state:state.slice(0,i);
}
