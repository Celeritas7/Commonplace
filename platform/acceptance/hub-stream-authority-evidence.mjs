// Disposable acceptance evidence. Compare every original row fingerprint,
// private receipt, sequence value and authority outside the intended revokes.
const names=['akatsuki_requests','akatsuki_links','akatsuki_cursors','akatsuki_seq'];
export const streamTables=names.slice(0,3);
const quoted=names.map(n=>"'public."+n+"'::regclass").join(',');
const roleFilter="x.grantee not in ('anon'::regrole,'authenticated'::regrole) or (c.relkind='S' and x.privilege_type<>'UPDATE') or (c.relkind<>'S' and x.privilege_type in ('SELECT','INSERT','UPDATE','DELETE'))";
export const streamAuthority=(retainedOnly=false)=>"select jsonb_build_object('acl',(select coalesce(jsonb_agg(jsonb_build_array(c.oid,x.grantee,x.grantor,x.privilege_type,x.is_grantable) order by c.oid,x.grantee,x.privilege_type),'[]') from pg_class c cross join lateral aclexplode(coalesce(c.relacl,acldefault(case when c.relkind='S' then 's'::\"char\" else 'r'::\"char\" end,c.relowner))) x where c.oid in ("+quoted+")"+(retainedOnly?" and ("+roleFilter+")":"")+"),'sequence',(select to_jsonb(s) from pg_sequence s where s.seqrelid='public.akatsuki_seq'::regclass),'defaults',(select coalesce(jsonb_agg(to_jsonb(d) order by d.oid),'[]') from pg_default_acl d),'memberships',(select coalesce(jsonb_agg(to_jsonb(m) order by m.oid),'[]') from pg_auth_members m),'routines',(select coalesce(jsonb_agg(jsonb_build_array(p.oid,md5(to_jsonb(p)::text)) order by p.oid),'[]') from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname in ('public','ga_private')))";

const rowTables=[
 ['public.akatsuki_requests','seq'],['public.akatsuki_links','id'],['public.akatsuki_cursors','user_id,app'],
 ['public.akatsuki_state','user_id,doc,path,item_key'],['public.roadmap_tasks','id'],
 ['ga_private.roadmap_hub_received','auth_user_id,seq'],['ga_private.roadmap_hub_acknowledged','auth_user_id,seq']
];
export function streamEvidence(extraTables=[]){
 return "select jsonb_build_object("+[...rowTables,...extraTables].map(([t,order])=>"'"+t+"',(select jsonb_build_array(count(*),md5(coalesce(jsonb_agg(to_jsonb(r) order by "+order+"),'[]')::text)) from "+t+" r)").join(',')+",'clock',(select jsonb_build_object('last_value',last_value,'is_called',is_called) from public.akatsuki_seq))";
}
