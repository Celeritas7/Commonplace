// Exact Step 2 successor; build review packets only, never execute them.
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {prepareWorkbookUpgrade} from './ea-5r7-workbook-upgrade.mjs';
const sha=s=>createHash('sha256').update(s).digest('hex');
const one=(s,a,b)=>{if(s.split(a).length!==2)throw Error('Submission dispatcher anchor mismatch: '+a);return s.replace(a,()=>b);};
export async function prepareSubmissionUpgrade({mode}={}){
 if(mode!=='review-only')throw Error('Review-only submission upgrade required');
 const [prior,ddl]=await Promise.all([prepareWorkbookUpgrade({mode,profile:'preauthorized'}),readFile(new URL('./ea-5r7-submissions.sql',import.meta.url),'utf8')]);
 const anchor='create or replace function cp_excel_rpc_private.invoke(';
 if(prior.forward.split(anchor).length!==2)throw Error('Prior online dispatcher mismatch');
 const tail=prior.forward.slice(prior.forward.indexOf(anchor)),end=tail.indexOf('$$;');
 if(end<0)throw Error('Missing dispatcher delimiter');
 const old=tail.slice(0,end+3);
 // Preserve the old 8192-byte request guard for every operation except the
 // two exact binary receipt routes. Keep the 3 MB signed envelope ceiling.
 const start="(octet_length(request)>8192 and (capability<>'admin' or octet_length(request)>3000000 or request!~'";
 const stop="')) or proof is null";
 if(old.split(start).length!==2)throw Error('Large request guard mismatch');
 const prefix=old.slice(old.indexOf(start)+start.length).split(stop)[0];
 if(!prefix.startsWith('^')||!prefix.includes('adminWorkbook')||!prefix.endsWith('put",')||old.split(start+prefix+stop).length!==2)throw Error('Workbook prefix mismatch');
 const learnerPrefix=String.raw`^\{"op":"http_learner_submission","args":\["[a-f0-9]{64}","[a-f0-9]{64}",\{"op":"submit",`;
 let next=one(old,start+prefix+stop,
  "(octet_length(request)>8192 and (octet_length(request)>3000000 or not ((capability='admin' and request~'"+prefix+"') or (capability='delivery' and request~'"+learnerPrefix+"')))) or proof is null");
 next=one(next," if octet_length(request)>8192 and not (capability='admin' and op='admin_action' and a->>2='adminWorkbook' and a->3->0->>'op'='put') then return denied;end if;",
  " if octet_length(request)>8192 and not ((capability='admin' and op='admin_action' and a->>2='adminWorkbook' and a->3->0->>'op'='put') or (capability='delivery' and op='http_learner_submission' and a->2->>'op'='submit')) then return denied;end if;");
 const delivery=" when capability='delivery' and op='close_session'";
 next=one(next,delivery," when capability='delivery' and op='http_learner_submission' and jsonb_array_length(a)=3 and jsonb_typeof(a->0)='string' and jsonb_typeof(a->1)='string' and jsonb_typeof(a->2)='object' then\n  result:=coalesce(cp_excel_private.http_learner_submission(a->>0,a->>1,a->2),'null'::jsonb);\n"+delivery);
 const admin="   when action='prepare'";
 next=one(next,admin,"   when action='adminSubmission' and jsonb_array_length(action_args)=1 and jsonb_typeof(action_args->0)='object' then result:=jsonb_build_object('allowed',true,'value',cp_excel_private.admin_submission(action_args->0));\n"+admin);
 const guard=def=>"do $sub_guard$\nbegin\n if not exists(select 1 from pg_catalog.pg_proc p where p.oid=pg_catalog.to_regprocedure('cp_excel_rpc_private.invoke(text,bigint,text,text,text)') and p.proowner='cp_excel_owner'::pg_catalog.regrole and p.prosecdef and p.proconfig=array['search_path=pg_catalog, pg_temp']::text[] and p.prosrc=$sub_body$"+def.split('$$')[1]+"$sub_body$) then raise exception 'Submission dispatcher source or authority mismatch'; end if;\nend\n$sub_guard$;\n";
 const begin="-- EA-5R7 Step 3 submissions REVIEW ONLY.\nbegin;\nset local role cp_excel_owner;\nset local lock_timeout='5s';\nlock table cp_excel_rpc_private.capability_keys,cp_excel_rpc_private.nonces,cp_excel_private.members,cp_excel_private.access_policy,cp_excel_private.workbook_control,cp_excel_private.workbook_versions,cp_excel_private.workbook_files,cp_excel_private.workbook_assignments in access exclusive mode nowait;\n";
 const forward=begin+guard(old)+ddl+'\n'+next+'\ncommit;\n';
 const rollback=begin+"lock table cp_excel_private.workbook_submissions,cp_excel_private.workbook_submission_reviews in access exclusive mode nowait;\n"+guard(next)+old+'\ncommit;\n';
 return Object.freeze({forward,rollback,forwardSha256:sha(forward),rollbackSha256:sha(rollback),hostedInstallationAuthorized:false,
  rollbackPolicy:'Disable submissions first; restore exact Step 2 dispatcher. Keep all submitted bytes, version links and immutable manual reviews. Retained-catalog reactivation requires review.'});
}
