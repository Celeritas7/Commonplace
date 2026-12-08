// Review-only additive successor to the exact private image dispatcher.
// Generates reviewed forward/inverse packets; never opens a database.
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {prepareImageUpgrade} from './ea-5r7-image-upgrade.mjs';
import {buildFixtureSectionCurriculum} from './ea-5r2-section-curriculum.mjs';
import {buildOriginalCatalog,originalCatalogSql} from './ea-5r7-original-contract.mjs';

const sha=value=>createHash('sha256').update(value).digest('hex');
const one=(value,from,to)=>{if(value.split(from).length!==2)throw Error('Original learning dispatcher anchor mismatch');return value.replace(from,()=>to);};
const sourceCommit='b6dd40047a207e09a0e048640acdd2fc54807511';
export async function prepareOriginalUpgrade({mode,scoped}={}){
 if(mode!=='review-only')throw Error('Review-only original learning upgrade required');
 const [prior,ddl,performance]=await Promise.all([
  prepareImageUpgrade({mode}),readFile(new URL('./ea-5r7-original-learning.sql',import.meta.url),'utf8'),
  readFile(new URL('./ea-5r6e-performance.sql',import.meta.url),'utf8')
 ]);
 const curriculum=scoped??await buildFixtureSectionCurriculum({mode:'disposable-only',sourceCommit,originalLearning:true});
 const catalog=buildOriginalCatalog(curriculum),seed=originalCatalogSql(catalog);
 const anchor='create or replace function cp_excel_rpc_private.invoke(';
 if(prior.forward.split(anchor).length!==2)throw Error('Prior image dispatcher mismatch');
 const tail=prior.forward.slice(prior.forward.indexOf(anchor)),end=tail.indexOf('$$;');
 if(end<0)throw Error('Missing image dispatcher delimiter');
 const old=tail.slice(0,end+3);
 const marker="(capability='delivery' and request~'";
 const prefix=String.raw`^\{"op":"http_learner_original_learning","args":\["[a-f0-9]{64}","[a-f0-9]{64}",\{`;
 let next=one(old,marker,"(capability='delivery' and octet_length(request)<=307200 and request~'"+prefix+"') or "+marker);
 const large="(capability='delivery' and op='http_learner_submission' and a->2->>'op'='submit')";
 next=one(next,large,"(capability='delivery' and op='http_learner_original_learning' and a->2->>'op'='save' and octet_length(request)<=307200) or "+large);
 const delivery=" when capability='delivery' and op='close_session'";
 next=one(next,delivery,
  " when capability='delivery' and op='http_learner_original_learning' and jsonb_array_length(a)=3 and jsonb_typeof(a->0)='string' and jsonb_typeof(a->1)='string' and jsonb_typeof(a->2)='object' then\n"+
  "  result:=coalesce(cp_excel_private.http_learner_original_learning(a->>0,a->>1,a->2),'null'::jsonb);\n"+delivery);
 const admin="   when action='prepare'";
 next=one(next,admin,
  "   when action='adminOriginalLearning' and jsonb_array_length(action_args)=2 and jsonb_typeof(action_args->0)='string' and (action_args->>0)~'^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$' and jsonb_typeof(action_args->1)='object' then result:=jsonb_build_object('allowed',true,'value',cp_excel_private.admin_original_learning((action_args->>0)::uuid,action_args->1));\n"+admin);
 const guard=definition=>"do $original_guard$\nbegin\n if not exists(select 1 from pg_catalog.pg_proc p where p.oid=pg_catalog.to_regprocedure('cp_excel_rpc_private.invoke(text,bigint,text,text,text)') and p.proowner='cp_excel_owner'::pg_catalog.regrole and p.prosecdef and p.proconfig=array['search_path=pg_catalog, pg_temp']::text[] and p.prosrc=$original_body$"+definition.split('$$')[1]+"$original_body$) then raise exception 'Original learning dispatcher source or authority mismatch'; end if;\nend\n$original_guard$;\n";
 const identityAnchor='create function cp_excel_private.performance_identity(b text,d text)';
 if(performance.split(identityAnchor).length!==2)throw Error('Original identity source anchor mismatch');
 const identityBody=performance.slice(performance.indexOf(identityAnchor)).split('$$')[1];
 const identityGuard="do $original_identity_guard$\nbegin\n if not exists(select 1 from pg_catalog.pg_proc p where p.oid=pg_catalog.to_regprocedure('cp_excel_private.performance_identity(text,text)') and p.proowner='cp_excel_owner'::pg_catalog.regrole and not p.prosecdef and p.proconfig=array['search_path=pg_catalog']::text[] and p.prosrc=$identity_body$"+identityBody+"$identity_body$) then raise exception 'Original learning identity source or authority mismatch'; end if;\nend\n$original_identity_guard$;\n";
 const begin="-- EA-5R7 Step 3 original learning REVIEW ONLY.\nbegin;\nset local role cp_excel_owner;\nset local lock_timeout='5s';\nlock table cp_excel_rpc_private.capability_keys,cp_excel_rpc_private.nonces,cp_excel_private.members,cp_excel_private.sessions,cp_excel_private.section_grants,cp_excel_private.package_assignments,cp_excel_private.package_versions in access exclusive mode nowait;\n";
 const forward=begin+guard(old)+identityGuard+ddl+'\n'+seed+'\n'+next+'\ncommit;\n';
 const rollback=begin+"lock table cp_excel_private.original_catalog,cp_excel_private.original_learning_records in access exclusive mode nowait;\n"+guard(next)+old+'\ncommit;\n';
 return Object.freeze({forward,rollback,forwardSha256:sha(forward),rollbackSha256:sha(rollback),
  catalogSha256:sha(seed),catalogRows:catalog.length,hostedInstallationAuthorized:false,
  rollbackPolicy:'Disable original learning first; restore the exact image dispatcher. Retain all original checkpoints, quiz attempts, catalog pins and pending device work. Retained-catalog reactivation requires review.'});
}
