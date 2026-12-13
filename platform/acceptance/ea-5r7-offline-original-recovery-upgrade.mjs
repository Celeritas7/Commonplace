// Review-only successor. Never registers the operational release assembler.
// Adds one read-only delivery operation after the reviewed supplemental sync.
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {prepareOfflineSupplementalSyncUpgrade} from './ea-5r7-offline-supplemental-sync-upgrade.mjs';
const sha=s=>createHash('sha256').update(s).digest('hex');
const one=(s,a,b)=>{if(s.split(a).length!==2)throw Error('Offline original recovery dispatcher anchor mismatch');return s.replace(a,()=>b);};
export async function prepareOfflineOriginalRecoveryUpgrade({mode,scoped}={}){
 if(mode!=='review-only')throw Error('Review-only original recovery upgrade required');
 const [prior,ddl]=await Promise.all([prepareOfflineSupplementalSyncUpgrade({mode,scoped}),readFile(new URL('./ea-5r7-offline-original-recovery.sql',import.meta.url),'utf8')]);
 const anchor='create or replace function cp_excel_rpc_private.invoke(';
 if(prior.forward.split(anchor).length!==2)throw Error('Offline supplemental dispatcher mismatch');
 const tail=prior.forward.slice(prior.forward.indexOf(anchor)),end=tail.indexOf('$$;');
 if(end<0)throw Error('Missing dispatcher delimiter');
 const old=tail.slice(0,end+3);
 // Ordinary 8 KiB delivery envelope only; no large-save allowance.
 const delivery=" when capability='delivery' and op='close_session'";
 const next=one(old,delivery,
  " when capability='delivery' and op='http_learner_offline_original_recover' and jsonb_array_length(a)=3 and jsonb_typeof(a->0)='string' and jsonb_typeof(a->1)='string' and jsonb_typeof(a->2)='object' then\n"+
  "  result:=coalesce(cp_excel_private.http_learner_offline_original_recover(a->>0,a->>1,a->2),'null'::jsonb);\n"+delivery);
 const guard=def=>"do $offline_recovery_guard$\nbegin\n if not exists(select 1 from pg_catalog.pg_proc p where p.oid=pg_catalog.to_regprocedure('cp_excel_rpc_private.invoke(text,bigint,text,text,text)') and p.proowner='cp_excel_owner'::pg_catalog.regrole and p.prosecdef and p.proconfig=array['search_path=pg_catalog, pg_temp']::text[] and p.prosrc=$offline_recovery_body$"+def.split('$$')[1]+"$offline_recovery_body$) then raise exception 'Offline original recovery dispatcher source or authority mismatch'; end if;\nend\n$offline_recovery_guard$;\n";
 const begin="-- EA-5R7 Step 4 original worksheet recovery REVIEW ONLY.\nbegin;\nset local role cp_excel_owner;\nset local lock_timeout='5s';\nlock table cp_excel_rpc_private.capability_keys,cp_excel_rpc_private.nonces,cp_excel_private.members,cp_excel_private.access_policy,cp_excel_private.original_learning_records in access exclusive mode nowait;\n";
 const forward=begin+guard(old)+ddl+'\n'+next+'\ncommit;\n';
 const rollback=begin+guard(next)+old+'\ndrop function cp_excel_private.http_learner_offline_original_recover(text,text,jsonb);\ncommit;\n';
 return Object.freeze({forward,rollback,forwardSha256:sha(forward),rollbackSha256:sha(rollback),hostedInstallationAuthorized:false,deploymentAllowed:false,activationAllowed:false});
}
