import {releasePlan} from '../src/lib/seo.mjs';
try{
 const origin=process.argv[2];if(!origin)throw Error('Usage: npm run seo:plan -- https://approved-domain');
 console.log(JSON.stringify(releasePlan(origin),null,2));
}catch(e){console.error(e.message);process.exitCode=1;}
