// Build-only private function payload. Never writes the repository, public
// output, Vercel configuration or a deployable route. No credentials included.
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {ACCOUNT_PAGE,ACCOUNT_SCRIPT} from './ea-5r2-curriculum.mjs';
import {buildFixtureSectionCurriculum} from './ea-5r2-section-curriculum.mjs';
import {sealSectionRuntime} from './ea-5r2-section-runtime.mjs';
import {restorePrivateFunctionPayload} from './ea-5r2-private-assets-runtime.mjs';
const sha=b=>createHash('sha256').update(b).digest('hex');
const pack=(path,type,body)=>{const b=Buffer.from(body);return {path,type,bytes:b.toString('base64'),sha256:sha(b)};};
export async function preparePrivateFunctionPayload({mode,sourceCommit,originalLearning=false}={}){
 if(mode!=='review-only'||!/^[a-f0-9]{40}$/.test(sourceCommit??''))throw Error('Private review build required');
 const compiled=await buildFixtureSectionCurriculum({mode:'disposable-only',sourceCommit,originalLearning});
 const sections=sealSectionRuntime(compiled),manifestRevision=JSON.parse(sections.toString('utf8')).manifestRevision;
 const [studio,css,runtime,loader]=await Promise.all([
  readFile(new URL('../admin/restricted-excel.mjs',import.meta.url)),readFile(new URL('../admin/studio.css',import.meta.url)),
  readFile(new URL('./ea-5r2-section-runtime.mjs',import.meta.url)),readFile(new URL('./ea-5r2-private-assets-runtime.mjs',import.meta.url))
 ]);
 const bytes=Buffer.from(JSON.stringify({version:1,sourceCommit,manifestRevision,sections:sections.toString('base64'),sectionSha256:sha(sections),shells:[
  pack('/account','text/html; charset=utf-8',ACCOUNT_PAGE),pack('/account.js','text/javascript; charset=utf-8',ACCOUNT_SCRIPT),
  pack('/admin/studio.js','text/javascript; charset=utf-8',studio),pack('/admin/studio.css','text/css; charset=utf-8',css)
 ]}));
 const metadata=Object.freeze({expectedSha256:sha(bytes),sourceCommit,manifestRevision,originalLearning});
 restorePrivateFunctionPayload(bytes,metadata);
 // A build handoff, not an active route. There is intentionally no
 // .vc-config.json, root routing config, public static directory or deploy CLI.
 const files=new Map([
  ['excel-review.func/private-assets.json',bytes],
  ['excel-review.func/ea-5r2-section-runtime.mjs',runtime],
  ['excel-review.func/ea-5r2-private-assets-runtime.mjs',loader],
  ['excel-review.func/index.mjs',Buffer.from("export default function(){return new Response('Unavailable',{status:503,headers:{'Cache-Control':'private, no-store','Content-Type':'text/plain; charset=utf-8'}});}\n")]
 ]);
 // Include only the explicitly reviewed server module graph, never raw sources,
 // repository fixtures or credentials. Runtime dependency versions are exact.
 for(const name of ['ea-5r6b-packages.mjs','ea-5r6d-content.mjs','ea-5r7-image-runtime.mjs','ea-5r6e-performance.mjs','ea-5r7-offline-supplemental-contract.mjs','ea-5r6f-offline.mjs','ea-5r6f-offline-browser.mjs','ea-5r2-role-contract.mjs','ea-5r2-capability-store.mjs','ea-5r2-request-core.mjs','ea-5r2-google-oidc.mjs','ea-5r2-runtime-transport.mjs','ea-5r2-prepared-gateway.mjs','ea-5r2-node-review-adapter.mjs'])
  files.set('excel-review.func/'+name,await readFile(new URL('./'+name,import.meta.url)));
 // Exact private validation graph reused from the original personal-study
 // contracts. Only the generated browser bridge is ever a delivered module;
 // this source/catalog graph has no public route or personal journal entry.
 for(const name of ['ea-5r7-original-runtime.mjs','ea-5r7-original-browser.mjs','ea-5r7-original-performance.mjs','ea-5r7-original-contract.mjs']){
  const text=await readFile(new URL('./'+name,import.meta.url),'utf8');
  files.set('excel-review.func/'+name,Buffer.from(text.replaceAll("'../learning-records/","'./learning-records/")));
 }
 for(const name of ['personal-f1','reference-evidence','advanced-curriculum-pins','personal-progress','personal-checkpoints','record-contracts','typed-events','criterion-map','advanced-evidence','table-draft','query-drafts','section1-drafts','personal-progress-facts']){
  const text=await readFile(new URL('../learning-records/'+name+'.mjs',import.meta.url),'utf8');
  files.set('excel-review.func/learning-records/'+name+'.mjs',Buffer.from(text.replaceAll('../../Office_work/Excel_study/','../curriculum/')));
 }
 files.set('excel-review.func/content/contracts.mjs',await readFile(new URL('../content/contracts.mjs',import.meta.url)));
 for(const name of ['calculation-history.mjs','curriculum.mjs','formula-syntax.js','excel-curriculum.js'])
  files.set('excel-review.func/curriculum/'+name,await readFile(new URL('../../Office_work/Excel_study/'+name,import.meta.url)));
 files.set('excel-review.func/package.json',Buffer.from(JSON.stringify({private:true,type:'module',dependencies:{jose:'6.2.18',pg:'8.23.1'}})));
 const inventory=[...files].map(([path,b])=>Object.freeze({path,bytes:b.length,sha256:sha(b)}));
 return Object.freeze({metadata,inventory:Object.freeze(inventory),file:path=>files.has(path)?Buffer.from(files.get(path)):null,
  deploymentAllowed:false,activationAllowed:false,publicAssetCount:0});
}

// Separate review package for the new HTTPS path. Keep the original package
// contract and inactive entry intact; do not create a deployable artifact.
export async function prepareHttpsFunctionPayload({mode,sourceCommit,originalLearning=false}={}){
 if(mode!=='review-only')throw Error('Private HTTPS review build required');
 const base=await preparePrivateFunctionPayload({mode,sourceCommit,originalLearning});
 const path='excel-review.func/ea-5r2-https-transport.mjs';
 const adapter=await readFile(new URL('./ea-5r2-https-transport.mjs',import.meta.url));
 const item=Object.freeze({path,bytes:adapter.length,sha256:sha(adapter)});
 return Object.freeze({...base,inventory:Object.freeze([...base.inventory,item]),
  file:name=>name===path?Buffer.from(adapter):base.file(name),
  deploymentAllowed:false,activationAllowed:false,publicAssetCount:0});
}
