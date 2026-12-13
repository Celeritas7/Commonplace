// Exact review-only composition after EA-5R6D, no database connection.
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {prepareContentUpgrade} from './ea-5r6d-content-upgrade.mjs';
const sha=s=>createHash('sha256').update(s).digest('hex');
const one=(s,a,b)=>{if(s.split(a).length!==2)throw Error('Performance dispatcher anchor mismatch');return s.replace(a,()=>b);};
export async function preparePerformanceUpgrade({mode,profile='legacy'}={}){
 if(mode!=='review-only'||!['legacy','preauthorized'].includes(profile))throw Error('Review-only performance upgrade required');
 const [prior,ddl]=await Promise.all([prepareContentUpgrade({mode,profile}),readFile(new URL('./ea-5r6e-performance.sql',import.meta.url),'utf8')]);
 const anchor='create or replace function cp_excel_rpc_private.invoke(';
 if(prior.forward.split(anchor).length!==2)throw Error('Prior content dispatcher not unique');
 const tail=prior.forward.slice(prior.forward.indexOf(anchor)),end=tail.indexOf('$$;');
 if(end<0)throw Error('Missing dispatcher delimiter');
 const old=tail.slice(0,end+3);
 const delivery=" when capability='delivery' and op='close_session'";
 let next=one(old,delivery,
  " when capability='delivery' and op='http_learner_performance' and jsonb_array_length(a)=3 and jsonb_typeof(a->0)='string' and jsonb_typeof(a->1)='string' and jsonb_typeof(a->2)='object' then\n"+
  "  result:=coalesce(cp_excel_private.http_learner_performance(a->>0,a->>1,a->2),'null'::jsonb);\n"+delivery);
 const admin="   when action='prepare'";
 next=one(next,admin,
  "   when action='adminPerformance' and jsonb_array_length(action_args)=2 and jsonb_typeof(action_args->0)='string' and (action_args->>0)~'^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$' and jsonb_typeof(action_args->1)='object' then result:=jsonb_build_object('allowed',true,'value',cp_excel_private.admin_performance((action_args->>0)::uuid,action_args->1));\n"+admin);
 const guard=def=>"do $performance_guard$\nbegin\n if not exists(select 1 from pg_catalog.pg_proc p where p.oid=pg_catalog.to_regprocedure('cp_excel_rpc_private.invoke(text,bigint,text,text,text)') and p.proowner='cp_excel_owner'::pg_catalog.regrole and p.prosecdef and p.proconfig=array['search_path=pg_catalog, pg_temp']::text[] and p.prosrc=$performance_body$"+def.split('$$')[1]+"$performance_body$) then raise exception 'Performance dispatcher source or authority mismatch'; end if;\nend\n$performance_guard$;\n";
 const begin="-- EA-5R6E REVIEW ONLY. Separate approval required.\nbegin;\nset local role cp_excel_owner;\nset local lock_timeout='5s';\nlock table cp_excel_rpc_private.capability_keys,cp_excel_rpc_private.nonces in access exclusive mode nowait;\n";
 const forward=begin+guard(old)+ddl+'\n'+next+'\ncommit;\n',rollback=begin+guard(next)+old+'\ncommit;\n';
 return Object.freeze({forward,rollback,forwardSha256:sha(forward),rollbackSha256:sha(rollback),hostedInstallationAuthorized:false,
  rollbackPolicy:'Disable performance feature first; restore exact EA-5R6D dispatcher. Retain all private learner events, content versions and existing personal records.'});
}
