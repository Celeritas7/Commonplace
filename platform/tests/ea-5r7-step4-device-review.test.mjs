import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile,readdir} from 'node:fs/promises';
import {generateKeyPairSync} from 'node:crypto';
import {deviceReviewFiles} from '../tools/build-step4-device-review.mjs';
import {DEVICE_REVIEW_SYNTHETIC_JWK,DEVICE_REVIEW_ORIGIN,DEVICE_REVIEW_PREFIX} from '../acceptance/ea-5r7-step4-device-review.mjs';
import {makeOfflineV2PublicAssets} from '../acceptance/ea-5r7-offline-v2-browser.mjs';
const root=new URL('../../step4-device-review/',import.meta.url);
test('committed Step 4 device-review bundle is exactly the regenerated synthetic build',async()=>{
 const files=await deviceReviewFiles();
 assert.deepEqual((await readdir(root)).sort(),[...files.keys()].sort());
 for(const [name,body] of files)assert.ok(Buffer.from(body).equals(await readFile(new URL(name,root))),name+' is stale; run node platform/tools/build-step4-device-review.mjs');
 const all=[...files.values()].filter(b=>typeof b==='string').join('\n');
 assert.match(all,/Synthetic test data only/);
 assert.ok(all.includes(DEVICE_REVIEW_ORIGIN)&&all.includes(DEVICE_REVIEW_PREFIX));
 // Nothing in the bundle may point at a hosted gateway, database or secret.
 assert.doesNotMatch(all,/supabase\.co|vercel\.app|sb_publishable|sb_secret|service_role|cp_excel_https_v1|example\.invalid/);
 assert.doesNotMatch(all,/saved-study-v2\//);
});
test('device-review option is explicit and leaves the reviewed default bundle unchanged',()=>{
 const jwk=generateKeyPairSync('ec',{namedCurve:'prime256v1'}).publicKey.export({format:'jwk'});
 const a=makeOfflineV2PublicAssets(jwk,'https://x.example.invalid',{originalSync:true}),b=makeOfflineV2PublicAssets(jwk,'https://x.example.invalid',{originalSync:true,deviceReview:null});
 assert.deepEqual([...a.keys()],['/saved-study-v2/','/saved-study-v2/app.js','/saved-study-v2/manifest.webmanifest','/saved-study-v2/icon.svg','/saved-study-v2/sw.js','/saved-study-v2/lock.js']);
 assert.deepEqual([...a].map(([k,v])=>[k,v.body]),[...b].map(([k,v])=>[k,v.body]));
 for(const bad of [{},{prefix:'/saved-study-v2/',workerPrelude:'',extraFiles:{}},{prefix:'relative/',workerPrelude:'',extraFiles:{}},{prefix:'/x/',workerPrelude:1,extraFiles:{}},{prefix:'/x/',workerPrelude:'',extraFiles:{'../a.js':{}}}])
  assert.throws(()=>makeOfflineV2PublicAssets(jwk,'https://x.example.invalid',{originalSync:true,deviceReview:bad}),/device review/);
 // The published synthetic key is distinct from any key a test generates.
 assert.notEqual(DEVICE_REVIEW_SYNTHETIC_JWK.x,jwk.x);
});
