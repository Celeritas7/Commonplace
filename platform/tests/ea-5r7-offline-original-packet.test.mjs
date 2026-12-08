import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHash,generateKeyPairSync} from 'node:crypto';
import {Script} from 'node:vm';
import {buildFixtureSectionCurriculum} from '../acceptance/ea-5r2-section-curriculum.mjs';
import {pages} from '../acceptance/ea-5r2-section-runtime.mjs';
import {buildOfflineOriginalLesson,projectOfflineOriginalController} from '../acceptance/ea-5r7-offline-original-packet.mjs';
import {buildOfflineLesson} from '../acceptance/ea-5r6f-offline.mjs';
import {DEFAULT_PACKAGE} from '../acceptance/ea-5r6b-packages.mjs';
import {offlineV2Client} from '../acceptance/ea-5r7-offline-v2-client.mjs';
import {makeOfflineV2PublicAssets} from '../acceptance/ea-5r7-offline-v2-browser.mjs';


test('original offline projection distinguishes a literal JS selector from actual metadata, and remains fail-closed',()=>{
 const revision='a'.repeat(64);
 const hook="import('/learner/original-learning.js')";
 const selector='const reviewRequested=!!document.querySelector(\'meta[name="cp-ea-original-revision"]\');';
 const html='<html><head></head><body><script>'+selector+'if(reviewRequested)'+hook+';</script></body></html>';
 const bridge='globalThis.CPOfflineOriginal={witness:"$&"};';
 const projected=projectOfflineOriginalController(html,revision,bridge);
 assert.ok(projected.includes(selector),'preserve the exact native selector');
 assert.ok(projected.includes('<script>'+bridge+'</script>'),'preserve literal bridge bytes');
 assert.match(projected,/<meta name="cp-ea-original-revision" content="[a-f0-9]{64}">/);
 assert.equal(projected.includes(hook),false);
 assert.ok(projected.includes('if(reviewRequested)Promise.resolve(globalThis.CPOfflineOriginal);'));
 // All invalid forms retain the existing fail-closed behavior.
 for(const tag of ['<meta name="cp-ea-original-revision">',"<meta NAME = 'cp-ea-original-revision'>",'<meta name=cp-ea-original-revision>'])
  assert.throws(()=>projectOfflineOriginalController(html.replace('</head>',tag+'</head>'),revision,bridge),/source mismatch/);
 assert.throws(()=>projectOfflineOriginalController(projected,revision,bridge),/source mismatch/);
 assert.throws(()=>projectOfflineOriginalController(html.replace(hook,''),revision,bridge),/source mismatch/);
 assert.throws(()=>projectOfflineOriginalController(html.replace(hook,hook+';'+hook),revision,bridge),/source mismatch/);
 assert.throws(()=>projectOfflineOriginalController(html.replace('<script>','<script src="/foreign.js">'),revision,bridge),/source mismatch/);
 assert.throws(()=>projectOfflineOriginalController('<head></head><p>'+hook+'</p>',revision,bridge),/source mismatch/);
 assert.throws(()=>projectOfflineOriginalController(html,revision,'</script>'),/Invalid original offline controller projection/);
});

test('all fourteen native offline packets use only the pinned capture/reconstruction bridge and preserve the v1 packet',async()=>{
 const scoped=await buildFixtureSectionCurriculum({mode:'disposable-only',sourceCommit:'b6dd40047a207e09a0e048640acdd2fc54807511',originalLearning:true});
 const snapshot={owner:'10000000-0000-4000-8000-000000000001',mask:127,
  package:{id:DEFAULT_PACKAGE,version:1,title:'General office',description:'Reviewed',templates:Array(7).fill('general-office')},records:[]};
 const origin='https://offline-original.example.invalid',jwk=generateKeyPairSync('ec',{namedCurve:'prime256v1'}).publicKey.export({format:'jwk'});
 const v1Client=offlineV2Client({origin,jwk,pages}),client=offlineV2Client({origin,jwk,pages,originalSync:true});
 let total=0,nativeTargets=0;
 for(const [index,group] of pages.entries())for(const page of group){
  const base=buildOfflineLesson(scoped,snapshot,index+1,page),next=buildOfflineOriginalLesson(scoped,snapshot,index+1,page,origin);
  assert.notEqual(next.entry.sha256,base.entry.sha256);assert.equal(next.entry.pageRevision,base.entry.pageRevision);
  assert.equal(next.entry.sha256,createHash('sha256').update(next.bytes).digest('hex'));total+=next.bytes.length;
  const p=client.parseLesson(Uint8Array.from(next.bytes).buffer,next.entry);assert.ok(p,page);nativeTargets+=p.originalCatalog.length;
  assert.equal(v1Client.parseLesson(Uint8Array.from(next.bytes).buffer,next.entry),null);
  assert.ok(v1Client.parseLesson(Uint8Array.from(base.bytes).buffer,base.entry));
  assert.equal(client.parseLesson(Uint8Array.from(base.bytes).buffer,base.entry),null);
  assert.equal(p.schema,2);assert.doesNotMatch(p.html,/import\('\/learner\/original-learning\.js'\)/);
  assert.match(p.html,/Promise\.resolve\(globalThis\.CPOfflineOriginal\)/);
  for(const row of p.originalCatalog){
   assert.equal(row.page,page);assert.equal(row.scenario,'general-office');
   assert.equal(Object.hasOwn(row,'answers'),false);assert.equal(Object.hasOwn(row,'correct'),false);
  }
  const scripts=[...p.html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)].map(m=>m[1]);
  for(const script of scripts)new Script(script,{filename:page});
  assert.deepEqual(p.hashes,[...new Set(scripts.map(s=>"'sha256-"+createHash('sha256').update(s,'utf8').digest('base64')+"'"))]);
 }
 assert.equal(nativeTargets,74);assert.ok(total<=24*1024*1024);
 const assets=makeOfflineV2PublicAssets(jwk,origin,{originalSync:true});
 for(const [path,a] of assets)if(path.endsWith('.js'))new Script(a.body,{filename:path});
});
