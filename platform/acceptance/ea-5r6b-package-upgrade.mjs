// Review-only migration builder, never a database connection or SQL executor.
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
const hash=s=>createHash('sha256').update(s).digest('hex');
const replaceOne=(s,a,b)=>{if(s.split(a).length!==2)throw Error('Package bridge anchor mismatch');return s.replace(a,()=>b);};
export async function preparePackageUpgrade({mode}={}){
 if(mode!=='review-only')throw Error('Review-only package upgrade required');
 const [source,ddl]=await Promise.all([
  readFile(new URL('./ea-5r2-https-schema.sql',import.meta.url),'utf8'),
  readFile(new URL('./ea-5r6b-packages.sql',import.meta.url),'utf8')
 ]);
 const start='create function cp_excel_rpc_private.invoke(';
 if(source.split(start).length!==2)throw Error('Unexpected bridge source');
 const tail=source.slice(source.indexOf(start)),end=tail.indexOf('$$;');
 if(end<0)throw Error('Missing bridge definition');
 const original=tail.slice(0,end+3);
 const check=(i,type,array)=>"jsonb_typeof("+array+"->"+i+")='"+type+"'";
 const string=(i,a)=>check(i,'string',a);
 const num=(i,a)=>check(i,'number',a)+" and ("+a+"->>"+i+")~'^[0-9]{1,10}$'";
 const u=(i,a)=>string(i,a)+" and ("+a+"->>"+i+")~'^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$'";
 const call=(name,types,a)=>'cp_excel_private.'+name+'('+types.map((t,i)=>'('+a+'->>'+i+')::'+t).join(',')+')';
 const beforeDelivery=" when capability='delivery' and op='close_session'";
 const beforeAdmin="   when action='prepare'";
 let upgraded=replaceOne(original,beforeDelivery,
  " when capability='delivery' and op='http_learner_package' and jsonb_array_length(a)=2 and "+string(0,'a')+" and "+string(1,'a')+" then\n  result:=coalesce("+call('http_learner_package',['text','text'],'a')+",'null'::jsonb);\n"+beforeDelivery);
 const aa='action_args';
 upgraded=replaceOne(upgraded,beforeAdmin,
  "   when action='packageSnapshot' and jsonb_array_length(action_args)=0 then result:=jsonb_build_object('allowed',true,'value',cp_excel_private.package_snapshot());\n"+
  "   when action='packagePublish' and jsonb_array_length(action_args)=5 and "+[string(0,aa),num(1,aa),string(2,aa),string(3,aa),string(4,aa)].join(' and ')+" then result:=jsonb_build_object('allowed',true,'value',"+call('package_publish',['text','integer','text','text','text'],aa)+");\n"+
  "   when action='packageAssign' and jsonb_array_length(action_args)=4 and "+[u(0,aa),num(1,aa),u(2,aa),num(3,aa)].join(' and ')+" then result:=jsonb_build_object('allowed',true,'value',"+call('package_assign',['uuid','integer','uuid','integer'],aa)+");\n"+beforeAdmin);
 const guard=def=>"do $pkg_guard$\nbegin\n if not exists(select 1 from pg_catalog.pg_proc p where p.oid=pg_catalog.to_regprocedure('cp_excel_rpc_private.invoke(text,bigint,text,text,text)') and p.proowner='cp_excel_owner'::pg_catalog.regrole and p.prosecdef and p.proconfig=array['search_path=pg_catalog, pg_temp']::text[] and p.prosrc=$pkg_body$"+def.split('$$')[1]+"$pkg_body$) then raise exception 'Package bridge source or authority mismatch'; end if;\nend\n$pkg_guard$;\n";
 const replacement=def=>def.replace('create function ','create or replace function ');
 const begin="-- EA-5R6B REVIEW ONLY. No hosted installation authorization.\nbegin;\nset local role cp_excel_owner;\nset local lock_timeout='5s';\nlock table cp_excel_rpc_private.capability_keys,cp_excel_rpc_private.nonces in access exclusive mode nowait;\n";
 const forward=begin+guard(original)+ddl+'\n'+replacement(upgraded)+'\ncommit;\n';
 // Rollback disables the package RPCs, preserves every catalog/assignment row,
 // and leaves the original bridge, grants and existing learner policy intact.
 const rollback=begin+guard(upgraded)+replacement(original)+'\ncommit;\n';
 return Object.freeze({forward,rollback,forwardSha256:hash(forward),rollbackSha256:hash(rollback),hostedInstallationAuthorized:false,
  rollbackPolicy:'Disable the hosted package flag first; restore the original private bridge. Retain catalog versions and assignments. Re-enabling requires separate review.'});
}
