# Shared table privilege preparation — 29 November 2026

Status: **prepared candidate; hosted installation ON HOLD; G0/activation/enrollment
ON HOLD; restoration DEFERRED**. Follows merged Commonplace #157 (`785d8a5`)
and Roadmap #35 (`bb24696`). This is a Commonplace-only preparation PR; no
Roadmap runtime, downloaded pack or existing migration is changed.

## Finding and bounded change

The read-only General_apps catalog at 12:06 JST confirms unnecessary table
privileges on three shared relations. RLS does not govern TRUNCATE or REFERENCES.
The candidate removes exactly these privileges from PUBLIC, anon and authenticated:
**TRUNCATE, TRIGGER, REFERENCES, MAINTAIN**. It grants nothing and changes no rows.

| Table | Browser DML grants retained | Existing row/write control retained |
| --- | --- | --- |
| `akatsuki_state` | authenticated SELECT/INSERT/UPDATE/DELETE | Auth owner policy and state guard |
| `akatsuki_places` | authenticated SELECT/INSERT/UPDATE/DELETE | SELECT-only owner policy; writes through existing place RPCs |
| `calendar_app_sukkiri` | anon and authenticated SELECT/INSERT/UPDATE/DELETE | authenticated-only owner policy and Calendar/Sukkiri shred trigger |

Anon DML grants on Calendar do not grant access through its authenticated-only
policy. Place DML grants do not create an insert/update/delete policy. Keeping
these pre-existing grants avoids silently expanding this phase into the separate
legacy caller cutover. Legacy place RPCs still have effective PUBLIC EXECUTE and
still reject a missing Auth identity inside their body; this phase does not clear
their broader sender-authority review. postgres/service_role retain all eight
table privileges and their existing owner/bypass powers.

Evidence is in [catalog-2026-11-29.json](shared-table-privileges/catalog-2026-11-29.json)
and the repeatable read-only [ACL collector](shared-table-privileges/collect-acl.sql)
and [shape collector](shared-table-privileges/collect-shape.sql).
The snapshot records direct grants and grant options, no column ACLs, incoming
authenticator/postgres memberships and no parent role for anon/authenticated.
The preceding [catalog collector and source inventory](shared-writers/AUTHORITY-AND-CUTOVER.md)
record effective grants, policies, routines and caller boundaries. All published
evidence is schema/authority metadata; no hosted application rows were read.

Broad table defaults exist for both postgres and supabase_admin in public. They
are preserved, as are sequence/routine/default privileges and unrelated tables.
Those defaults affect new/recreated objects, so this candidate is not a blanket
project hardening result. Recreated objects and future grants require fresh review.

## Candidate contract

[`25_shared_table_privileges.sql`](../operations/general-apps/25_shared_table_privileges.sql)
is an atomic PostgreSQL 17 transaction. It requires postgres, locks all three
tables in deterministic order with a five-second lock timeout, then validates
the current catalog after any wait. It checks schema and constraints, owner/RLS,
exact policies, trigger definitions/bodies, explicit grants/options, column ACLs,
effective browser privileges and browser role flags/memberships. It accepts the
complete reviewed baseline or the complete contained ACL set, and rejects partial
or unexpected states before any REVOKE. RESTRICT prevents dependent grant cleanup.
Afterward the same checks verify the final state and unchanged default ACLs and
memberships. Reapplying the candidate is safe.

Both the original R001 state guard and candidate 23's qualified guard are pinned
explicitly; no function is replaced by candidate 25. It can precede candidate 23,
whose full real-Auth/concurrency acceptance now runs after this containment.
It is not an automatic migration or part of a hosted deployment command.

An exclusive administrator change window is still required, including role,
grant and default-ACL administration. Table locks serialize table operations;
they do not prevent every concurrent administrator change to global authority.
The candidate rejects detected drift and never rewrites shared parent roles.
Before any separately approved hosted installation, recollect the evidence,
reconcile all owning-app changes and complete the outstanding G0 decisions.
Do not automatically restore broad privileges if a caller fails: preserve its
error and review the exact operation. This phase supplies no activation approval.

## Verification and limits

- Focused Node/PGlite: **28/28 passed**. Both guard variants, exact repeatability,
  data/clock/catalog preservation, effective privileges, actual TRUNCATE/TRIGGER/
  REFERENCES denial with baseline positive controls, A/B DML/RPCs, Calendar
  trigger behavior, anonymous denial, defaults and 22 drift/rollback cases.
- The guarded disposable PostgreSQL/Auth suite adds six groups: real owner A/B
  sessions and headers, operation-level permission checks, unchanged data and
  other authority, committed policy/SET-only role drift while waiting, and
  candidate 23 compatibility. Its complete final-head result belongs in the PR.
- MAINTAIN denial is checked through PostgreSQL's effective privilege function;
  no claim is made that every maintenance command is separately exercised.
- Full Node, browser, Windows/Linux staging and real Supabase acceptance results
  are recorded on the PR head. No hosted execution or physical device acceptance
  has been performed in this phase.

Initial local focused run: 2/27 passed, 25 failed because the new evidence helper
attempted to convert a sequence relation to a composite row (PostgreSQL 42809).
The helper now selects `last_value` and `is_called` explicitly. The complete
focused rerun passed 27/27; no production SQL behavior was relaxed to fix it.

## Next chat / next bounded phase

After this PR is merged, verify its main checkpoint and start the copied Roadmap
place-settings and manual-tag caller cutover described in
[the ordered authority plan](shared-writers/AUTHORITY-AND-CUTOVER.md).
Replace those explicit copied UI calls with the already prepared versioned client;
exercise add/edit/retire, current-value conflicts, account changes, retained drafts
and lost-response retries against the disposable server. Keep automatic suggestion/
tag generation as its own later phase. Calendar/Sukkiri, Weekly Focus, privileged
recovery, global legacy closure and final G0 remain separate gates. Preserve the
isolation from other chats and the existing deferred restore checkpoint.

References: [PostgreSQL 17 privileges](https://www.postgresql.org/docs/17/ddl-priv.html),
[REVOKE and column grants](https://www.postgresql.org/docs/17/sql-revoke.html),
[default privileges](https://www.postgresql.org/docs/17/sql-alterdefaultprivileges.html),
[Supabase grants and RLS](https://supabase.com/docs/guides/api/securing-your-api).
