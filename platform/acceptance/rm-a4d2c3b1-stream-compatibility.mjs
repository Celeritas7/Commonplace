// C3B1 review harness, NOT a production candidate generator.
// Source pins and exact one-site replacement are mandatory.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFile} from 'node:fs/promises';
const blob=s=>createHash('sha1').update('blob '+Buffer.byteLength(s)+'\0').update(s).digest('hex');
const md5=s=>createHash('md5').update(s).digest('hex');
export const pins=Object.freeze({
 '01_access_foundation.sql':'5513c65af05f1b4d236bdb8f2fc87ca0ccd28ca2',
 '03_roadmap_session_owner.sql':'a3263d6eb17a67a23b573f6dc1cf60c6d59498a8',
 '09_roadmap_record_ownership.sql':'ae41cc64e45382dd1e95bcdcb385ae66d06ed08d',
 '15_roadmap_task_creation.sql':'0410dae39d445b983bb13440570047fc54a4cd46',
 '17_roadmap_suggestion_delivery.sql':'9a6362112b9d000fe7b7aa940d6372a5c3999042',
 '18_roadmap_mirror_delivery.sql':'ec834d1ced81136630c3f268ccde63b9c870ce3b',
 '19_roadmap_completion_replies.sql':'aa67457e2234a95e636bca466d5ac7eba9ade116',
 '20_roadmap_study_reports.sql':'10aecbca5944d5049ed82dd6fa9295194698f969',
 '21b_roadmap_mirror_audio_compatibility.sql':'7db520fbf97629ae2981243d2924e752517d8ab2',
 '22_roadmap_consumer_acknowledgements.sql':'6078d5916603f34d5ca6c0903a339982e17447d9',
 '37_roadmap_exact_no_reply.sql':'50dff0aa13d92296cdde9be5ed528ec9286bdd6a',
 '38_roadmap_study_status.sql':'b83c282f1b6e6c7cd29fc4cc9b0ec9e5e184468f',
 '41_hub_stream_privileges.sql':'723a361ca410315f748e92a6a0e82c30ecdd58b4'
});
export const successors=Object.keys(pins).filter(n=>/^(22|37|38|41)_/.test(n));
export const checkedBlob=(source,pin,label)=>{assert.equal(blob(source),pin,label+' source drift');return source};
export async function pinnedCandidate(name){
 assert.ok(Object.hasOwn(pins,name),name);
 return checkedBlob(await readFile(new URL('../operations/general-apps/'+name,import.meta.url),'utf8'),pins[name],name);
}
export async function pinnedAudio(){
 return checkedBlob(await readFile(new URL('../tests/rm-a3b-audio-fixture.sql',import.meta.url),'utf8'),'7fa4477d9740ada271306e00ca8086f794da436d','R019 fixture');
}
function exactBody(s,start,end){
 const split=s.split(start);assert.equal(split.length,2);
 const n=split[1].indexOf(end);assert.ok(n>0);
 return split[1].slice(0,n);
}
export function exactStreamGuard(mirror,audio){
 checkedBlob(mirror,pins['21b_roadmap_mirror_audio_compatibility.sql'],'21B');
 checkedBlob(audio,'7fa4477d9740ada271306e00ca8086f794da436d','R019');
 const fenceHash=md5(exactBody(mirror,'as $fence$','$fence$;').replaceAll('\r',''));
 // Build the delimiter explicitly; a JS replacement string can collapse "$$".
 const dollarQuote='$'.repeat(2);
 const audioBody=exactBody(audio,'create or replace function akatsuki_audio_enqueue() returns trigger\nlanguage plpgsql security definer set search_path = public, pg_temp as '+dollarQuote,dollarQuote+';').replaceAll('\r','');
 const reviewedAudioBody=exactBody(mirror,'=$r019body$','$r019body$').replaceAll('\r','');
 assert.equal(audioBody,reviewedAudioBody,'R019 fixture and 21B reviewed routine must be byte-identical');
 const audioHash=md5(reviewedAudioBody);
 return "lock table public.roadmap_tasks in access exclusive mode;\n"+ // runner-local DDL only
 String.raw`do $rm_c3b_catalog$
declare e record;r regclass;f regprocedure:='ga_private.rm_a3b_legacy_fence()'::regprocedure;
 a regprocedure:='public.akatsuki_audio_enqueue()'::regprocedure;
 stamp regprocedure:='public.roadmap_set_updated_at()'::regprocedure;
begin
 if current_user<>'postgres' or current_setting('server_version_num')::int/10000<>17
 or current_setting('rm_a4d2c.fixture',true) is distinct from 'synthetic-only'
 then raise exception 'RM C3B1 disposable catalog required';end if;
 if not exists(select from pg_proc p where oid=f and prorettype='trigger'::regtype and prokind='f' and pronargs=0
  and prolang=(select oid from pg_language where lanname='plpgsql') and not prosecdef and provolatile='v'
  and not proisstrict and not proleakproof and pg_get_userbyid(proowner)='postgres'
  and proconfig=array['search_path=""'] and md5(replace(prosrc,chr(13),''))='${fenceHash}')
 or exists(select from pg_proc p cross join lateral aclexplode(coalesce(p.proacl,acldefault('f',p.proowner))) x
 where p.oid=f and (x.grantee<>p.proowner or x.grantor<>p.proowner))
 or has_function_privilege('anon',f,'EXECUTE') or has_function_privilege('authenticated',f,'EXECUTE')
 or has_function_privilege('service_role',f,'EXECUTE')
 then raise exception 'RM C3B1 exact 21B fence routine or ACL';end if;
 if not exists(select from pg_proc p where oid=a and prorettype='trigger'::regtype and prokind='f' and pronargs=0
  and prolang=(select oid from pg_language where lanname='plpgsql') and prosecdef and provolatile='v'
  and not proisstrict and not proleakproof and pg_get_userbyid(proowner)='postgres'
  and proconfig=array['search_path=public, pg_temp'] and md5(replace(prosrc,chr(13),''))='${audioHash}')
 then raise exception 'RM C3B1 exact R019 routine';end if;
 if not exists(select from pg_proc p where oid=stamp and not prosecdef and pg_get_userbyid(proowner)='postgres'
  and md5(replace(prosrc,chr(13),''))='9b1889f56258bf9d6554213c05019c76')
 then raise exception 'RM C3B1 exact task timestamp routine';end if;
 for e in select * from (values
 ('roadmap_tasks','rm_a3b_legacy_task_fence',31,f::oid),('roadmap_tasks','rm_a3b_task_truncate_fence',34,f::oid),
 ('roadmap_tasks','roadmap_tasks_set_updated_at',19,stamp::oid),
 ('akatsuki_requests','rm_a3b_legacy_event_fence',31,f::oid),('akatsuki_requests','rm_a3b_event_truncate_fence',34,f::oid),
 ('akatsuki_requests','akatsuki_audio_enqueue',5,a::oid),
 ('akatsuki_links','rm_a3b_legacy_link_fence',31,f::oid),('akatsuki_links','rm_a3b_link_truncate_fence',34,f::oid),
 ('akatsuki_cursors','rm_a3b_cursor_truncate_fence',34,f::oid)) t(tbl,name,typ,fn) loop
  r:=format('public.%I',e.tbl)::regclass;
  if not exists(select from pg_trigger t where t.tgrelid=r and t.tgname=e.name and not t.tgisinternal
   and t.tgenabled='O' and t.tgtype=e.typ and t.tgfoid=e.fn and t.tgnargs=0 and t.tgattr::text=''
   and t.tgconstraint=0 and t.tgparentid=0 and not t.tgdeferrable and not t.tginitdeferred
   and t.tgoldtable is null and t.tgnewtable is null
   and (case when e.name='akatsuki_audio_enqueue' then
    replace(pg_get_triggerdef(t.oid,false),'public.','')=
    'CREATE TRIGGER akatsuki_audio_enqueue AFTER INSERT ON akatsuki_requests FOR EACH ROW WHEN ((new.kind = ''audio.wanted''::text)) EXECUTE FUNCTION akatsuki_audio_enqueue()'
    else t.tgqual is null end))
  then raise exception 'RM C3B1 exact trigger missing or changed: %.%',e.tbl,e.name;end if;
 end loop;
 for e in select * from (values ('roadmap_tasks',3),('akatsuki_requests',3),('akatsuki_links',2),('akatsuki_cursors',1)) t(tbl,n) loop
  if (select count(*) from pg_trigger where tgrelid=format('public.%I',e.tbl)::regclass and not tgisinternal)<>e.n
  then raise exception 'RM C3B1 unexpected trigger: %',e.tbl;end if;
 end loop;
end $rm_c3b_catalog$;
`;
}
export function disposableSuccessor(name,original,mirror,audio){
 assert.ok(successors.includes(name),'Unreviewed successor');
 checkedBlob(original,pins[name],name);
 // Only the FIRST public stream trigger predicate changes. Later private
 // receipt trigger checks are identical to the original. A strict inline
 // catalog check runs inside the same transaction after original locks.
 const is41=name.startsWith('41_'),rel=is41?'r':'relation',alias=is41?'e':'expected';
 const anchor='or exists(select from pg_trigger where tgrelid='+rel+' and not tgisinternal)';
 const start=original.indexOf(anchor);assert.ok(start>=0);
 const replacement="or ("+alias+".tbl not in ('akatsuki_requests','akatsuki_links','akatsuki_cursors') and exists(select from pg_trigger where tgrelid="+rel+" and not tgisinternal))";
 const amended=original.slice(0,start)+replacement+original.slice(start+anchor.length);
 const entry=amended.indexOf(is41?'do $guard$':'do $$ declare expected record; relation regclass; begin');
 assert.ok(entry>0&&entry<start,'Missing public catalog block');
 return amended.slice(0,entry)+exactStreamGuard(mirror,audio)+amended.slice(entry);
}
