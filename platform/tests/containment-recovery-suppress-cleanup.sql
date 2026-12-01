-- Remove only the disposable test fixture.
drop trigger fixture_containment_hold on ga_private.state_recovery_access;
drop function fixture_containment_hold();
