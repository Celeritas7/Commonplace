# EA-5R2A — Supplemental read-only inspection preparation

**Repository and disposable-test work only. Production NO-GO.**
EA-5R1 #248 merged at `9fc27fe3fa4d0fcf7136c951b79818f51729d76a`; its exact head
`9d0653393145476042d4c9d48f4768f9df7f5f1b` passed all 14 recorded checks.
The existing General_apps project remains the target; no new subscription
or project is requested. No hosted access or changes in this phase.

## Concrete deliverable

[Supplemental inventory](ea-5r2a-metadata.sql) complements, rather than
changes, [the original catalog](shared-project-catalog.sql). It covers
non-system schemas, effective privileges for anon/authenticated/authenticator,
transitive role memberships (inherit/set/admin options), exact explicit column
ACLs, sequences, default grants, functions including extension-owned routines,
policy fingerprints and publication membership/filters. It does not return
function bodies, policy literals, application data, identity rows, secrets or
file bytes. All output stays private. Fingerprints are drift indicators, not
security proofs. Non-system schemas are catalog coverage, not the Data API
exposure configuration. System-schema exposure and inherited/custom token
roles outside these roots require explicit review if configured. The SQL
requires an operator postgres read-only repeatable-read or serializable
transaction; normal contexts get HOLD_INVALID_CONTEXT, never authorization.
Every accepted report is HOLD_REVIEW_ONLY.

The disposable PGlite test exercises a synthetic extra schema, inherited
role permissions, column-only grants, sequence access, default ACL, a
definer routine, policy fingerprint, view and publication. It checks
read-only context refusal, repeatability and private value exclusion.
Exact-head CI determines test acceptance. No live authorization is claimed.

## EA-5R2B — Actual metadata inspection (separate approval)

After merge, request explicit authorization for the existing General_apps
target only. Read-only repeatable-read transactions, bounded statement and
lock timeout, rollback. Run the merged existing catalog and supplement;
do not execute the report as a migration. Verify target through trusted
operator/project metadata before the connection; verify expected results
and no partial output. Preserve raw evidence privately. Do not fetch identity
rows, personal records, secrets, keys, raw function bodies or private files;
no production RPC/Edge calls or paid provider invocation. Any original
catalog policy expressions remain private and must be reviewed for sensitive
literals before sharing. Obtain actual exposed schemas, token-role and Auth
settings, deployed Edge authorization and Realtime configuration through
separately authorized metadata/source review, not assumptions about SQL.

Compare the observed surface against the existing G0 and signup rollout
evidence. Record which paths are definitely learner-reachable, which require
owning-app changes, and which are demonstrably unrelated. The catalog is
an inventory, not a PASS/FAIL audit. Unknown surfaces, missing expected roles,
or any unverified configuration are HOLD; no automatic grant changes.
Do not apply the isolated EA-2 candidate or modify its fixed issuer guard.
Do not install candidate 04 without its G0/recovery prerequisites.

After inspection, decide whether ordinary shared JWT admission is safely
bounded or a distinct no-shared-JWT learner boundary is preferable on the
same database. The latter is a contingency, not an approved implementation.
Keep existing Admin Studio semantics, explicit Excel-only grants, live
revocation and private content delivery. No actual account enrollment
until separate hosted and device acceptance. Existing recovery, Roadmap,
personal access and offline work remain unchanged. Hosting eligibility
and zero-cost gateway remain unverified.

See Supabase [API authorization](https://supabase.com/docs/guides/api/securing-your-api)
and [Postgres changes](https://supabase.com/docs/guides/realtime/postgres-changes)
for the distinction between grants/RLS and runtime API/publication settings.
