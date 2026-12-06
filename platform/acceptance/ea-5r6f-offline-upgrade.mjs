// Exact review-only composition after EA-5R6E; no database connection.
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {preparePerformanceUpgrade} from './ea-5r6e-performance-upgrade.mjs';
const sha=s=>createHash('sha256').update(s).digest('hex');
export async function prepareOfflineUpgrade({mode}={}){
 if(mode!=='review-only')throw Error('Review-only offline upgrade required');
 const [prior,ddl]=await Promise.all([preparePerformanceUpgrade({mode}),readFile(new URL('./ea-5r6f-offline.sql',import.meta.url),'utf8')]);
 const anchor='create or replace function cp_excel_rpc_private.invoke(';
 if(prior.forward.split(anchor).length!==2)throw Error('Prior dispatcher not unique');
 const tail=prior.forward.slice(prior.forward.indexOf(anchor)),end=tail.indexOf('$$;');
 if(end<0)throw Error('Missing dispatcher delimiter');
 const old=tail.slice(0,end+3),delivery=" when capability='delivery' and op='close_session'";
 if(old.split(delivery).length!==2)throw Error('Offline dispatcher anchor mismatch');
 const uuid=i=>"jsonb_typeof(a->"+i+")='string' and (a->>"+i+")~'^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$'";
 const next=old.replace(delivery,()=>
  " when capability='delivery' and op='http_learner_offline_snapshot' and jsonb_array_length(a)=2 and jsonb_typeof(a->0)='string' and jsonb_typeof(a->1)='string' then\n"+
  "  result:=coalesce(cp_excel_private.http_learner_offline_snapshot(a->>0,a->>1),'null'::jsonb);\n"+
  " when capability='delivery' and op='http_learner_offline_sync' and jsonb_array_length(a)=6 and jsonb_typeof(a->0)='string' and jsonb_typeof(a->1)='string' and "+uuid(2)+" and "+uuid(3)+" and jsonb_typeof(a->4)='number' and (a->>4)~'^[1-9][0-9]{0,9}$' and jsonb_typeof(a->5)='object' then\n"+
  "  result:=coalesce(cp_excel_private.http_learner_offline_sync(a->>0,a->>1,(a->>2)::uuid,(a->>3)::uuid,(a->>4)::integer,a->5),'null'::jsonb);\n"+delivery);
 const guard=def=>"do $offline_guard$\nbegin\n if not exists(select 1 from pg_catalog.pg_proc p where p.oid=pg_catalog.to_regprocedure('cp_excel_rpc_private.invoke(text,bigint,text,text,text)') and p.proowner='cp_excel_owner'::pg_catalog.regrole and p.prosecdef and p.proconfig=array['search_path=pg_catalog, pg_temp']::text[] and p.prosrc=$offline_body$"+def.split('$$')[1]+"$offline_body$) then raise exception 'Offline dispatcher source or authority mismatch'; end if;\nend\n$offline_guard$;\n";
 const begin="-- EA-5R6F REVIEW ONLY. Separate owner authorization required.\nbegin;\nset local role cp_excel_owner;\nset local lock_timeout='5s';\nlock table cp_excel_rpc_private.capability_keys,cp_excel_rpc_private.nonces in access exclusive mode nowait;\n";
 const forward=begin+guard(old)+ddl+'\n'+next+'\ncommit;\n',rollback=begin+guard(next)+old+'\ncommit;\n';
 return Object.freeze({forward,rollback,forwardSha256:sha(forward),rollbackSha256:sha(rollback),hostedInstallationAuthorized:false,
 rollbackPolicy:'Disable issuance and sync first; restore exact EA-5R6E dispatcher. Retain learner records, cached packs and unsent work. Disconnected signed leases cannot be remotely recalled.'});
}
