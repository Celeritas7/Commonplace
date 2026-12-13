-- Historical witness: exact recovery/pause sections from
-- Commonplace 9093285ece16c47a3afc78e48cc481e5057b6c65, platform/operations/general-apps/90_containment.sql.
-- Disposable test only; never an operator procedure.
-- Candidate 34 is optional. Close operator recovery approvals BEFORE
-- the shared maintenance pause; a pause must never activate recovery.
begin;
do $$ begin
 if to_regclass('ga_private.state_recovery_access') is not null then
  update ga_private.state_recovery_access set enabled=false where enabled;
  insert into pg_temp.ga_containment_result values('state recovery approvals','stopped');
 end if;
exception when others then
 insert into pg_temp.ga_containment_result values('state recovery approvals','check required: '||sqlstate);
end $$;
commit;

begin;
do $$ begin
 update ga_private.roadmap_control set paused=true where id;
 if not found then raise exception 'missing Roadmap control'; end if;
 insert into pg_temp.ga_containment_result values('roadmap pause','stopped');
exception when others then
 insert into pg_temp.ga_containment_result values('roadmap pause','check required: '||sqlstate);
end $$;
commit;

