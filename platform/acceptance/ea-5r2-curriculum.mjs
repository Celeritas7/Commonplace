// Reuse the reviewed isolated compiler's integrity checks without delivering
// its Auth SDK, configuration, admin graph or original raw paths.
import {validateBundle} from '../excel-online/gateway.mjs';
export const CURRICULUM_FIXTURE=Object.freeze({
 version:1,environment:'excel-online',origin:'https://commonplace-fixture.example.invalid',
 project_ref:'abcdefghijklmnopqrst',publishable_key:'sb_publishable_fixture_only_12345'
});
export function createFixtureCurriculum(bundle){
 const {config,routes}=validateBundle(bundle);
 if(Object.entries(CURRICULUM_FIXTURE).some(([k,v])=>config[k]!==v))throw Error('Exact synthetic curriculum configuration required');
 const excel=new Map();
 for(const [path,asset] of routes){
  if(asset.scope!=='excel')continue;
  const html=path.endsWith('.html');
  // Change reviewed link attributes only, not any executable inline block.
  const bytes=html?Buffer.from(asset.buffer.toString('utf8').replaceAll('href="/platform/auth/index.html?account"','href="/account"')):Buffer.from(asset.buffer);
  excel.set(path,{bytes,type:asset.type,hashes:[...asset.scriptHashes],html});
 }
 return Object.freeze({
  count:excel.size,has:path=>excel.has(path),
  get:(path,context)=>{
   const a=excel.get(path);
   if(!a||!/^[0-9a-f]{64}$/.test(context??''))return null;
   return {body:a.html?a.bytes.toString('utf8').replace('__EA_CONTEXT__',context):Buffer.from(a.bytes),
    type:a.type,hashes:[...a.hashes]};
  }
 });
}
export const ACCOUNT_PAGE='<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Excel Study account fixture</title><script src="/account.js" defer></script></head><body><main><h1>Excel Study</h1><p id="status" role="status">Preparing secure sign-in…</p><form method="post" action="/auth/learner/start"><button disabled>Sign in to Excel Study</button></form><form method="post" action="/auth/admin/start"><button disabled>Administrator sign-in</button></form><form method="post" action="/learner/logout"><button disabled>Sign out of Excel Study</button></form><form method="post" action="/admin/logout"><button disabled>Sign out of administration</button></form><p>Disposable review fixture; no real account is configured.</p></main></body></html>';
export const ACCOUNT_SCRIPT="(()=>{\n 'use strict';\n const status=document.getElementById('status'),buttons=[...document.querySelectorAll('button')];\n let ready=false;\n document.addEventListener('submit',e=>{if(!ready){e.preventDefault();e.stopImmediatePropagation();}},true);\n async function prepare(){\n  if(!navigator.locks?.request)throw Error('Browser coordination unavailable');\n  await navigator.locks.request('cp-ea5r2-browser-context',async()=>{\n   const response=await fetch('/auth/context',{method:'POST',credentials:'same-origin',cache:'no-store',redirect:'error',signal:AbortSignal.timeout(8000)});\n   if(!response.ok||(await response.json()).state!=='context')throw Error('Context unavailable');\n  });\n  ready=true;for(const button of buttons)button.disabled=false;\n  status.textContent='Choose your account.';\n }\n void prepare().catch(()=>{status.textContent='Secure sign-in unavailable. Reopen Account to try again.';});\n})();";
