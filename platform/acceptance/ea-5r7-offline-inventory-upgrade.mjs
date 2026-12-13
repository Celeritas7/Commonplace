// Review-only component of Step 4. Deliberately not registered in the
// operational release assembler or hosted gateway until full offline review.
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {prepareOriginalUpgrade} from './ea-5r7-original-upgrade.mjs';
const sha=s=>createHash('sha256').update(s).digest('hex');
export async function prepareOfflineInventoryUpgrade({mode,scoped}={}){
 if(mode!=='review-only')throw Error('Review-only offline inventory required');
 const [prior,ddl]=await Promise.all([prepareOriginalUpgrade({mode,scoped}),readFile(new URL('./ea-5r7-offline-inventory.sql',import.meta.url),'utf8')]);
 const anchor='create or replace function cp_excel_rpc_private.invoke(';
 if(prior.forward.split(anchor).length!==2)throw Error('Original learning dispatcher mismatch');
 const tail=prior.forward.slice(prior.forward.indexOf(anchor)),end=tail.indexOf('$$;');
 if(end<0)throw Error('Missing dispatcher delimiter');
 const old=tail.slice(0,end+3),delivery=" when capability='delivery' and op='close_session'";
 if(old.split(delivery).length!==2)throw Error('Offline inventory dispatcher anchor mismatch');
 const next=old.replace(delivery,()=>
  " when capability='delivery' and op='http_learner_offline_inventory' and jsonb_array_length(a)=2 and jsonb_typeof(a->0)='string' and jsonb_typeof(a->1)='string' then\n"+
  "  result:=coalesce(cp_excel_private.http_learner_offline_inventory(a->>0,a->>1),'null'::jsonb);\n"+delivery);
 const guard=definition=>"do $inventory_guard$\nbegin\n if not exists(select 1 from pg_catalog.pg_proc p where p.oid=pg_catalog.to_regprocedure('cp_excel_rpc_private.invoke(text,bigint,text,text,text)') and p.proowner='cp_excel_owner'::pg_catalog.regrole and p.prosecdef and p.proconfig=array['search_path=pg_catalog, pg_temp']::text[] and p.prosrc=$inventory_body$"+definition.split('$$')[1]+"$inventory_body$) then raise exception 'Offline inventory dispatcher source or authority mismatch'; end if;\nend\n$inventory_guard$;\n";
 const begin="-- EA-5R7 Step 4 inventory REVIEW ONLY.\nbegin;\nset local role cp_excel_owner;\nset local lock_timeout='5s';\nlock table cp_excel_rpc_private.capability_keys,cp_excel_rpc_private.nonces in access exclusive mode nowait;\n";
 const forward=begin+guard(old)+ddl+'\n'+next+'\ncommit;\n';
 // The new routine is read-only and has no retained data. Keep it inaccessible
 // when rolling back; explicitly remove only this routine, not any records.
 const rollback=begin+guard(next)+old+'\ndrop function cp_excel_private.http_learner_offline_inventory(text,text);\ncommit;\n';
 return Object.freeze({forward,rollback,forwardSha256:sha(forward),rollbackSha256:sha(rollback),hostedInstallationAuthorized:false,deploymentAllowed:false,activationAllowed:false});
}
