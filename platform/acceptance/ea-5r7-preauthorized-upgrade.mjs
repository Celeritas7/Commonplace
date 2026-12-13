// Review-only Step 1A migration. Derive installed definitions from the exact
// previous package-only candidate. No connection, provider call or executor.
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {prepareRegistrationUpgrade} from './ea-5r6a-registration-upgrade.mjs';
import {preparePackageUpgrade} from './ea-5r6b-package-upgrade.mjs';
const sha=s=>createHash('sha256').update(s).digest('hex');
const replace=(s,a,b)=>{if(s.split(a).length!==2)throw Error('Step 1A source anchor mismatch: '+a);return s.replace(a,()=>b);};
function definition(sql,name){
 const start='create or replace function '+name+'(';
 if(sql.split(start).length!==2)throw Error('Step 1A routine source mismatch: '+name);
 const tail=sql.slice(sql.indexOf(start)),end=tail.indexOf('$$;');
 if(end<0)throw Error('Step 1A routine delimiter missing');
 return tail.slice(0,end+3);
}
const body=d=>d.split('$$')[1];
const privateSchema='cp_excel_private',rpcSchema='cp_excel_rpc_private';
const observe=String.raw`
declare m cp_excel_private.members%rowtype; p cp_excel_private.access_policy%rowtype;
 now_at timestamptz; session_end timestamptz; managed boolean;
begin
 if mailbox is null or provider_subject is null or length(provider_subject) not between 1 and 255
    or session_digest is null or session_digest!~'^[a-f0-9]{64}$' then return 'denied'; end if;
 select * into m from cp_excel_private.members where email=lower(btrim(mailbox)) for update;
 if not found or m.status='revoked' then return 'denied'; end if;
 if m.subject is not null and m.subject<>provider_subject then return 'denied'; end if;
 select * into p from cp_excel_private.access_policy where member_id=m.id for update;
 managed:=found;now_at:=clock_timestamp();session_end:=now_at+interval '1 hour';
 if managed then
  if p.state<>'enabled' or (p.expires_at is not null and p.expires_at<=now_at)
   or m.status not in ('pending','active') then return 'denied'; end if;
  if p.expires_at is not null then session_end:=least(session_end,p.expires_at); end if;
  if not exists(select 1 from cp_excel_private.package_assignments a where a.member_id=m.id) then return 'denied'; end if;
  if m.status='pending' then
   update cp_excel_private.members set subject=provider_subject,status='active',section='office.excel',
    approval_verified=true,approval_withdrawn=false,revision=revision+1 where id=m.id returning * into m;
   insert into cp_excel_private.section_grants values(m.id,p.mask)
    on conflict(member_id) do update set mask=excluded.mask;
   insert into cp_excel_private.events(member_id,action,revision) values(m.id,'access_activated',m.revision);
  end if;
  if p.first_known and p.first_sign_in is null then
   update cp_excel_private.access_policy set first_sign_in=now_at where member_id=m.id;
  end if;
 else
  -- Existing active learners remain on their exact original grants; never
  -- promote legacy pending approvals automatically.
  if m.status<>'active' or m.section is distinct from 'office.excel' then return 'denied'; end if;
 end if;
 if m.section is distinct from 'office.excel' or
  not exists(select 1 from cp_excel_private.section_grants g where g.member_id=m.id and (not managed or g.mask=p.mask))
 then return 'denied'; end if;
 update cp_excel_private.members set last_sign_in=now_at where id=m.id;
 delete from cp_excel_private.sessions where member_id=m.id;
 insert into cp_excel_private.sessions(digest,member_id,expires_at) values(session_digest,m.id,session_end);
 return 'ready';
exception when unique_violation then
 return 'denied';
end`;
export async function preparePreauthorizedUpgrade({mode}={}){
 if(mode!=='review-only')throw Error('Review-only Step 1A upgrade required');
 const reg=await prepareRegistrationUpgrade({mode,target:'hosted-review'});
 const pkg=await preparePackageUpgrade({mode});
 const ddl=await readFile(new URL('./ea-5r7-preauthorized.sql',import.meta.url),'utf8');
 const old={
  observe:definition(reg.forward,privateSchema+'.observe_google'),
  studio:definition(reg.forward,privateSchema+'.studio_snapshot'),
  bridge:definition(pkg.forward,rpcSchema+'.invoke')
 };
 const next={...old};
 next.observe=replace(old.observe,body(old.observe),observe);
 next.studio=replace(old.studio,"'registration_mode','email-approval','members'",
  "'registration_mode','preauthorized','access',coalesce((select jsonb_agg(jsonb_build_object("+
  "'id',p.member_id,'displayName',p.display_name,'mask',p.mask,'expiresAt',p.expires_at,"+
  "'firstSignIn',p.first_sign_in,'firstKnown',p.first_known,'state',case when p.state<>'enabled' then p.state "+
  "when p.expires_at<=clock_timestamp() then 'expired' when a.status='pending' then 'granted' else 'active' end) "+
  "order by p.member_id) from cp_excel_private.access_policy p join cp_excel_private.members a on a.id=p.member_id),'[]'::jsonb),'members'");
 next.bridge=replace(old.bridge,"  action:=a->>2; action_args:=a->3;",
  "  action:=a->>2; action_args:=a->3;\n"+
  "  -- Retired mutation paths must not bypass the new access policy.\n"+
  "  if action in ('prepare','complete','review','sections','window','packageAssign') then return denied; end if;");
 next.bridge=replace(next.bridge,"   when action='prepare'",
  "   when action='preauthManage' and jsonb_array_length(action_args)=1 and jsonb_typeof(action_args->0)='object' then result:=jsonb_build_object('allowed',true,'value',cp_excel_private.manage_learner_access(action_args->0));\n"+
  "   when action='preauthHistory' and jsonb_array_length(action_args)=1 and jsonb_typeof(action_args->0)='string' and (action_args->>0)~'^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$' then result:=jsonb_build_object('allowed',true,'value',cp_excel_private.learner_access_history((action_args->>0)::uuid));\n"+
  "   when action='prepare'");
 const signatures={observe:privateSchema+'.observe_google(text,text,text)',studio:privateSchema+'.studio_snapshot()',bridge:rpcSchema+'.invoke(text,bigint,text,text,text)'};
 const guards=defs=>'do $access_guard$\nbegin\n'+Object.entries(defs).map(([k,d])=>
  " if not exists(select 1 from pg_catalog.pg_proc p where p.oid=pg_catalog.to_regprocedure('"+signatures[k]+"') and p.proowner='cp_excel_owner'::pg_catalog.regrole and p.prosecdef and p.proconfig=array['search_path=pg_catalog"+(k==='bridge'?', pg_temp':'')+"']::text[] and p.prosrc=$access_body$"+body(d)+"$access_body$) then raise exception 'Step 1A source or authority mismatch: "+k+"'; end if;").join('\n')+'\nend\n$access_guard$;\n';
 const locks=['oauth_gate','admin_session','members','control','section_grants','sessions','oauth_flows','events','package_versions','package_assignments'].map(t=>privateSchema+'.'+t).concat([rpcSchema+'.capability_keys',rpcSchema+'.nonces']);
 const start="-- EA-5R7 Step 1A REVIEW ONLY. Separate production authorization required.\nbegin;\nset local role cp_excel_owner;\nset local lock_timeout='5s';\nlock table "+locks.join(',')+" in access exclusive mode nowait;\n";
 const defs=d=>Object.values(d).join('\n')+'\n';
 const forward=start+guards(old)+ddl+'\n'+defs(next)+'commit;\n';
 // Restoring the old admission function after a managed grant would silently
 // bypass expiration or reopen a pending approval. Refuse that rollback.
 const rollback=start+guards(next)+
  "lock table cp_excel_private.access_policy,cp_excel_private.access_history in access exclusive mode nowait;\n"+
  "do $access_rollback$ begin if exists(select 1 from cp_excel_private.access_policy) or exists(select 1 from cp_excel_private.access_history) then raise exception 'Step 1A rollback requires retained-policy review'; end if; end $access_rollback$;\n"+
  defs(old)+'commit;\n';
 return Object.freeze({forward,rollback,forwardSha256:sha(forward),rollbackSha256:sha(rollback),
  hostedInstallationAuthorized:false,rollbackPolicy:'Rollback only before any managed grant or mutation. Retain private tables. After any managed mutation, require a reviewed policy-preserving recovery; do not restore the prior expiry-blind admission routine.'});
}
