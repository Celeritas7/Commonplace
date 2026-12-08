// Build-only candidate. Never deploy, configure a provider, or write the main site.
import {readFile,writeFile,mkdir,cp,realpath,lstat,readdir} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {resolve,relative,dirname,join,isAbsolute,sep} from 'node:path';
import {prepareHttpsFunctionPayload} from './ea-5r2-private-package.mjs';
import {prepareHttpsSchemaCandidate} from './ea-5r2-private-schema.mjs';
import {buildOnlineBundle} from '../excel-online/build.mjs';
import {validateBundle} from '../excel-online/gateway.mjs';
import {CURRICULUM_FIXTURE} from './ea-5r2-curriculum.mjs';
import {createHostedUi} from './ea-5r6-ui.mjs';
import {buildWorkbookTemplatePack} from './ea-5r7-workbook-build.mjs';
import {prepareOperationalUpgrade} from './ea-5r7-operational-upgrade.mjs';
const runtimeDependencies=Object.freeze({"jose":"6.2.18","fflate":"0.8.3","fast-xml-parser":"5.12.1","@nodable/entities":"3.1.0","fast-xml-builder":"1.3.2","path-expression-matcher":"1.6.2","xml-naming":"0.3.0","is-unsafe":"2.0.3","strnum":"2.5.1","anynum":"1.0.1","pdf-lib":"1.17.1","@pdf-lib/standard-fonts":"1.0.0","pako":"1.0.11","@pdf-lib/upng":"1.0.1","tslib":"1.14.1"});
const hash=b=>createHash('sha256').update(b).digest('hex');
const prefix='excel-hosted.func/';
export async function prepareHostedFunctionPayload({mode,sourceCommit,originalLearning=false}={}){
 if(mode!=='hosted-candidate'||!/^[a-f0-9]{40}$/.test(sourceCommit??''))throw Error('Exact source required');
 const review=await prepareHttpsFunctionPayload({mode:'review-only',sourceCommit,originalLearning});
 // Reuse the exact pinned, already-sanitized original Excel launcher.
 // It remains function-private and is never delivered as a raw template.
 const bundle=await buildOnlineBundle({configuration:CURRICULUM_FIXTURE,sourceCommit});
 const {routes}=validateBundle(bundle);
 const home=routes.get('/excel/index.html');
 if(home?.scope!=='excel'||bundle.manifestRevision!==review.metadata.manifestRevision)throw Error('Homepage source mismatch');
 const workbooks=await buildWorkbookTemplatePack();
 const metadata=Object.freeze({...review.metadata,homepageSha256:hash(home.buffer),workbookTemplatesSha256:workbooks.sha256});
 createHostedUi(home.buffer,metadata.homepageSha256);
 const files=new Map();
 for(const item of review.inventory){
  const name=item.path.slice('excel-review.func/'.length),bytes=review.file(item.path);
  if(!item.path.startsWith('excel-review.func/')||!bytes||hash(bytes)!==item.sha256)throw Error('Payload mismatch');
  if(!['index.mjs','package.json'].includes(name))files.set(prefix+name,bytes);
 }
 files.set(prefix+'ea-5r6-homepage.html',Buffer.from(home.buffer));
 files.set(prefix+'ea-5r6-ui.mjs',await readFile(new URL('./ea-5r6-ui.mjs',import.meta.url)));
 files.set(prefix+'ea-5r4-hosted-runtime.mjs',await readFile(new URL('./ea-5r4-hosted-runtime.mjs',import.meta.url)));
 files.set(prefix+'ea-5r7-workbook-runtime.mjs',await readFile(new URL('./ea-5r7-workbook-runtime.mjs',import.meta.url)));
 files.set(prefix+'ea-5r7-submission-runtime.mjs',await readFile(new URL('./ea-5r7-submission-runtime.mjs',import.meta.url)));
 files.set(prefix+'workbook-templates.json',workbooks.bytes);
 files.set(prefix+'materials/file-policy.mjs',await readFile(new URL('../materials/file-policy.mjs',import.meta.url)));
 files.set(prefix+'package.json',Buffer.from(JSON.stringify({private:true,type:'module',dependencies:runtimeDependencies})));
 files.set(prefix+'.vc-config.json',Buffer.from(JSON.stringify({runtime:'nodejs22.x',handler:'index.mjs',launcherType:'Nodejs'})));
 files.set(prefix+'index.mjs',Buffer.from(
  "import {readFileSync} from 'node:fs';\nimport {createHostedHandler,unavailable} from './ea-5r4-hosted-runtime.mjs';\nimport {inspectAttachment} from './materials/file-policy.mjs';\n"+
  "let handler=unavailable;\ntry{handler=createHostedHandler({env:process.env,payload:readFileSync(new URL('./private-assets.json',import.meta.url)),metadata:"+
  JSON.stringify(metadata)+",inspectWorkbook:inspectAttachment,transport:(url,options)=>fetch(url,options)});}catch{}\nexport default handler;\n"));
 const inventory=[...files].map(([path,b])=>Object.freeze({path,bytes:b.length,sha256:hash(b)}));
 return Object.freeze({metadata,inventory:Object.freeze(inventory),file:p=>files.has(p)?Buffer.from(files.get(p)):null,
  routing:Object.freeze({version:3,routes:[{src:'^/.*$',dest:'/excel-hosted'}]}),
  publicAssetCount:0,hostedInstallationAuthorized:false,deploymentAllowed:false,activationAllowed:false});
}
async function inventoryTree(root,sub=''){
 const result=[];
 for(const name of (await readdir(join(root,sub))).sort()){
  const path=join(sub,name),stat=await lstat(join(root,path));
  if(stat.isDirectory())result.push(...await inventoryTree(root,path));
  else if(stat.isFile()){const bytes=await readFile(join(root,path));result.push({path:path.split(sep).join('/'),bytes:bytes.length,sha256:hash(bytes)});}
  else throw Error('Unexpected package file type');
 }
 return result;
}
// Shared exact dependency materializer for the real hosted staging package
// and its sealed, isolated Node acceptance. Validate the entire locked graph
// before copying; do not rely on repository-level module resolution or npm
// installation in the output. Each package is copied without overwriting.
export async function copyHostedRuntimeDependencies(destination){
 if(typeof destination!=='string'||!isAbsolute(destination))throw Error('Absolute private dependency output required');
 const lock=JSON.parse(await readFile(new URL('../package-lock.json',import.meta.url),'utf8'));
 const packages=[];
 for(const [name,version] of Object.entries(runtimeDependencies)){
  const src=fileURLToPath(new URL('../node_modules/'+name,import.meta.url));
  const meta=JSON.parse(await readFile(join(src,'package.json'),'utf8'));
  if(meta.version!==version||lock.packages['node_modules/'+name]?.version!==version||!lock.packages['node_modules/'+name]?.integrity)throw Error('Exact locked runtime dependency required');
  for(const dep of Object.keys(meta.dependencies??{}))if(!Object.hasOwn(runtimeDependencies,dep))throw Error('Unreviewed runtime dependency');
  await inventoryTree(src);packages.push({name,src});
 }
 for(const {name,src} of packages){
  const out=join(destination,name);
  await mkdir(dirname(out),{recursive:true,mode:0o700});
  await cp(src,out,{recursive:true,errorOnExist:true,force:false});
 }
}
// Private output outside the checkout; exact clean tracked source required.
export async function stageHostedCandidate({destination,sourceCommit,upgrade=null}={}){
 const root=fileURLToPath(new URL('../../',import.meta.url));
 const git=args=>execFileSync('git',args,{cwd:root,encoding:'utf8',stdio:['ignore','pipe','pipe'],timeout:10000}).trim();
 if(git(['rev-parse','HEAD'])!==sourceCommit||git(['status','--porcelain','--untracked-files=no']))throw Error('Clean exact checkout required');
 if(typeof destination!=='string'||!isAbsolute(destination))throw Error('Absolute private output path required');
 const dest=resolve(destination),parent=await realpath(dirname(dest)),actual=join(parent,relative(dirname(dest),dest));
 const fromRoot=relative(await realpath(root),actual);
 if(!fromRoot||(!fromRoot.startsWith('..'+sep)&&!isAbsolute(fromRoot)))throw Error('Output must be outside checkout');
 try{await lstat(actual);throw Error('Output exists');}catch(error){if(error.code!=='ENOENT')throw error;}
 const pack=await prepareHostedFunctionPayload({mode:'hosted-candidate',sourceCommit,originalLearning:upgrade?.target==='original-learning'});
 const change=upgrade===null?null:await prepareOperationalUpgrade({mode:'review-only',from:upgrade.from,target:upgrade.target});
 const schema=change?{sql:change.forward,sha256:change.forwardSha256}:await prepareHttpsSchemaCandidate({mode:'review-only'});
 const rollback=change?change.rollback:await readFile(new URL('./ea-5r4-https-rollback.sql',import.meta.url));
 await mkdir(actual,{mode:0o700});
 const output=join(actual,'.vercel','output');
 await mkdir(join(output,'functions'),{recursive:true,mode:0o700});
 for(const item of pack.inventory){
  const bytes=pack.file(item.path);
  if(hash(bytes)!==item.sha256)throw Error('Payload mismatch');
  const out=join(output,'functions',item.path);
  await mkdir(dirname(out),{recursive:true,mode:0o700});
  await writeFile(out,bytes,{mode:0o600,flag:'wx'});
 }
 await copyHostedRuntimeDependencies(join(output,'functions',prefix,'node_modules'));
 await writeFile(join(output,'config.json'),JSON.stringify(pack.routing),{mode:0o600,flag:'wx'});
 await writeFile(join(actual,change?'upgrade.review.sql':'install.review.sql'),schema.sql,{mode:0o600,flag:'wx'});
 await writeFile(join(actual,'rollback.review.sql'),rollback,{mode:0o600,flag:'wx'});
 const manifest={sourceCommit,projectRef:'wylxvmkcrexwfpjpbhyy',status:'HOLD_HOSTED_CANDIDATE',
  schemaSha256:schema.sha256,rollbackSha256:hash(rollback),routingSha256:hash(Buffer.from(JSON.stringify(pack.routing))),
  inventory:await inventoryTree(output),payloadSha256:pack.metadata.expectedSha256,publicAssetCount:0,runtimeDependency:'jose@6.2.18',runtimeDependencies,workbookTemplatesSha256:pack.metadata.workbookTemplatesSha256,
  ...(change?{upgrade:{from:change.from,target:change.target,phases:change.phases,flags:change.flags,workbookCapacityApprovalRequired:change.workbookCapacityApprovalRequired,offlinePolicyApprovalRequired:change.offlinePolicyApprovalRequired,...(change.workbookLimits?{workbookLimits:change.workbookLimits,offlineInstalled:change.offlineInstalled}:{}),...(change.submissionLimits?{submissionLimits:change.submissionLimits,submissionCapacityApprovalRequired:change.submissionCapacityApprovalRequired}:{}),...(change.imageLimits?{imageLimits:change.imageLimits,imageCapacityApprovalRequired:change.imageCapacityApprovalRequired}:{}),...(change.originalLimits?{originalLimits:change.originalLimits,originalCapacityApprovalRequired:change.originalCapacityApprovalRequired}:{})}}:{}),
  hostedInstallationAuthorized:false,deploymentAllowed:false,activationAllowed:false};
 await writeFile(join(actual,'manifest.json'),JSON.stringify(manifest,null,2),{mode:0o600,flag:'wx'});
 return manifest;
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const [destination,sourceCommit,...rest]=process.argv.slice(2);
 if(rest.length||!destination||!sourceCommit){process.stderr.write('Usage: node ea-5r4-hosted-package.mjs /absolute/private/new-directory EXACT_COMMIT\n');process.exitCode=2;}
 else try{const m=await stageHostedCandidate({destination,sourceCommit});process.stdout.write(JSON.stringify(m,null,2)+'\n');}
 catch{process.stderr.write('Hosted candidate staging refused or failed. No deployment was attempted.\n');process.exitCode=1;}
}
