// Review-only successor to the exact submission dispatcher.
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {prepareSubmissionUpgrade} from './ea-5r7-submission-upgrade.mjs';
const sha=s=>createHash('sha256').update(s).digest('hex');
const one=(s,a,b)=>{if(s.split(a).length!==2)throw Error('Image dispatcher anchor mismatch: '+a);return s.replace(a,()=>b);};
export async function prepareImageUpgrade({mode}={}){
 if(mode!=='review-only')throw Error('Review-only image upgrade required');
 const [prior,ddl]=await Promise.all([prepareSubmissionUpgrade({mode}),readFile(new URL('./ea-5r7-lesson-images.sql',import.meta.url),'utf8')]);
 const anchor='create or replace function cp_excel_rpc_private.invoke(';
 if(prior.forward.split(anchor).length!==2)throw Error('Prior submission dispatcher mismatch');
 const tail=prior.forward.slice(prior.forward.indexOf(anchor)),end=tail.indexOf('$$;');
 if(end<0)throw Error('Missing dispatcher delimiter');
 const old=tail.slice(0,end+3);
 const marker="(capability='delivery' and request~'";
 if(old.split(marker).length!==2)throw Error('Submission prefix mismatch');
 const imagePrefix=String.raw`^\{"op":"admin_action","args":\["[a-f0-9]{64}","[a-f0-9]{64}","adminLessonImage",\[\{"op":"put",`;
 let next=one(old,marker,"(capability='admin' and request~'"+imagePrefix+"') or "+marker);
 const large="(capability='delivery' and op='http_learner_submission' and a->2->>'op'='submit')";
 next=one(next,large,"(capability='admin' and op='admin_action' and a->>2='adminLessonImage' and a->3->0->>'op'='put') or "+large);
 const delivery=" when capability='delivery' and op='close_session'";
 next=one(next,delivery," when capability='delivery' and op='http_learner_lesson_image' and jsonb_array_length(a)=3 and jsonb_typeof(a->0)='string' and jsonb_typeof(a->1)='string' and jsonb_typeof(a->2)='object' then\n  result:=coalesce(cp_excel_private.http_learner_lesson_image(a->>0,a->>1,a->2),'null'::jsonb);\n"+delivery);
 const admin="   when action='prepare'";
 next=one(next,admin,"   when action='adminLessonImage' and jsonb_array_length(action_args)=1 and jsonb_typeof(action_args->0)='object' then result:=jsonb_build_object('allowed',true,'value',cp_excel_private.admin_lesson_image(action_args->0));\n"+admin);
 const guard=def=>"do $image_guard$\nbegin\n if not exists(select 1 from pg_catalog.pg_proc p where p.oid=pg_catalog.to_regprocedure('cp_excel_rpc_private.invoke(text,bigint,text,text,text)') and p.proowner='cp_excel_owner'::pg_catalog.regrole and p.prosecdef and p.proconfig=array['search_path=pg_catalog, pg_temp']::text[] and p.prosrc=$image_body$"+def.split('$$')[1]+"$image_body$) then raise exception 'Image dispatcher source or authority mismatch'; end if;\nend\n$image_guard$;\n";
 const begin="-- EA-5R7 Step 3 images REVIEW ONLY.\nbegin;\nset local role cp_excel_owner;\nset local lock_timeout='5s';\nlock table cp_excel_rpc_private.capability_keys,cp_excel_rpc_private.nonces,cp_excel_private.content_versions in access exclusive mode nowait;\n";
 const forward=begin+guard(old)+ddl+'\n'+next+'\ncommit;\n';
 const rollback=begin+"lock table cp_excel_private.lesson_images in access exclusive mode nowait;\n"+guard(next)+old+'\ncommit;\n';
 return Object.freeze({forward,rollback,forwardSha256:sha(forward),rollbackSha256:sha(rollback),hostedInstallationAuthorized:false,
  rollbackPolicy:'Disable images first; restore exact submission dispatcher. Retain every image, version and content revision. Retained-catalog reactivation requires review.'});
}
