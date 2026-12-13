import {test} from 'node:test';
import assert from 'node:assert/strict';
import {generateKeyPairSync,sign,randomUUID,createHash} from 'node:crypto';
import {offlineV2Client} from '../acceptance/ea-5r7-offline-v2-client.mjs';
import {pages} from '../acceptance/ea-5r2-section-runtime.mjs';
import {Script} from 'node:vm';
import {makeOfflineV2PublicAssets} from '../acceptance/ea-5r7-offline-v2-browser.mjs';
import {offlinePublicResponse} from '../acceptance/ea-5r6f-offline-browser.mjs';
test('v2 public shell is separate and only contains public signing key; generated scripts parse',()=>{
 const pair=generateKeyPairSync('ec',{namedCurve:'prime256v1'}),jwk=pair.publicKey.export({format:'jwk'}),origin='https://offline-review.example.invalid';
 const assets=makeOfflineV2PublicAssets(jwk,origin);
 assert.deepEqual([...assets.keys()].sort(),['','app.js','manifest.webmanifest','icon.svg','sw.js','lock.js'].map(s=>'/saved-study-v2/'+s).sort());
 for(const [path,a] of assets){
  assert.equal(a.body.includes(pair.privateKey.export({format:'jwk'}).d),false);
  if(path.endsWith('.js'))new Script(a.body,{filename:path});
  assert.equal(offlinePublicResponse(a).headers.get('cache-control'),'no-store');
 }
 assert.throws(()=>makeOfflineV2PublicAssets(pair.privateKey.export({format:'jwk'}),origin));
});

test('browser verifier enforces exact signed lease, coverage, proof identity, clock and manifest capacity',async()=>{
 const pair=generateKeyPairSync('ec',{namedCurve:'prime256v1'}),origin='https://offline-review.example.invalid';
 const client=offlineV2Client({jwk:pair.publicKey.export({format:'jwk'}),origin,pages});
 const hash=x=>createHash('sha256').update(x).digest('hex'),now=Date.now();
 const token=v=>{const payload=JSON.stringify(v);return {payload,signature:sign('sha256',Buffer.from(payload),{key:pair.privateKey,dsaEncoding:'ieee-p1363'}).toString('base64url')};};
 const make=({issuedAt=now-1000,expiresAt=now+60000,mask=1,wrongProof=false,foreignOrigin=false}={})=>{
  const lesson={section:1,lesson:pages[0][0],pageRevision:'a'.repeat(64),bytes:120,sha256:'b'.repeat(64)};
  const plan={schema:'cp-excel-offline-inventory-plan/1',owner:randomUUID(),packageId:randomUUID(),packageVersion:1,mask,issuedAt,expiresAt,inventorySha256:'c'.repeat(64),lessons:[lesson],materials:[],totalBytes:120};
  const t={schema:'cp-excel-offline-ticket/2',origin:foreignOrigin?'https://other.example.invalid':origin,leaseId:randomUUID(),owner:plan.owner,packageId:plan.packageId,packageVersion:1,mask,issuedAt,expiresAt,inventorySha256:plan.inventorySha256,planSha256:hash(JSON.stringify(plan))};
  const key='lesson/1/'+lesson.lesson,proof={schema:'cp-excel-offline-item/2',origin,leaseId:wrongProof?randomUUID():t.leaseId,planSha256:t.planSha256,key,bytes:lesson.bytes,sha256:lesson.sha256};
  return token({schema:'cp-excel-offline-manifest/2',ticket:token(t),plan,packageTitle:'General office',workbooks:[],proofs:[{key,token:token(proof)}]});
 };
 const valid=make();assert.equal((await client.manifest(valid)).entries.length,1);
 await assert.rejects(()=>client.manifest(valid,now+120000),/clock changed/);
 await assert.rejects(()=>client.manifest(make({issuedAt:now-10000,expiresAt:now-1000})),/expired/);
 await assert.rejects(()=>client.manifest(make({mask:3})),/inventory/);
 await assert.rejects(()=>client.manifest(make({wrongProof:true})),/proof/);
 await assert.rejects(()=>client.manifest(make({foreignOrigin:true})),/manifest/);
 await assert.rejects(()=>client.manifest({...valid,signature:'A'.repeat(86)}),/signature/);
 await assert.rejects(()=>client.manifest({...valid,payload:'x'.repeat(512*1024+1)}),/signature/);
});
