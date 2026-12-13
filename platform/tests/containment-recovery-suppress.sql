-- Disposable test fixture only. Never install in a hosted database.
create function fixture_containment_hold() returns trigger
language plpgsql as $fixture$
begin
 return null;
end;
$fixture$;
create trigger fixture_containment_hold before update
on ga_private.state_recovery_access for each row
execute function fixture_containment_hold();
