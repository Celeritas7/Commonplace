// Review-only composition after EA-5R6B. Never connects to a database.
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {preparePackageUpgrade} from './ea-5r6b-package-upgrade.mjs';
import {preparePreauthorizedUpgrade} from './ea-5r7-preauthorized-upgrade.mjs';
const sha=s=>createHash('sha256').update(s).digest('hex');
const one=(s,a,b)=>{if(s.split(a).length!==2)throw Error('Content dispatcher anchor mismatch');return s.replace(a,()=>b);};
export async function prepareContentUpgrade({mode,profile='legacy'}={}){
 if(mode!=='review-only'||!['legacy','preauthorized'].includes(profile))throw Error('Review-only content upgrade required');
 const [prior,ddl]=await Promise.all([profile==='preauthorized'?preparePreauthorizedUpgrade({mode}):preparePackageUpgrade({mode}),readFile(new URL('./ea-5r6d-content.sql',import.meta.url),'utf8')]);
 const anchor='create or replace function cp_excel_rpc_private.invoke(';
 if(prior.forward.split(anchor).length!==2)throw Error('Prior package dispatcher not unique');
 const tail=prior.forward.slice(prior.forward.indexOf(anchor)),end=tail.indexOf('$$;');
 if(end<0)throw Error('Missing dispatcher delimiter');
 const old=tail.slice(0,end+3);
 const d=" when capability='delivery' and op='close_session'";
 let next=one(old,d,
  " when capability='delivery' and op='http_learner_content' and jsonb_array_length(a)=4 and jsonb_typeof(a->0)='string' and jsonb_typeof(a->1)='string' and jsonb_typeof(a->2)='number' and (a->>2)~'^[1-7]$' and jsonb_typeof(a->3)='string' then\n"+
  "  result:=coalesce(cp_excel_private.http_learner_content(a->>0,a->>1,(a->>2)::integer,a->>3),'null'::jsonb);\n"+d);
 const admin="   when action='prepare'";
 next=one(next,admin,
  "   when action='contentSnapshot' and jsonb_array_length(action_args)=0 then result:=jsonb_build_object('allowed',true,'value',cp_excel_private.content_snapshot());\n"+
  "   when action='contentSave' and jsonb_array_length(action_args)=1 and jsonb_typeof(action_args->0)='object' then result:=jsonb_build_object('allowed',true,'value',cp_excel_private.content_save(action_args->0));\n"+
  "   when action='contentTransition' and jsonb_array_length(action_args)=1 and jsonb_typeof(action_args->0)='object' then result:=jsonb_build_object('allowed',true,'value',cp_excel_private.content_transition(action_args->0));\n"+admin);
 const guard=def=>"do $content_guard$\nbegin\n if not exists(select 1 from pg_catalog.pg_proc p where p.oid=pg_catalog.to_regprocedure('cp_excel_rpc_private.invoke(text,bigint,text,text,text)') and p.proowner='cp_excel_owner'::pg_catalog.regrole and p.prosecdef and p.proconfig=array['search_path=pg_catalog, pg_temp']::text[] and p.prosrc=$content_body$"+def.split('$$')[1]+"$content_body$) then raise exception 'Content dispatcher source or authority mismatch'; end if;\nend\n$content_guard$;\n";
 const begin="-- EA-5R6D REVIEW ONLY. Separate approval required.\nbegin;\nset local role cp_excel_owner;\nset local lock_timeout='5s';\nlock table cp_excel_rpc_private.capability_keys,cp_excel_rpc_private.nonces in access exclusive mode nowait;\n";
 const forward=begin+guard(old)+ddl+'\n'+next+'\ncommit;\n',rollback=begin+guard(next)+old+'\ncommit;\n';
 return Object.freeze({forward,rollback,forwardSha256:sha(forward),rollbackSha256:sha(rollback),hostedInstallationAuthorized:false,
  rollbackPolicy:profile==='preauthorized'?'Disable content first; restore Step 1A dispatcher. Preserve access policy and all content versions.':'Disable content feature first; restore EA-5R6B dispatcher. Preserve all content versions, drafts and private quiz keys; separately review a future re-enable.'});
}
