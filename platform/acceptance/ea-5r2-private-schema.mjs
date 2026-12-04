// Source-pinned private schema candidate. No connection, password, live
// migration or incumbent grant change is made by this module.
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
export const PREPARED_SCHEMA='cp_excel_private';
export const PREPARED_ROLES=Object.freeze({admission:'cp_excel_admission',delivery:'cp_excel_delivery',admin:'cp_excel_admin'});
export const PREPARED_OWNER='cp_excel_owner';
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
