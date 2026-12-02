# C3B3 disposable reminder source chain

These files are exact repository source bytes from
`Celeritas7/Akatsuki@fc1e57bbf6d29b8f09909710b27ecbe15ddf677b`.
They are source evidence for a fresh disposable PostgreSQL 17 rehearsal, not a
hosted catalog export or a production installer.

`sources.json` records the 14 reminder files and their Git blob identifiers.
`../rm-a4d2c3b3-reminders.mjs` independently pins that exact ordered inventory and
verifies every blob before producing SQL. The additional exact
`akatsuki_location_R018_A.sql` file has blob
`f69aef72227cdc99ecbf4122582f50f52a30177d`; only its original areas/anchors
DDL, owner policies/grants, and distance function are used. Its Cost migration,
external location providers, and budget operations are not executed.

The reminder fixture installs the original R054, R058, R062–R072, and R074
sequence. Original reminder tables, constraints, defaults, RLS policies, ACLs,
function bodies, and trigger bindings are retained. The explicit exclusions are
R054's automatic cron/network scheduler and three Vault credential routines,
plus the R070 automatic cron schedule. The original SQL reminder sweep and
service-only push claim/note routines remain defined, but no cron, push provider,
Vault secret, or hosted service is invoked.

## Incoming foreign keys

The actual reminder chain adds exactly the four incoming task-root constraints
already reviewed by C3B2:

| Referencing table | Columns | Referenced table/columns | Delete action |
| --- | --- | --- | --- |
| `akatsuki_broadcasts` | `user_id, task_id` | `akatsuki_tasks(user_id, id)` | NO ACTION |
| `akatsuki_broadcast_rules` | `user_id, task_id` | `akatsuki_tasks(user_id, id)` | NO ACTION |
| `akatsuki_task_events` | `user_id, task_id` | `akatsuki_tasks(user_id, id)` | NO ACTION |
| `akatsuki_task_conditions` | `user_id, task_id` | `akatsuki_tasks(user_id, id)` | NO ACTION |

The separate original broadcast `rule_id` reference to `akatsuki_broadcast_rules(id)`
uses ON DELETE SET NULL. The original rule place/area references use owner-qualified
composite keys. No C3B2 foreign-key allowlist entry is added or weakened. The full
four-target C3B2 multiset remains 16 entries.

## Disposable compatibility adaptation

The source chain exposes two concrete incompatibilities with the older minimal
reminder fixture:

1. C2's `aa_rm_hold_c2_row` fires before R068's `assign_shared_task`, while the
   original creation RPCs initially insert a null task root. C3B3 verifies exact
   source body hashes, function metadata, ACLs, and the complete broadcast/rule
   trigger catalog, then renames only these two guard triggers to
   `zz_rm_hold_c3b3_row` in one locked transaction. They remain BEFORE ROW,
   after source assignment/conversion and before every history, cleanup, or
   recurrence AFTER trigger. No trigger is disabled or dropped. The C2 catalog
   wrapper checks the exact new guard binding.
2. R074 app-task scheduling and R067 rule conversion originally create an
   `rm/legacy-broadcast:<uuid>` provisional root, then move the occurrence and
   its history to the final native root. That provisional source is correctly
   rejected by the conservative native identity guard. C3B3 derives three private
   function clones from exact R058/R064/R070 source, passes the already verified
   final owner root explicitly into the first INSERT, and adapts only the
   originating public R074/R067 call sites. The native `task:<uuid>` source check
   remains unchanged; no legacy source label or session-variable bypass is
   allowed. Public OID, owner, language, signature, defaults, ACL, and configuration
   are compared before and after replacement. All private helpers and clones
   have execution revoked from PUBLIC, anon, authenticated, and service_role.

The no-DML replay installer runs after these adaptations. It independently pins
the adapted R067 body while retaining exact original R064/R070 entry bodies.

## Harness integration

Use these exports from `../rm-a4d2c3b3-reminders.mjs` in order:

1. `reminderPlacePrerequisites()` and `reminderFixture()` after the complete,
   unmodified candidate-36 foundation and before C1/C2/C3B2.
2. `seedC3b3ReminderHistory({actors,sql,data,nativeIds})` while the unresolved
   native fixture row is still ordinary. It creates real source-RPC rule,
   conversion, and retry history for that row. The held native row remains free
   of reminder dependencies.
3. Install C1/C2/C3B2 and the synthetic hold, then call
   `installC3b3ReminderGuards({sql})` before the replay installer.
4. Run `c3b3ReminderAcceptance({actors,sql,check,data,evidence,nativeIds,reminderHistory})`.

`nativeIds` contains `ordinary`, `held`, and `unresolved` owned by actor A and
`foreign` owned by actor B. `reminderHistory` is the seed helper's return value.
The acceptance groups exercise real native creation, conditions, retries,
protected history, old/new root relinking, actions, recurrence, rescheduling,
native rule conversion, cross-owner behavior, and an independent WF source whose
source text resembles the held native ID. Original source semantics are retained
where foreign done/cancel calls intentionally return without modifying rows.

PGlite PostgreSQL 17 SQL execution supplements signed local Supabase acceptance;
it does not establish Auth, PostgREST schema-cache, or JWT behavior. Production
remains NO-GO and projection qualification remains false.
