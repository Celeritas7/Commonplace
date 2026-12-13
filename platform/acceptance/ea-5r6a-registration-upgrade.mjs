// Review-only migration builder. Does not connect to a database or execute SQL.
// Derive all four existing routines from the already source-pinned installer.
// Do not alter the sealed EA-5R4 installation or grant any new privileges.
import {createHash} from 'node:crypto';
import {preparePrivateSchemaCandidate} from './ea-5r2-private-schema.mjs';

const digest=s=>createHash('sha256').update(s).digest('hex');
const replaceOne=(source,old,next)=>{
 if(source.split(old).length!==2)throw Error('EA-5R6A source anchor mismatch');
 return source.replace(old,()=>next);
};
function definition(sql,schema,name){
 const start='create function '+schema+'.'+name+'(';
 if(sql.split(start).length!==2)throw Error('EA-5R6A routine source mismatch: '+name);
 const tail=sql.slice(sql.indexOf(start)),end=tail.indexOf('$$;');
 if(end<0)throw Error('EA-5R6A routine delimiter missing');
 const def=tail.slice(0,end+3);
 if(def.split('$$').length!==3)throw Error('EA-5R6A unexpected routine body');
 return def;
}
const body=def=>def.split('$$')[1];

export async function prepareRegistrationUpgrade({mode,target}={}){
 if(mode!=='review-only'||!['disposable','hosted-review'].includes(target))throw Error('Review-only registration upgrade required');
 const pinned=await preparePrivateSchemaCandidate({mode});
 const fixture=target==='disposable',schema=fixture?'ea_c1':'cp_excel_private',owner=fixture?'ea_c1_owner':'cp_excel_owner';
 const source=fixture?pinned.sql.replace(/\bcp_excel_private\b/g,schema).replace(/\bcp_excel_owner\b/g,owner):pinned.sql;
 const signatures={observe_google:'text,text,text',review_signup:'uuid,integer,text',signup_window:'integer',studio_snapshot:''};
 const old=Object.fromEntries(Object.keys(signatures).map(name=>[name,definition(source,schema,name)]));
 const next={...old};
 next.observe_google=replaceOne(next.observe_google,'declare m '+schema+'.members%rowtype; window_end timestamptz;','declare m '+schema+'.members%rowtype;');
 next.observe_google=replaceOne(next.observe_google,
 '  select open_until into window_end from '+schema+'.control where singleton for share;\n'+
 '  if window_end is null or window_end<=clock_timestamp() or m.approval_expires<=clock_timestamp() then',
 '  if m.approval_withdrawn or m.approval_expires<=clock_timestamp() then');
 next.review_signup=replaceOne(next.review_signup,
 " if decision is null or decision not in ('withdraw','renew') then raise exception 'Invalid approval review' using errcode='22023'; end if;",
 " if decision is null or decision not in ('withdraw','renew','reapprove') then raise exception 'Invalid approval review' using errcode='22023'; end if;\n"+
 " if decision='reapprove' then\n"+
 "  update "+schema+".members set status='pending',section=null,approval_withdrawn=false,approval_verified=false,\n"+
 "   approval_expires=clock_timestamp()+interval '24 hours',last_sign_in=null,revision=revision+1\n"+
 "   where id=target and revision=expected_revision and status='revoked' and subject is not null\n"+
 "   returning revision into next_revision;\n"+
 "  if not found then raise exception 'Fresh approval conflict' using errcode='40001'; end if;\n"+
 "  delete from "+schema+".sessions where member_id=target;\n"+
 "  delete from "+schema+".section_grants where member_id=target;\n"+
 "  insert into "+schema+".events(member_id,action,revision) values(target,'reapproved',next_revision);\n"+
 "  return next_revision;\n"+
 " end if;");
 // Retain the existing function identity/ACL for old callers, but reject
 // attempts to open the retired global window. Only individual approvals count.
 next.signup_window=replaceOne(next.signup_window,body(old.signup_window),'\nbegin\n return false;\nend');
 next.studio_snapshot=replaceOne(next.studio_snapshot,
 "select jsonb_build_object('window_open',coalesce(c.open_until>clock_timestamp(),false),\n  'open_until',c.open_until,'members'",
 "select jsonb_build_object('window_open',false,\n  'open_until',null,'registration_mode','email-approval','members'");
 function guard(expected){
  return 'do $ea_guard$\nbegin\n'+Object.entries(expected).map(([name,def])=>
   " if not exists(select 1 from pg_catalog.pg_proc p where p.oid=pg_catalog.to_regprocedure('"+schema+'.'+name+'('+signatures[name]+")')"+
   " and p.proowner='"+owner+"'::pg_catalog.regrole and p.prosecdef and p.proconfig=array['search_path=pg_catalog']::text[]"+
   " and p.prosrc=$ea_body$"+body(def)+"$ea_body$) then raise exception 'EA-5R6A source or authority mismatch: "+name+"'; end if;"
  ).join('\n')+'\nend\n$ea_guard$;\n';
 }
 function packet(expected,replacement){
  const locks=['oauth_gate','admin_session','members','control','section_grants','sessions','oauth_flows','events'].map(t=>schema+'.'+t);
  return '-- EA-5R6A REVIEW CANDIDATE ONLY. Separate hosted approval required.\n'+
   'begin;\nset local role '+owner+';\nset local lock_timeout = \'5s\';\n'+
   'lock table '+locks.join(', ')+' in access exclusive mode nowait;\n'+guard(expected)+
   Object.values(replacement).map(d=>d.replace('create function ','create or replace function ')).join('\n')+
   '\nupdate '+schema+'.control set open_until=null where singleton;\ncommit;\n';
 }
 const forward=packet(old,next),rollback=packet(next,old);
 return Object.freeze({target,forward,rollback,forwardSha256:digest(forward),rollbackSha256:digest(rollback),
  routines:Object.freeze(Object.keys(signatures)),hostedInstallationAuthorized:false,
  rollbackPolicy:'Restore original routine bodies and close global signup. Preserve current account rows, identity bindings, revisions and audit events; do not undo individually authorized lifecycle changes.'});
}
