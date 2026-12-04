// Private function payload loader. No filesystem traversal or static fallback.
import {createHash} from 'node:crypto';
import {restoreSectionRuntime} from './ea-5r2-section-runtime.mjs';
const sha=b=>createHash('sha256').update(b).digest('hex');
const keys=(x,k)=>x!==null&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===k.length&&k.every(v=>Object.hasOwn(x,v));
const routes=Object.freeze({
 '/account':'text/html; charset=utf-8','/account.js':'text/javascript; charset=utf-8',
 '/admin/studio.js':'text/javascript; charset=utf-8','/admin/studio.css':'text/css; charset=utf-8'
});
const bad=()=>{throw Error('PRIVATE_FUNCTION_PAYLOAD_INVALID');};
export function restorePrivateFunctionPayload(bytes,{expectedSha256,sourceCommit,manifestRevision}={}){
 if(!Buffer.isBuffer(bytes)||bytes.length>24*1024*1024||!/^[a-f0-9]{64}$/.test(expectedSha256??'')||sha(bytes)!==expectedSha256)bad();
 let p;try{p=JSON.parse(bytes.toString('utf8'));}catch{bad();}
 if(!keys(p,['version','sourceCommit','manifestRevision','sections','sectionSha256','shells'])||p.version!==1||
  p.sourceCommit!==sourceCommit||p.manifestRevision!==manifestRevision||typeof p.sections!=='string'||p.sections.length>22*1024*1024||
  !Array.isArray(p.shells)||p.shells.length!==Object.keys(routes).length)bad();
 const sectionBytes=Buffer.from(p.sections,'base64');
 if(sectionBytes.toString('base64')!==p.sections)bad();
 const curriculum=restoreSectionRuntime(sectionBytes,{expectedSha256:p.sectionSha256,sourceCommit,manifestRevision});
 const shells=new Map();
 for(const a of p.shells){
  if(!keys(a,['path','type','bytes','sha256'])||!Object.hasOwn(routes,a.path)||shells.has(a.path)||a.type!==routes[a.path]||
   typeof a.bytes!=='string'||a.bytes.length>1000000)bad();
  const b=Buffer.from(a.bytes,'base64');if(b.toString('base64')!==a.bytes||sha(b)!==a.sha256)bad();
  shells.set(a.path,{body:b,type:a.type});
 }
 return Object.freeze({curriculum,
  shell:path=>{const a=shells.get(path);return a?{body:Buffer.from(a.body),type:a.type}:null;}
 });
}
