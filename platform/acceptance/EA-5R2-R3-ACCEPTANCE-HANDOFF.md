# EA-5R2 / EA-5R3 combined acceptance handoff

Continue the fixed release sequence; no new numbered gate. Base main
2b8928af802966d769eae03182211ede1967d84c (#290).

## Existing qualification

Reuse the exact merged signed-token, isolated capability, section-mask,
private-package, Node adapter, admin and native preservation tests. The
post-merge operator inspection and offline reconciliation were reported
successful; private evidence remains with the operator. No private capture,
identifier, permission descriptor, digest, credential or live record is
committed here. The review-only permission draft and exact inverse model
do not prove grantability or actual hosted recovery.

## Combined lifecycle acceptance increment

The existing sealed gateway integration test now additionally exercises
suspension across restart, refusal of sign-in while suspended, restoration
with a different section permission, denial of a stale session and formerly
allowed section, private no-store response headers, logout across restart,
fresh sign-in, and terminal revocation across restart. It retains the
existing incumbent-record witnesses and previous assertions. All identities,
data, provider calls and database operations in the test remain synthetic
or disposable. The unchanged mandatory connection workflow runs the test
alongside the native fixture. A passing CI result qualifies only these
disposable assertions.

## Independent holds

- EA-5R2 is not closed: exact managed-owner/grantor authority and incumbent
  grantability remain unproved; do not execute the preservation descriptors.
- The previous source and extension review is not a complete proof of
  indirect authority or existing anonymous API safety. The separate
  learner cookie boundary is not proof of safety of the shared API.
- Operator-to-pooler TLS is not proof of pooler-to-database TLS. The
  previous operator evidence did not observe backend SSL. Do not change
  SSL enforcement without compatibility and recovery review and approval.
- The repository remains public. Protected gateway assets do not make
  already public source files confidential.
- Hosted recovery, actual gateway configuration, Google settings, runtime
  role login, dedicated origin, provider eligibility and zero-cost
  operational headroom remain holds.

EA-5R3 disposable acceptance can proceed in parallel without marking R2
complete. EA-5R4 installation remains NO-GO. No live access, database
writes, deployment, account or permission changes, expenditure, or
automatic merge. Exact-head CI and manual merge remain required.
