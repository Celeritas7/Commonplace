# EA-5R1 — Shared backend release-path review

**2 December 2026 JST. Repository assessment only. Production NO-GO.**
The owner has selected the existing General_apps project and a zero-additional-
expenditure target. Do not provision a third Supabase project, repurpose
Technical, or pay for hosting. This changes the proposed EA-5 target, not
the earlier isolation evidence or the authority to execute hosted work.
No new learner JWT, hosted query, database write, provider change, resource,
account or permission is authorized by this review.

## Verified source checkpoint

Main `8f428cf00a3b532b9cb2d333a2c24c9ffe78ff12` incorporates F6E #245;
EA-4 #247 remains merged. F6E's final head
`4c5329dcb79539aea4e91c3cc22ef3a20cc668b8` has five successful PR workflow
runs; verify individual jobs and current exact-head CI separately. The
current protected source pin and Excel offline manifest both reference
`f7d205ba90c6026176e22ded905f1a293c3565b7465892f8be6caafaab7a4b34`.
All 67 retained descriptors (length and SHA-256), eight exclusions and
15 HTML entries reconcile against the 75-entry manifest. Recheck at
package time; do not freeze F6E or require future curriculum work.

The preceding EA-5A inventory found two active Free projects, General_apps
and Technical, and no third free slot under the existing account. See
[Supabase billing](https://supabase.com/docs/guides/platform/billing-on-supabase).
Do not pause/transfer either project or create a new organization to evade
the quota. Current gateway hosting eligibility/cost remains unverified.

## Source findings and reuse boundaries

| Evidence | Shared release consequence |
| --- | --- |
| [EA-1](EA-1-RESTRICTED-EXCEL-RELEASE.md) and [General_apps review](GENERAL-APPS-REVIEW.md) | A shared authenticated JWT reaches unrelated APIs regardless of a Commonplace leaf or separate origin. Historical catalog findings are not new live evidence. |
| [G0 readiness](G0-READINESS.md) and [signup rollout](SIGNUP-ROLLOUT.md) | Recovery, current API/provider evidence, role mappings, owning-app access policies/RPC/Edge/caller acceptance remain holds. A preparation merge does not install a repair. |
| [Candidate 04](../operations/general-apps/04_commonplace_signup.sql) and [compatibility](SIGNUP-COMPATIBILITY.md) | Existing shared Auth gate/registry and four triggers have a prepared paused CP-only admission path, dependent on the six migrations and verified existing owner. Reconcile current live definitions before any approved installation. Never give a learner a legacy app role as a workaround. |
| [EA-2 isolated SQL](../operations/excel-learner/ea-2-isolated-admission.sql) | Deliberately rejects a nonempty/shared database and existing issuers; clean-target ACL reductions are not safe shared-project operations. Preserve verbatim. Reuse reviewed identity/session/verified Google/explicit grant semantics in a separate candidate only. |
| [EA-3](EA-3-PROTECTED-CURRICULUM.md), [EA-4](EA-4-COMBINED-ACCEPTANCE.md) | Reuse private compiler, protected route vocabulary, integrity checks, account binding, authorization on requests and downloads, stale tab/expiry/revoke acceptance. Existing config rejects General_apps. Do not remove this guard or reinterpret isolated fixtures as shared acceptance. |
| [Review 3 Cost](REVIEW-3-COST-LEGACY-CALLERS.md), [hub stream](REVIEW-3-HUB-STREAM-PRIVILEGES.md), [containment](REVIEW-3-CONTAINMENT-RECOVERY.md) | Preserve incomplete exact-event/caller, legacy row privileges and recovery work; distinguish actual learner-reachable authority from owner-only functional defects. A new token cannot be issued while any reachable unsafe authority or unknown path remains. |

## Route decision gate

A: **Shared Supabase Auth and ordinary learner JWT** (the existing
Admin Studio/Google contract). Candidate 04, owner verification, explicit
leaf permissions, live verified identity and session checks, and a private
gateway can be reused or adapted, but cannot prevent direct unrelated API
calls. Require shared API exposure closure and the recovery prerequisites
in G0/SIGNUP-ROLLOUT before issuing a real learner credential; do not
waive these for a pilot. Only work proven unrelated to learner authority,
recovery and incumbent-client safety may be deferred by a reviewed
dependency matrix. Do not equate a browser menu filter or a fresh JWT
claim with authorization.

B: **Separate learner authentication boundary using the same paid/free
database infrastructure** (contingency, not selected or implemented).
Investigate a dedicated server-side Google OIDC flow and opaque
application session, no new General_apps Auth user/JWT issued to a
learner, private schema with a dedicated narrowly granted database
role and separately checked admin identity. Never distribute a shared
service-role key or use an unrestricted postgres connection for
application requests. Explicitly verify role inheritance/ACLs, default
grants, definer routines, search paths, no public API exposure, no
cross-schema access or indirect effects, approved Google identity
binding/replay protection, live grants, revocation, and recovery.
This would change the EA-2 Auth evidence contract and Admin Studio
transport; review compatibility and owner approval first. A new schema
alone, an extra website or a proxy that still exposes a shared learner
JWT is NOT this alternative. Existing anonymous exposure of personal
data is not excused. No claim of zero-cost hosting, faster release,
or compatibility until verified. Do not start a second implementation
while the route choice is unresolved.

No new project is needed for either design; neither route is presently
accepted for production.

## EA-5R2 entry: exact read-only evidence proposal

Reuse the existing [catalog inventory](shared-project-catalog.sql)
rather than invent an overlapping migration. Before any fresh hosted
work obtain separate explicit scope approval, verify target, run catalog
queries only in bounded READ ONLY transactions with rollback and local
timeouts, and preserve raw results privately. Review only metadata:
relations, RLS/policy definitions, table/column/sequence grants, role
inheritance, functions (including definer and extension callable paths),
Auth trigger binding/fingerprints, Storage bucket metadata, publication/
Realtime and exposed schemas. Reconcile actual API schema, provider,
gateway and Edge deployment metadata/source with authorized read-only
operator evidence; never infer settings from a SQL connection. The
existing inventory covers public/storage and non-extension functions,
not every exposed schema, extension, sequence, inherited role, Realtime
or deployed Edge route; extend the review scope explicitly before any
claim of completeness.

Do not select application/Auth identity rows, private content, file
bytes, credentials, tokens or environment values; do not invoke
production functions, paid providers, messaging or test mutations.
Do not create a test user merely to discover its authority. Treat
missing permission, drift or unreviewed API/Edge path as HOLD.
Do not publish raw private catalog output. No SQL execution or hosted
access was performed in EA-5R1.

For each reachable surface, record source revision and installed
evidence, intended learner role, permitted effect (only office.excel
and minimal account operations), direct access denial, incumbent
compatibility/recovery dependency, and classification PASS/HOLD with
proof. Exclude only verified unreachable or independently deferred
features, not an entire app by name. Historical source tests and
prepared candidates are not hosted proof. The next implementation
phase is determined by this matrix and a separately reviewed route
decision. If Route A cannot be safely bounded, return to the owner
with the no-shared-learner-JWT contingency and its evidence gap; no
production shortcuts.

## Remaining release gates

- EA-5R2: scoped metadata review and least-privilege design/corrections
  after appropriate approvals; preserve old workflows, data and recovery.
- EA-5R3: disposable combined denial/compatibility matrix, including
  unrelated REST/RPC/Storage/Realtime/Edge, incumbent access, actual
  Excel and administrator flows, concurrency, logout, revocation,
  expiry and fail-closed gateway restart. Use synthetic identities.
- EA-5R4: exact package, rollback rehearsal, real hosting eligibility
  and actual Google configuration, separately approved install and
  controlled test acceptance. Persistent gateway, trusted HTTPS,
  private assets, no public backing URLs/caching and no privileged
  browser credentials remain requirements.
- EA-5R5: desktop, Android, iPad/Safari device acceptance.
- EA-5R6: separately approved actual email, verified original Google
  registration and sign-in, initially suspended, exact Excel-only
  grant and activation after all gates, with signup closed again.
- EA-5R7: final acceptance, operational handover, ongoing suspension
  and revocation; defer offline, progress, assignments, analytics and
  further curriculum. Keep broader G0 and Roadmap recovery work intact.

No production changes or automatic merge. Exact-head CI and manual
merge are required for this repository-only assessment.
