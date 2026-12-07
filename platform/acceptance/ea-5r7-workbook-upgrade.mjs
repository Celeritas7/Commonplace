// Exact review-only composition after EA-5R6F. Existing signed boundary.
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {prepareOfflineUpgrade} from './ea-5r6f-offline-upgrade.mjs';
import {preparePerformanceUpgrade} from './ea-5r6e-performance-upgrade.mjs';
const sha=s=>createHash('sha256').update(s).digest('hex');
const one=(s,a,b)=>{if(s.split(a).length!==2)throw Error('Workbook dispatcher anchor mismatch');return s.replace(a,()=>b);};
export async function prepareWorkbookUpgrade({mode,profile='legacy'}={}){
 if(mode!=='review-only'||!['legacy','preauthorized'].includes(profile))throw Error('Review-only workbook upgrade required');
 const [prior,source]=await Promise.all([profile==='preauthorized'?preparePerformanceUpgrade({mode,profile}):prepareOfflineUpgrade({mode}),readFile(new URL('./ea-5r7-workbooks.sql',import.meta.url),'utf8')]);
 // The historical fixture/legacy packet stays byte-for-byte unchanged.
 // Step 1A keeps planned grants for preauthorized and suspended learners in
 // its separate policy row; never infer permission from a legacy pending row.
 const ddl=profile==='preauthorized'?preauthorizedAssignments(source):source;
 const anchor='create or replace function cp_excel_rpc_private.invoke(';
 if(prior.forward.split(anchor).length!==2)throw Error('Prior dispatcher mismatch');
 const tail=prior.forward.slice(prior.forward.indexOf(anchor)),end=tail.indexOf('$$;');
 if(end<0)throw Error('Missing dispatcher delimiter');
 const old=tail.slice(0,end+3);
 // Larger signed JSON is accepted only for the fixed admin XLSX put route.
 // Other RPCs retain the existing 8192-byte bound. Require canonical outer
 // prefix before hashing a large request; recheck parsed dispatch afterwards.
 let next=one(old,'octet_length(request)>8192',
 "(octet_length(request)>8192 and (capability<>'admin' or octet_length(request)>3000000 or request!~'^\\{\"op\":\"admin_action\",\"args\":\\[\"[a-f0-9]{64}\",\"[a-f0-9]{64}\",\"adminWorkbook\",\\[\\{\"op\":\"put\",'))");
 next=one(next," a:=p->'args'; op:=p->>'op';",
 " a:=p->'args'; op:=p->>'op';\n if octet_length(request)>8192 and not (capability='admin' and op='admin_action' and a->>2='adminWorkbook' and a->3->0->>'op'='put') then return denied;end if;");
 const delivery=" when capability='delivery' and op='close_session'";
 next=one(next,delivery," when capability='delivery' and op='http_learner_workbook' and jsonb_array_length(a)=3 and jsonb_typeof(a->0)='string' and jsonb_typeof(a->1)='string' and jsonb_typeof(a->2)='object' then\n  result:=coalesce(cp_excel_private.http_learner_workbook(a->>0,a->>1,a->2),'null'::jsonb);\n"+delivery);
 const admin="   when action='prepare'";
 next=one(next,admin,"   when action='adminWorkbook' and jsonb_array_length(action_args)=1 and jsonb_typeof(action_args->0)='object' then result:=jsonb_build_object('allowed',true,'value',cp_excel_private.admin_workbook(action_args->0));\n"+admin);
 const guard=def=>"do $wb_guard$\nbegin\n if not exists(select 1 from pg_catalog.pg_proc p where p.oid=pg_catalog.to_regprocedure('cp_excel_rpc_private.invoke(text,bigint,text,text,text)') and p.proowner='cp_excel_owner'::pg_catalog.regrole and p.prosecdef and p.proconfig=array['search_path=pg_catalog, pg_temp']::text[] and p.prosrc=$wb_body$"+def.split('$$')[1]+"$wb_body$) then raise exception 'Workbook dispatcher source or authority mismatch'; end if;\nend\n$wb_guard$;\n";
 const begin="-- EA-5R7 REVIEW ONLY. Separate approval required.\nbegin;\nset local role cp_excel_owner;\nset local lock_timeout='5s';\nlock table cp_excel_rpc_private.capability_keys,cp_excel_rpc_private.nonces in access exclusive mode nowait;\n";
 const forward=begin+guard(old)+ddl+'\n'+next+'\ncommit;\n',rollback=begin+guard(next)+old+'\ncommit;\n';
 return Object.freeze({forward,rollback,forwardSha256:sha(forward),rollbackSha256:sha(rollback),hostedInstallationAuthorized:false,
 rollbackPolicy:profile==='preauthorized'?'Disable workbooks first; restore the Step 1A performance dispatcher; retain all workbook versions, files and assignments.':'Disable workbooks first; restore exact EA-5R6F dispatcher; retain all workbook versions, files and assignments.'});
}

function preauthorizedAssignments(source){
 let ddl=one(source,' member_target uuid;mask integer;current_pkg uuid;', ' member_target uuid;mask integer;policy cp_excel_private.access_policy%rowtype;managed boolean;current_pkg uuid;');
 ddl=one(ddl,"jsonb_typeof(q->'releaseSolution') is distinct from 'boolean' or old.status<>'published' or member.status not in ('active','suspended') then raise exception 'Invalid assignment' using errcode='22023';end if;\n   select g.mask into mask from cp_excel_private.section_grants g where g.member_id=member_target;",
  "jsonb_typeof(q->'releaseSolution') is distinct from 'boolean' or old.status<>'published' then raise exception 'Invalid assignment' using errcode='22023';end if;\n"+
  "   select * into policy from cp_excel_private.access_policy where member_id=member_target for share;\n"+
  "   managed:=found;\n"+
  "   select g.mask into mask from cp_excel_private.section_grants g where g.member_id=member_target;\n"+
  "   if managed then\n"+
  "    if policy.state not in ('enabled','suspended') or (policy.expires_at is not null and policy.expires_at<=clock_timestamp()) or\n"+
  "     (policy.state='enabled' and member.status not in ('active','pending')) or\n"+
  "     (policy.state='suspended' and member.status not in ('suspended','pending')) or\n"+
  "     (member.status='active' and mask is distinct from policy.mask) then raise exception 'Learner access unavailable' using errcode='22023';end if;\n"+
  "    mask:=policy.mask;\n"+
  "   elsif member.status<>'active' then raise exception 'Explicit current learner grant required' using errcode='22023';end if;");
 ddl=one(ddl,"(member.status='active' and (coalesce(mask,0)&(1<<(old.section-1)))=0) or","(coalesce(mask,0)&(1<<(old.section-1)))=0 or");
 return ddl;
}
