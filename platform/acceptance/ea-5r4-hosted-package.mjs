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
const hash=b=>createHash('sha256').update(b).digest('hex');
const prefix='excel-hosted.func/';
export async function prepareHostedFunctionPayload({mode,sourceCommit}={}){
 if(mode!=='hosted-candidate'||!/^[a-f0-9]{40}$/.test(sourceCommit??''))throw Error('Exact source required');
 const review=await prepareHttpsFunctionPayload({mode:'review-only',sourceCommit});
 // Reuse the exact pinned, already-sanitized original Excel launcher.
 // It remains function-private and is never delivered as a raw template.
 const bundle=await buildOnlineBundle({configuration:CURRICULUM_FIXTURE,sourceCommit});
 const {routes}=validateBundle(bundle);
 const home=routes.get('/excel/index.html');
 if(home?.scope!=='excel'||bundle.manifestRevision!==review.metadata.manifestRevision)throw Error('Homepage source mismatch');
 const metadata=Object.freeze({...review.metadata,homepageSha256:hash(home.buffer)});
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
 files.set(prefix+'package.json',Buffer.from(JSON.stringify({private:true,type:'module',dependencies:{jose:'6.2.18'}})));
 files.set(prefix+'.vc-config.json',Buffer.from(JSON.stringify({runtime:'nodejs22.x',handler:'index.mjs',launcherType:'Nodejs'})));
 files.set(prefix+'index.mjs',Buffer.from(
  "import {readFileSync} from 'node:fs';\nimport {createHostedHandler,unavailable} from './ea-5r4-hosted-runtime.mjs';\n"+
  "let handler=unavailable;\ntry{handler=createHostedHandler({env:process.env,payload:readFileSync(new URL('./private-assets.json',import.meta.url)),metadata:"+
  JSON.stringify(metadata)+",transport:(url,options)=>fetch(url,options)});}catch{}\nexport default handler;\n"));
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
// Private output outside the checkout; exact clean tracked source required.
export async function stageHostedCandidate({destination,sourceCommit}={}){
 const root=fileURLToPath(new URL('../../',import.meta.url));
 const git=args=>execFileSync('git',args,{cwd:root,encoding:'utf8',stdio:['ignore','pipe','pipe'],timeout:10000}).trim();
 if(git(['rev-parse','HEAD'])!==sourceCommit||git(['status','--porcelain','--untracked-files=no']))throw Error('Clean exact checkout required');
 if(typeof destination!=='string'||!isAbsolute(destination))throw Error('Absolute private output path required');
 const dest=resolve(destination),parent=await realpath(dirname(dest)),actual=join(parent,relative(dirname(dest),dest));
 const fromRoot=relative(await realpath(root),actual);
 if(!fromRoot||(!fromRoot.startsWith('..'+sep)&&!isAbsolute(fromRoot)))throw Error('Output must be outside checkout');
 try{await lstat(actual);throw Error('Output exists');}catch(error){if(error.code!=='ENOENT')throw error;}
 const pack=await prepareHostedFunctionPayload({mode:'hosted-candidate',sourceCommit});
 const schema=await prepareHttpsSchemaCandidate({mode:'review-only'});
 const rollback=await readFile(new URL('./ea-5r4-https-rollback.sql',import.meta.url));
 const jose=fileURLToPath(new URL('../node_modules/jose',import.meta.url));
 const joseMeta=JSON.parse(await readFile(join(jose,'package.json'),'utf8'));
 if(joseMeta.version!=='6.2.18')throw Error('Exact locked runtime dependency required');
 await inventoryTree(jose);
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
 await cp(jose,join(output,'functions',prefix,'node_modules','jose'),{recursive:true,errorOnExist:true,force:false});
 await writeFile(join(output,'config.json'),JSON.stringify(pack.routing),{mode:0o600,flag:'wx'});
 await writeFile(join(actual,'install.review.sql'),schema.sql,{mode:0o600,flag:'wx'});
 await writeFile(join(actual,'rollback.review.sql'),rollback,{mode:0o600,flag:'wx'});
 const manifest={sourceCommit,projectRef:'wylxvmkcrexwfpjpbhyy',status:'HOLD_HOSTED_CANDIDATE',
  schemaSha256:schema.sha256,rollbackSha256:hash(rollback),routingSha256:hash(Buffer.from(JSON.stringify(pack.routing))),
  inventory:await inventoryTree(output),payloadSha256:pack.metadata.expectedSha256,publicAssetCount:0,runtimeDependency:'jose@6.2.18',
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
