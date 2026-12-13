// Review-only successor. Never registers the operational release assembler.
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {prepareOfflineInventoryUpgrade} from './ea-5r7-offline-inventory-upgrade.mjs';
const sha=s=>createHash('sha256').update(s).digest('hex');
const one=(s,a,b)=>{if(s.split(a).length!==2)throw Error('Offline original sync dispatcher anchor mismatch');return s.replace(a,()=>b);};
export async function prepareOfflineOriginalSyncUpgrade({mode,scoped}={}){
 if(mode!=='review-only')throw Error('Review-only original sync upgrade required');
 const [prior,ddl]=await Promise.all([prepareOfflineInventoryUpgrade({mode,scoped}),readFile(new URL('./ea-5r7-offline-original-sync.sql',import.meta.url),'utf8')]);
 const anchor='create or replace function cp_excel_rpc_private.invoke(';
 if(prior.forward.split(anchor).length!==2)throw Error('Offline inventory dispatcher mismatch');
 const tail=prior.forward.slice(prior.forward.indexOf(anchor)),end=tail.indexOf('$$;');
 if(end<0)throw Error('Missing dispatcher delimiter');
 const old=tail.slice(0,end+3),marker="(capability='delivery' and octet_length(request)<=307200 and request~'";
 // The operation has the same reviewed large-save envelope as its original
 // online counterpart; no larger envelope for quiz or any other capability.
 const prefix='^\\{"op":"http_learner_offline_original_sync","args":\\["[a-f0-9]{64}","[a-f0-9]{64}",\\{';
 let next=one(old,marker,marker+prefix+"') or "+marker);
 const large="(capability='delivery' and op='http_learner_original_learning' and a->2->>'op'='save' and octet_length(request)<=307200)";
 next=one(next,large,large+" or (capability='delivery' and op='http_learner_offline_original_sync' and a->2->>'op'='save' and octet_length(request)<=307200)");
 const delivery=" when capability='delivery' and op='close_session'";
 next=one(next,delivery,
  " when capability='delivery' and op='http_learner_offline_original_sync' and jsonb_array_length(a)=3 and jsonb_typeof(a->0)='string' and jsonb_typeof(a->1)='string' and jsonb_typeof(a->2)='object' then\n"+
  "  result:=coalesce(cp_excel_private.http_learner_offline_original_sync(a->>0,a->>1,a->2),'null'::jsonb);\n"+delivery);
 const guard=def=>"do $offline_original_guard$\nbegin\n if not exists(select 1 from pg_catalog.pg_proc p where p.oid=pg_catalog.to_regprocedure('cp_excel_rpc_private.invoke(text,bigint,text,text,text)') and p.proowner='cp_excel_owner'::pg_catalog.regrole and p.prosecdef and p.proconfig=array['search_path=pg_catalog, pg_temp']::text[] and p.prosrc=$offline_original_body$"+def.split('$$')[1]+"$offline_original_body$) then raise exception 'Offline original sync dispatcher source or authority mismatch'; end if;\nend\n$offline_original_guard$;\n";
 const begin="-- EA-5R7 Step 4 original sync REVIEW ONLY.\nbegin;\nset local role cp_excel_owner;\nset local lock_timeout='5s';\nlock table cp_excel_rpc_private.capability_keys,cp_excel_rpc_private.nonces,cp_excel_private.members,cp_excel_private.access_policy,cp_excel_private.original_learning_records in access exclusive mode nowait;\n";
 const forward=begin+guard(old)+ddl+'\n'+next+'\ncommit;\n';
 const rollback=begin+guard(next)+old+'\ndrop function cp_excel_private.http_learner_offline_original_sync(text,text,jsonb);\ncommit;\n';
 return Object.freeze({forward,rollback,forwardSha256:sha(forward),rollbackSha256:sha(rollback),hostedInstallationAuthorized:false,deploymentAllowed:false,activationAllowed:false});
}
