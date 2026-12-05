// EA-5R4 offline handoff. No connection, deployment, provider exchange,
// credential discovery, migration execution or production authorization.
// The caller keeps the resulting package and configuration review private.
import {createHash} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {preparePrivateSchemaCandidate} from './ea-5r2-private-schema.mjs';
import {preparePrivateFunctionPayload,prepareHttpsFunctionPayload} from './ea-5r2-private-package.mjs';
import {reviewGoogleConfiguration} from './ea-5r2-prepared-gateway.mjs';
import {preparedPoolOptions,PROJECT_REF} from './ea-5r2-runtime-transport.mjs';
const root=fileURLToPath(new URL('../../',import.meta.url));
const sha=value=>createHash('sha256').update(value).digest('hex');
const exact=(o,keys)=>o!==null&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===keys.length&&keys.every(k=>Object.hasOwn(o,k));
const reject=()=>{throw Error('EA_INSTALLATION_HANDOFF_REVIEW_REQUIRED');};
function checkCheckout(commit){
 try{
  const env=Object.fromEntries(Object.entries(process.env).filter(([k])=>!k.startsWith('GIT_')));
  const git=args=>execFileSync('git',args,{cwd:root,env,encoding:'utf8',stdio:['ignore','pipe','ignore'],timeout:5000}).trim();
  if(git(['rev-parse','HEAD'])!==commit||git(['status','--porcelain=v1','--untracked-files=no']))reject();
 }catch{reject();}
}
export async function prepareInstallationHandoff(input){
 if(!exact(input,['mode','sourceCommit','google','connection'])||input.mode!=='review-only'||
  !/^[a-f0-9]{40}$/.test(input.sourceCommit??'')||!exact(input.connection,['review','ca']))reject();
 // Snapshot the private input before any asynchronous build operation.
 const {sourceCommit,google,connection}=structuredClone(input);
 // The previous validators remain the authority for shape checks. These
 // deliberately fake passwords only exercise option validation; no pool
 // is instantiated and no option, credential or raw configuration is emitted.
 reviewGoogleConfiguration(google);
 preparedPoolOptions({mode:'review-only',review:connection.review,ca:connection.ca,
  passwords:{admission:'a'.repeat(64),delivery:'b'.repeat(64),admin:'c'.repeat(64)},env:{}});
 checkCheckout(sourceCommit);
 const [schema,payload]=await Promise.all([
  preparePrivateSchemaCandidate({mode:'review-only'}),
  preparePrivateFunctionPayload({mode:'review-only',sourceCommit})
 ]);
 checkCheckout(sourceCommit);
 if(schema.hostedInstallationAuthorized!==false||schema.publicPrivilegeClosureVerified!==false||
  payload.deploymentAllowed!==false||payload.activationAllowed!==false||payload.publicAssetCount!==0)reject();
 const r=connection.review;
 const configBinding=sha(JSON.stringify({
  projectRef:PROJECT_REF,origin:google.origin,clientId:google.clientId,redirectUri:google.redirectUri,
  administrator:{email:google.administrator.email,sub:google.administrator.sub},
  connection:{host:r.host,port:r.port,database:r.database,caSha256:r.caSha256}
 }));
 const inventory=Object.freeze(payload.inventory.map(f=>Object.freeze({...f})));
 for(const item of inventory){
  const bytes=payload.file(item.path);
  if(!bytes||bytes.length!==item.bytes||sha(bytes)!==item.sha256||!item.path.startsWith('excel-review.func/'))reject();
 }
 const manifest=Object.freeze({
  version:1,status:'HOLD_INSTALLATION_HANDOFF_ONLY',sourceCommit,projectRef:PROJECT_REF,
  configurationBinding:configBinding,privateSchemaSha256:schema.sha256,
  privatePayloadSha256:payload.metadata.expectedSha256,manifestRevision:payload.metadata.manifestRevision,
  inventory,publicAssetCount:0,configurationShapeVerified:true,trackedCheckoutMatched:true,
  managedRoleAuthorityVerified:false,sharedSecurityClosureVerified:false,hostedRollbackVerified:false,
  hostedPoolerTlsVerified:false,actualGoogleSettingsVerified:false,actualHostingVerified:false,
  hostedInstallationAuthorized:false,deploymentAllowed:false,activationAllowed:false
 });
 return Object.freeze({manifest,manifestSha256:sha(JSON.stringify(manifest)),
  // Source-pinned review artifacts, not executable installation instructions.
  schema,payload});
}

// The alternative transport needs no pooler credentials or managed-schema
// changes. The output is still review-only and contains no seeded key.
export async function prepareHttpsInstallationHandoff(input){
 if(!exact(input,['mode','sourceCommit','google','connection'])||input.mode!=='review-only'||
  !/^[a-f0-9]{40}$/.test(input.sourceCommit??'')||!exact(input.connection,['projectRef','apiOrigin']))reject();
 const {sourceCommit,google,connection}=structuredClone(input);
 reviewGoogleConfiguration(google);
 if(connection.projectRef!==PROJECT_REF||connection.apiOrigin!=='https://'+PROJECT_REF+'.supabase.co')reject();
 checkCheckout(sourceCommit);
 const [base,payload,bridge]=await Promise.all([
  preparePrivateSchemaCandidate({mode:'review-only'}),
  prepareHttpsFunctionPayload({mode:'review-only',sourceCommit}),
  readFile(new URL('./ea-5r2-https-schema.sql',import.meta.url),'utf8')
 ]);
 checkCheckout(sourceCommit);
 const sql=base.sql+'\n'+bridge;
 const schema=Object.freeze({...base,sql,sha256:sha(sql),bridgeSha256:sha(bridge)});
 if(schema.hostedInstallationAuthorized!==false||payload.deploymentAllowed!==false||payload.activationAllowed!==false||payload.publicAssetCount!==0)reject();
 const inventory=Object.freeze(payload.inventory.map(f=>Object.freeze({...f})));
 for(const item of inventory){
  const bytes=payload.file(item.path);
  if(!bytes||bytes.length!==item.bytes||sha(bytes)!==item.sha256||!item.path.startsWith('excel-review.func/'))reject();
 }
 const manifest=Object.freeze({
  version:1,status:'HOLD_HTTPS_INSTALLATION_HANDOFF_ONLY',sourceCommit,projectRef:PROJECT_REF,
  configurationBinding:sha(JSON.stringify({google,connection})),privateSchemaSha256:schema.sha256,bridgeSha256:schema.bridgeSha256,
  privatePayloadSha256:payload.metadata.expectedSha256,manifestRevision:payload.metadata.manifestRevision,
  inventory,publicAssetCount:0,configurationShapeVerified:true,trackedCheckoutMatched:true,
  managedSchemaChangesRequired:false,capabilityKeysSeeded:false,hostedRpcVerified:false,
  sharedSecurityClosureVerified:false,hostedRollbackVerified:false,actualGoogleSettingsVerified:false,
  actualHostingVerified:false,hostedInstallationAuthorized:false,deploymentAllowed:false,activationAllowed:false
 });
 return Object.freeze({manifest,manifestSha256:sha(JSON.stringify(manifest)),schema,payload});
}
