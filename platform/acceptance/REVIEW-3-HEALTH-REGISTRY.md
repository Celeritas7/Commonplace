# Review 3 — R025 health registry integrity

**1 December 2026 JST. Bounded preparation only.**

Commonplace #227 is confirmed merged at `ba262b9fc26c185b94aa69ea0a218faf3bee5340`.
Its corrected head `3ed891d8b0b0e6c1bd95d0f9b3e3891f051300e0` passed 802 native
tests, 346 browser tests and 200 real disposable integration groups, including cleanup.
This review starts at `865da4b6a996395842ef9777468d7d36a576655a`, preserving subsequent unrelated Excel work.
Roadmap #44 remains merged.

## Source finding

Akatsuki main `fc1e57bbf6d29b8f09909710b27ecbe15ddf677b`, [R025 health source](https://github.com/Celeritas7/Akatsuki/blob/fc1e57bbf6d29b8f09909710b27ecbe15ddf677b/sql/akatsuki_health_R025.sql)
blob `324584718621c6d72be5bcfba133ea8d408de798`, declares
`akatsuki_health_targets` and `akatsuki_health_counts` with owner SELECT
policies. R025 explicitly revokes ordinary INSERT/UPDATE/DELETE only for
targets and grants SELECT to authenticated. This does not establish that
default/inherited TRUNCATE, REFERENCES, TRIGGER or MAINTAIN are absent.
RLS does not govern TRUNCATE. The broad-ACL source-shaped fixture tests
that boundary; it is not evidence of the actual hosted ACL or HTTP exposure.

Lost targets remove monitored application scopes; lost counts erase the
AK401 shrink comparison baseline. The original health check is the
legitimate counts writer; its helper records findings. The scheduled backup
reads targets and R026 auto-close reads monitoring metadata. Neither needs
new browser mutation authority.

## Correction

Candidate 39 is a separate review file, outside the six Commonplace migrations.
Require the exact source-shaped two tables, owner SELECT policies,
column defaults/constraints, reviewed direct roles, and no unexpected
column grants, triggers, direct writers or writable dependent views.
Pin the existing R025 health-check and flag bodies, settings, owner and
execution boundary. An already narrower reviewed ACL is permitted.
Remove only browser mutation privileges with RESTRICT, then verify effective
denial, retained SELECT, privileged custody and unchanged global ACL/membership
metadata. No rows, health routines, schedules, backups, restores or application
authorization are changed. No missing authority is granted.

## Acceptance and limits

Native tests use exact R025 excerpts and synthetic owners. Exercise rollback-only
TRUNCATE, catalog drift, A/B reads, denied writes and retained privileged
writes. Execute the original health check in an isolated synthetic database,
verify owner-specific counts and preserve state, requests, links and archive
data. No backup or restore routine executes. Real disposable integration
checks the source-shaped table/role behavior with real signed owners, denied
writes, rollback-only privilege witness, earlier evidence preservation and
retained service-role writes. The combined fixture does not execute the global
health check.

Final exact-head CI and cleanup must pass. Current hosted grants, schedule
identity, actual job owner/execution role and other dependencies need separate
approved reconciliation. Dynamic health targets, report acknowledgement,
privileged wrappers, R026 auto-close, external provider/push jobs and
uncoordinated caller adoption are not certified by this table change.
No hosted queries or changes; no new backup/restoration activity.
Review 3 remains open; N10 follows its closure. G0 remains NO-GO.
