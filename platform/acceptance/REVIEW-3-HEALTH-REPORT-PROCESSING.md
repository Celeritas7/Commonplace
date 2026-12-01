# Review 3 — locked R025 health report processing

**1 December 2026 JST. Bounded preparation only.**

Commonplace #228 is merged at `be5b4651341152bc7fdfd109825be7c31c1f0a91`.
Final tested head `eaf6aa75a01d22744807def97adf308438c2f09e` passed
805 native tests, 346 browser tests, 201 real disposable integration groups
and cleanup. Candidate 39's read-only browser registry boundary is retained.
Roadmap #44 remains merged.

## Source finding

The [R025 source](https://github.com/Celeritas7/Akatsuki/blob/fc1e57bbf6d29b8f09909710b27ecbe15ddf677b/sql/akatsuki_health_R025.sql)
at blob `324584718621c6d72be5bcfba133ea8d408de798` defines a privileged
global health job. Its original report loop reads pending rows without
locking, creates findings from the selected payload, and updates status
by sequence only. A competing writer can change the event before the
acknowledgement; a malformed checks array/boolean can interrupt the entire
job. It also reuses unqualified scratch tables. Direct routine grants
are not sufficient evidence against a privileged wrapper.

## Candidate 40

Separate review operation after 39, not a seventh Commonplace migration.
Require the original pinned R025 health-check/helper definitions and closed
registry mutation grants, exact reviewed hub request catalog and R009/R025
(or R026) violation shape. Preserve routine OIDs, defaults and ACLs.
No new privileged/public grants. Qualify permanent/scratch relation names,
refuse pre-existing scratch objects, use a bounded lock wait and serialize
cooperating job calls. Verify the retained operator/service execution role
before the health check or flag helper can run.

The existing job invokes a private invoker-only drain under its transaction.
Lock each actual pending hub report before reading its current payload.
Respect future retry times. Require checks array entries with string id
and JSON boolean ok; hold malformed or inconsistent reply-shaped events
unchanged, report a count-only warning. An empty valid array is allowed.
Create findings, confirm the actual retained finding, and atomically write
only the exact event's delivered timestamp/status and clear due backoff.
No reply, reply sequence, cursor or new receipt is fabricated. A suppressed
or altered write aborts rather than acknowledging missing findings; sequence
gaps after attempted DML are not reset. Repeat ignores terminal events.
The existing route promotion now requires a delivered hub-addressed report.

This is **not** an immutable private receipt protocol for historical health
reports. The remaining legacy direct hub authority can still alter a report
after the transaction, and previously delivered events are not independently
attested. Preserve their history; no automatic conversion or new global
legacy-hub cutover. Dynamic target catalog, other wrappers, actual cron role,
performance, R026 auto-close, external services and hosted/device evidence
remain separate holds.

## Verification

Keep the original source/native health-job witness from #228. Add native
mixed-report, wrapper, suppressed-write and full revised-job tests,
including scratch preservation and route destination. Real disposable
integration exercises the same private drain with actual committed lock
waits: a terminal change must not be overwritten, the committed replacement
payload (not its stale predecessor) drives the finding, foreign/synthetic
owner results are scoped, deferred/malformed rows remain exact, and
unrelated records/receipts remain intact. The real combined fixture does
not run the global health job or any backup/restore job.

All final-head CI and stack cleanup are required. No hosted SQL, schedule
edit, enrollment, activation, restoration or protected-reference changes.
Review 3 remains open; N10 follows closure. G0 remains NO-GO.
