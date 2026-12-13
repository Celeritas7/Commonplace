// Review-only successor. Never registers the operational release assembler.
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {prepareOfflineOriginalSyncUpgrade} from './ea-5r7-offline-original-sync-upgrade.mjs';
const sha=s=>createHash('sha256').update(s).digest('hex');
const one=(s,a,b)=>{if(s.split(a).length!==2)throw Error('Offline supplemental sync dispatcher anchor mismatch');return s.replace(a,()=>b);};
export async function prepareOfflineSupplementalSyncUpgrade({mode,scoped}={}){
 if(mode!=='review-only')throw Error('Review-only supplemental sync upgrade required');
 const [prior,ddl]=await Promise.all([prepareOfflineOriginalSyncUpgrade({mode,scoped}),readFile(new URL('./ea-5r7-offline-supplemental-sync.sql',import.meta.url),'utf8')]);
 const anchor='create or replace function cp_excel_rpc_private.invoke(';
 if(prior.forward.split(anchor).length!==2)throw Error('Offline inventory dispatcher mismatch');
 const tail=prior.forward.slice(prior.forward.indexOf(anchor)),end=tail.indexOf('$$;');
 if(end<0)throw Error('Missing dispatcher delimiter');
 const old=tail.slice(0,end+3);
 let next=old;
 const delivery=" when capability='delivery' and op='close_session'";
 next=one(next,delivery,
  " when capability='delivery' and op='http_learner_offline_supplemental_sync' and jsonb_array_length(a)=3 and jsonb_typeof(a->0)='string' and jsonb_typeof(a->1)='string' and jsonb_typeof(a->2)='object' then\n"+
  "  result:=coalesce(cp_excel_private.http_learner_offline_supplemental_sync(a->>0,a->>1,a->2),'null'::jsonb);\n"+delivery);
 const guard=def=>"do $offline_supplemental_guard$\nbegin\n if not exists(select 1 from pg_catalog.pg_proc p where p.oid=pg_catalog.to_regprocedure('cp_excel_rpc_private.invoke(text,bigint,text,text,text)') and p.proowner='cp_excel_owner'::pg_catalog.regrole and p.prosecdef and p.proconfig=array['search_path=pg_catalog, pg_temp']::text[] and p.prosrc=$offline_supplemental_body$"+def.split('$$')[1]+"$offline_supplemental_body$) then raise exception 'Offline supplemental sync dispatcher source or authority mismatch'; end if;\nend\n$offline_supplemental_guard$;\n";
 const begin="-- EA-5R7 Step 4 supplemental sync REVIEW ONLY.\nbegin;\nset local role cp_excel_owner;\nset local lock_timeout='5s';\nlock table cp_excel_rpc_private.capability_keys,cp_excel_rpc_private.nonces,cp_excel_private.members,cp_excel_private.access_policy,cp_excel_private.performance_events in access exclusive mode nowait;\n";
 const forward=begin+guard(old)+ddl+'\n'+next+'\ncommit;\n';
 const rollback=begin+guard(next)+old+'\ndrop function cp_excel_private.http_learner_offline_supplemental_sync(text,text,jsonb);\ncommit;\n';
 return Object.freeze({forward,rollback,forwardSha256:sha(forward),rollbackSha256:sha(rollback),hostedInstallationAuthorized:false,deploymentAllowed:false,activationAllowed:false});
}
