// Offline review packaging only. No deployment, network or activation action.
import {readFile,writeFile,mkdir,readdir,realpath} from 'node:fs/promises';
import {resolve,join,sep} from 'node:path';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {buildOnlineBundle,repositoryRoot} from './build.mjs';
import {validateBundle} from './gateway.mjs';
const [, ,input,output,...extra]=process.argv;
if(!input||!output||extra.length)throw Error('Usage: node platform/excel-online/prepare.mjs PRIVATE_CONFIG EMPTY_EXTERNAL_DIRECTORY');
const git=(...args)=>execFileSync('git',args,{cwd:repositoryRoot,encoding:'utf8'}).trim();
const commit=git('rev-parse','HEAD');
if(git('status','--porcelain','--untracked-files=normal'))throw Error('Use a clean reviewed checkout');
const config=JSON.parse(await readFile(resolve(input),'utf8'));
const target=resolve(output);
await mkdir(target,{recursive:true});
const actual=await realpath(target),root=await realpath(repositoryRoot);
if(actual===root||actual.startsWith(root+sep)||(await readdir(actual)).length)throw Error('Choose an empty external directory');
const bundle=await buildOnlineBundle({configuration:config,sourceCommit:commit});
validateBundle(bundle);
const body=JSON.stringify(bundle);
await writeFile(join(actual,'private-bundle.json'),body,{mode:0o600,flag:'wx'});
const review={version:1,source_commit:commit,manifest_revision:bundle.manifestRevision,origin:config.origin,
 project_ref:config.project_ref,scope:'unverified-isolated-target',hosted_readiness:'not-assessed',deployed:false,
 bundle_sha256:createHash('sha256').update(body).digest('hex'),
 routes:bundle.entries.map(({route,scope,sha256})=>({route,scope,sha256}))};
await writeFile(join(actual,'review.json'),JSON.stringify(review,null,2)+'\n',{mode:0o600,flag:'wx'});
console.log('Prepared '+bundle.entries.length+' reviewed routes. Keep the whole bundle private; no deployment was performed.');
