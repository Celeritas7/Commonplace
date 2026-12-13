# Review 3 — shared hub stream privilege boundary

**1 December 2026 JST. Bounded preparation only.**

Commonplace #229 is merged at `c174404a077f76f6456b0739ce37c2adba6fceb9`. Its final tested head
`c1f4578233a6a6021cd4b7f18f3400f2b74edec7` passed 808 native tests,
346 browser tests and 202 real disposable integration groups, including
cleanup. Candidate 40 and its original health-report evidence are unchanged.
Roadmap #44 remains merged.

## Source finding

R001 defines the standalone ascending shared `akatsuki_seq` clock.
R017 retains legacy invoker publication, acknowledgement, reply and
cursor/link operations. The existing source manifest
`tests/roadmap-hub-protocol-source.json` pins R001/R017 and the historical
synthetic catalog at Akatsuki commit `902a6670676db8ae1cad282cb81f1ad83373038c`.
Candidate 21 already pins the exact three stream table shapes, constraints,
owner policies and absence of unexpected triggers.

N9/candidate 36 closes the four coordinated state/place/visit tables,
not `akatsuki_requests`, `akatsuki_links`, `akatsuki_cursors` or the shared
sequence. Owner RLS does not govern TRUNCATE, and broad default sequence
UPDATE would permit setval across owners. These are source/privilege
review gaps; the present hosted effective grants or HTTP exposure have
not been observed in this phase. The native broad-ACL fixture is synthetic.

## Candidate 41

A separate review operation, not a seventh Commonplace migration.
Require exact retained table catalog pins, owner RLS, known direct role
ACLs, no unexpected column grants or role membership, and the original
standalone ascending bigint sequence parameters. Refuse unexpected
grants/definitions and missing existing caller privileges; never grant
missing access. Under an exclusive operator change window revoke only
browser whole-table TRUNCATE/REFERENCES/TRIGGER/MAINTAIN and sequence UPDATE
with RESTRICT. Preserve all existing row SELECT/INSERT/UPDATE/DELETE grants,
sequence USAGE/SELECT, privileged grants, policy bodies, routine definitions,
default ACLs, role memberships, original rows and private evidence.
No sequence value is set or reset during the operation. An already narrower
known-role ACL is retained. The sequence is shared by many callers: exclusive
operator coordination remains a prerequisite; the relation locks do not
freeze independent nextval users.

This does not close same-owner legacy row mutation, explicit sequence-value
insertion, sequence consumption through USAGE/nextval, privileged wrappers,
dynamic SQL or external jobs. Do not claim immutable global hub history,
independent app identity or full legacy cutover. Inventory and reconcile
remaining active caller dependencies before any broader closure.

## Acceptance

Keep the historical candidate-21 and C4-R tests and all pins. Native tests
reproduce rollback-only whole-table operations and a forward-only sequence
change on a synthetic broad-ACL fixture, then prove direct reset and whole-table
denial, unchanged pending/rejected work, checked receipt replay, owned new
checked and legacy operations, exact repeat and guard drift. No production
sequence is changed. The real disposable suite adds a signed legacy
publication/acknowledgement positive control, before/after full fingerprints
including prior private receipts, effective denial and preserved row/clock
authority. It does not broaden existing fixture grants to manufacture a
historical witness. Install the reviewed stream candidate in disposable CI
after the original candidate-38 witnesses and before existing paired C4-R-B
and Review-3 caller tests, so the actual pinned R017 publisher and exact
prepared client retries must still pass under the narrower ACL.

Final-head CI and stack cleanup are mandatory. Actual hosted catalogs,
legacy and offline/deployed caller adoption, remaining dynamic/privileged
paths, authentication/capacity and physical-device qualification remain
holds. No hosted SQL, scheduler change, backup, restoration, enrollment,
activation or protected-reference changes. Review 3 remains open; N10
follows closure. G0 remains NO-GO.
