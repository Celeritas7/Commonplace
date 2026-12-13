// Source-pinned private schema candidate. No connection, password, live
// migration or incumbent grant change is made by this module.
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {PREPARED_SCHEMA,PREPARED_ROLES,PREPARED_OWNER} from './ea-5r2-role-contract.mjs';
export {PREPARED_SCHEMA,PREPARED_ROLES,PREPARED_OWNER} from './ea-5r2-role-contract.mjs';
export const PRIVATE_SCHEMA_SOURCE=Object.freeze({
 base:'08e6ba2ae4350a4d1cc00d34fe0b32b2047d07e3',
 overlay:'5b3cb2fd718eee6d46cc1cae974032f9ed270ce2'
});
const digest=b=>createHash('sha256').update(b).digest('hex');
const blob=b=>createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex');
const unavailable=()=>{throw Error('PRIVATE_SCHEMA_REVIEW_REQUIRED');};
export async function preparePrivateSchemaCandidate({mode}={}){
 if(mode!=='review-only')unavailable();
 const [base,overlay]=await Promise.all([
  readFile(new URL('../tests/ea-5r2c1-private-learner-fixture.sql',import.meta.url)),
  readFile(new URL('../tests/ea-5r2-http-fixture.sql',import.meta.url))
 ]);
 if(blob(base)!==PRIVATE_SCHEMA_SOURCE.base||blob(overlay)!==PRIVATE_SCHEMA_SOURCE.overlay)unavailable();
 const source=base.toString('utf8'),anchor='create schema ea_c1 authorization ea_c1_owner;';
 if(source.split(anchor).length!==2)unavailable();
 // Drop the entire synthetic incumbent setup. Only private definitions and
 // their existing fixed capability grants are carried into this candidate.
 const translate=s=>s.replace(/\bea_c1_(owner|admission|delivery|admin)\b/g,(_,role)=>'cp_excel_'+role)
  .replace(/\bea_c1\b/g,PREPARED_SCHEMA);
 const roles=[PREPARED_OWNER,...Object.values(PREPARED_ROLES)];
 const ddl=roles.map(role=>'create role '+role+' nologin noinherit nosuperuser nocreatedb nocreaterole noreplication nobypassrls;').join('\n')+
  '\n'+translate(source.slice(source.indexOf(anchor)))+'\n'+translate(overlay.toString('utf8'));
 // Explicitly guard the private namespace; CREATE refuses collisions rather
 // than using IF NOT EXISTS. Login promotion/hosted ACL closure is separate.
 const sql='-- EA-5R2 REVIEW CANDIDATE; execute only in an owned disposable database.\n'+ddl;
 return Object.freeze({sql,sha256:digest(sql),sourceSha256:Object.freeze({base:digest(base),overlay:digest(overlay)}),
  namespace:PREPARED_SCHEMA,roles:Object.freeze(roles),hostedInstallationAuthorized:false,publicPrivilegeClosureVerified:false});
}

// Supabase PostgreSQL 16+ operators are not superusers. Creating a role
// does not automatically confer SET ROLE authority. This candidate grants
// the installer authority over the newly created private owner only, never
// an incumbent or managed role. All application roles remain NOLOGIN.
export async function prepareHttpsSchemaCandidate({mode}={}){
 if(mode!=='review-only')unavailable();
 const base=await preparePrivateSchemaCandidate({mode});
 const bridge=await readFile(new URL('./ea-5r2-https-schema.sql',import.meta.url),'utf8');
 const anchor='create schema '+PREPARED_SCHEMA+' authorization '+PREPARED_OWNER+';';
 const initial=anchor+'\nrevoke all on schema '+PREPARED_SCHEMA+' from public;\ngrant usage on schema '+PREPARED_SCHEMA+' to '+Object.values(PREPARED_ROLES).join(',')+';\nset role '+PREPARED_OWNER+';';
 const rpcAnchor='create schema cp_excel_rpc_private authorization '+PREPARED_OWNER+';';
 const rpcInitial=rpcAnchor+'\nrevoke all on schema cp_excel_rpc_private from public,anon,authenticated,authenticator,service_role;\ngrant usage on schema cp_excel_rpc_private to anon;\n\nset role '+PREPARED_OWNER+';';
 if(base.sql.split(initial).length!==2||bridge.split(rpcInitial).length!==2)unavailable();
 const ownerSet='set role '+PREPARED_OWNER+';';
 // The operator creates both schemas using its existing database CREATE
 // authority. The owner itself then performs all grants on its new objects.
 const privateSql=base.sql.replace(initial,
  'grant '+PREPARED_OWNER+' to current_user with inherit false, set true;\n'+anchor+'\n'+ownerSet+'\n'+
  'revoke all on schema '+PREPARED_SCHEMA+' from public;\ngrant usage on schema '+PREPARED_SCHEMA+' to '+Object.values(PREPARED_ROLES).join(',')+';');
 const bridgeSql=bridge.replace(rpcInitial,rpcAnchor+'\n'+ownerSet+'\n'+
  'revoke all on schema cp_excel_rpc_private from public,anon,authenticated,authenticator,service_role;\ngrant usage on schema cp_excel_rpc_private to anon;');
 // Installation is all-or-nothing. No managed-schema ACL modifications and
 // no changes to the original direct-login candidate.
 const sql='begin;\n'+privateSql+'\n'+bridgeSql+'\ncommit;\n';
 return Object.freeze({...base,sql,sha256:digest(sql),bridgeSha256:digest(bridgeSql),
  installerOwnerSetRequired:true,managedSchemaChangesRequired:false,
  hostedInstallationAuthorized:false});
}
