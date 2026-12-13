# EA-1 — Restricted online Excel learner release: architecture review

**Decision proposal: isolate the limited learner release from General_apps.
Preparation only; production NO-GO. No hosted project access or changes,
signup, resources, account creation, deployment or permission changes.**

## 1. Checkpoint and priority

Reviewed 2 December 2026 JST at Commonplace main
`56bd65efedd06513285d3aa492cef18671d84824` (RM-A3D #238 merged).
Its exact PR head `e86150c63dd0c9b68d4484cfb2419dcee9a0fb3b` passed all nine
applicable workflow jobs, including the new disposable inventory,
existing full-stack, native/browser and staging jobs. Those are earlier
baseline results, not evidence that EA is deployed.

The user's immediate goal is the first invited Google learner with
`office.excel` alone, all seven released curriculum sections, ordinary
practice, quizzes and workbook/sample-file downloads. EA-1–EA-5 is the
new first priority. Do not restart the prior work. RM-A3E (separate
authorized owner-wide read-only inventory), later Roadmap phases,
Review 3 Cost caller/expense/order/publication work, remaining G0
review/N10 and G1–G6 for the existing shared backend remain held.
The existing [signup rollout](SIGNUP-ROLLOUT.md),
[G0 evidence](G0-READINESS.md), recovery and offline checkpoints remain
authoritative for General_apps. No approval is carried over.

The previous target decision in [HOSTED-STAGING](HOSTED-STAGING.md) and
[GENERAL-APPS-TARGET](GENERAL-APPS-TARGET.md) remains applicable to the
existing shared platform. The isolated pilot is a proposed exception for
a new learner service, not a relocation, migration or abandonment of
General_apps. It requires a new explicit target decision before provisioning.

## 2. Actual source review

See the [pinned source inventory](ea-1-source-review.json) for reviewed
paths/blobs at this checkpoint.

| Component | Reusable implementation | Actual gap for the pilot |
| --- | --- | --- |
| Legacy login | `_lib/gate.js` overlays static pages, uses a fixed email-hash allowlist, General_apps token namespace and local/offline markers | Not a security boundary, not editable by Admin Studio; never add the learner here or load this gate/legacy SDK from the learner origin |
| U1 and U2/U9 | `cp_memberships`, `cp_section_grants`, `cp_sections`, RLS, verified UUID owner bootstrap, `cp_admin_directory/register/save`, mutation revisions and audit | Source-only, not live in prior catalog. U2 registration requires one existing verified Auth identity and begins suspended; it cannot create an account |
| Signup | Existing Admin Studio request UI/API and candidate 04: approval, expiry, withdrawal, UUID reservation, confirmation, suspended registration and status | Candidate 04 binds four specific legacy Auth triggers and legacy role registry in General_apps. Cannot apply it unchanged to a clean project; reuse the CP contract with a narrowly reviewed standalone admission implementation |
| U9 PKCE login | `platform/auth/login.mjs` calls Google, verifies with getUser, reads current membership, routes to admin or learner; no arbitrary return URL | Both checked-in activation configs are null. Login currently routes active learners to the assigned workspace, checks membership not the Excel leaf at routing; server must check that leaf. Account controls mention offline resume |
| U7 learner host | Current verified-account context, RLS-filtered section navigation, assigned document/worksheet readers, lifecycle and account switching | Connected leaf is Excel, but only assigned content. Published exercise capability is bounded SUM. It does not automatically include all seven personal sections |
| U6 material files | Existing private published/assigned file authorization | Defer personalized material service; do not convert every public lesson into a private assignment just to release the curriculum |
| U8 offline/sync | Owned storage, leases, recovery, CAS sync | Existing staging builder enables offline and needs signing keys; not the pilot package. Defer offline entirely; do not publish its worker, saved-study route or lease/sync endpoints for this mode |
| Existing Excel app | Standalone pages, shared evaluators, practice and quizzes, workbook generation | Personal pages load legacy gate and link to other sections. Need a separately packaged and server-authorized runtime, not a redirect to the old public URL |
| Sign-in observation | Signup request directory has pending/awaiting confirmation/verified/completed states and admin directory reads registered memberships | No explicit last-successful-login field in current directory. Add a minimal admin-only projection from trusted Auth server evidence (e.g. verified last_sign_in_at) plus optional successful authorized workspace-open evidence; distinguish registration, provider login and actual section access |

U1/U2 authorization is UUID-based and uses live server membership and
explicit section grants, not editable JWT role metadata, a client email
hash or hidden links. Revision-checked admin save is atomic. Preserve
these contracts, owner protections and audit records. Do not fork a
second account/section-management system. U9 replaces earlier functions
and references U3/U6/U8; cherry-picking only U1/U2 and replaying U9 is not
a reviewed installation.

Prior G0 evidence found seven existing personal Commonplace tables,
other apps' owner/policy/helper and Edge entitlement gaps and unverified
provider/recovery evidence. A restricted CP membership on that shared
project does not prevent a newly issued general authenticated JWT from
calling an unrelated API. The current review is repository-only; no
fresh hosted catalog or learner row was accessed. Do not represent those
historical observations as a new live audit.

## 3. Options and decision

| Option | Assessment |
| --- | --- |
| Add email to global legacy allowlist | Reject. Client curtain, global reach, source edits per learner, no section authority or independent revocation |
| Activate General_apps signup/CP migrations now | Reject until G0 and later shared release gates close; scope includes unrelated production data, triggers, functions, existing clients and recovery |
| Separate static site / schema using General_apps Auth | Reject as isolation. Same JWT/API project and potentially accessible unrelated resources; a separate origin or RLS only on CP tables does not resolve G0 |
| Dedicated learner-only Auth/database project + separate HTTPS origin | Recommended for the limited release. New JWT issuer, no legacy tables/roles/functions/storage/Edge secrets or personal rows, bounded clean-install review; cost/project slots, provider and hosting selection still require approval |

Use one isolated Commonplace **learner** project, designed to support
additional approved sections later, not an Excel-specific identity or
a project per learner. Keep existing General_apps/Technical and all
other app identities, URLs and offline installations untouched. The
same administrator Google mailbox may be used, but the isolated Auth
UUID and session are distinct. Bootstrap only the verified new
administrator identity through the reviewed operator-only procedure.
Never copy General_apps UUIDs, tokens, user data, shared Auth triggers,
legacy role tables, backups, Storage objects or credentials into it.
No cross-project JWT trust, shared service role, broad proxy or fallback.

A dedicated backend is necessary for this proposed early restricted
release unless another **demonstrably isolated** authorization and
credential boundary is reviewed. If the user declines separate
resources, keep restricted release NO-GO and complete shared G0 rather
than weakening checks. No cost, available project slot, current provider
configuration or hosting capability is assumed. Verify current provider
documentation, plan limits, pricing and chosen hosting before requesting
resource approval; no paid resource provision in EA-1/EA-2/EA-3.

## 4. Minimal isolated release contract

### Reuse the existing platform foundation

Use the exact six ordered migrations listed in SIGNUP-ROLLOUT, on a
fresh reviewed disposable target first. Preserve the original files.
The isolated installation plan must prove compatibility, private schema
non-exposure, exact grants, RLS, API routes and sole administrator.
Do not apply any `operations/general-apps` candidate to the pilot.
If an additional pilot-only grant/admission delta is needed, keep it in
a separate reviewed installation path, not automatic migrations of the
existing shared project. The presence of U3/U6/U8 schema for compatibility
does not mean the corresponding features are activated.

Only the connected `office.excel` leaf may be granted in this pilot.
Use existing Admin Studio's section/status controls and server-side
permission logic; constrain the release capability, including direct
mutation/RPC paths, so unconnected sections cannot become usable via an
arbitrary grant or URL. Retain the existing section model for later
additions, and do not make per-person changes to source code. The only
first learner grant is exactly `["office.excel"]`. Admin status cannot
be self-selected, supplied in OAuth metadata or modified by a learner.
Admin UI may omit unconnected profile/material/prompt workspaces, but
unneeded permissions and write endpoints must also be denied by the
pilot backend or explicitly reviewed. In particular, no pilot cloud
study sync, lease issuance, private file uploads/assignment writes or
personal data import as a side effect of enabling Admin Studio.

### Controlled identity lifecycle (EA-2)

Reuse the Admin Studio `Signup requests` and `People & access` workflow:
1. Trusted operator establishes the approved, verified pilot owner once
   (bootstrap path must solve first-user admission without open signup).
2. Owner prepares a private, normalized exact mailbox request with
   expiry. Admission is paused/default-deny until explicitly enabled in
   the approved scope.
3. Only that approved mailbox can establish a new Google Auth identity.
   Reserve the original UUID atomically, fail closed on ambiguity,
   expiry, withdrawal, concurrent/replayed signup or existing identity
   conflict. No provider-independent signup or anonymous accounts.
4. Check verified Google identity and confirmed mailbox using trusted
   Auth/provider records, not user-editable user_metadata or a
   client-supplied email. Do not assume Google claims/trigger ordering
   before local/provider qualification. Reuse candidate 04's request
   state/revision/atomic claim semantics where possible; choose the
   standalone hook/trigger mechanism in EA-2 after checking provider
   support. Do not install or modify the shared trigger code.
5. Admin sees verified registration status and trusted last successful
   Auth sign-in. New learner starts suspended with no grants. A later
   explicit admin save activates `office.excel`. Inactive/unregistered
   identities receive no protected workspace.
6. Close admission after the approved signup window. Suspend/revoke
   or remove the grant to stop future protected requests; retain
   membership, UUID and audit. Withdrawal alone is not revocation of
   completed access. Mailbox or provider identity changes need review;
   never silently transfer permissions to another UUID.

Private directory and status RPCs must require fresh verified active
administrator authorization. Keep real emails, identity IDs, provider
secrets, access/refresh tokens and audit data out of Git, public output
and learner API responses. No new users or owner are created in EA-1.

### Actual curriculum delivery (EA-3)

Reviewed source baseline is the current F6C seven-section curriculum,
including the merge/append foundations, not U7's three-material example.
The standalone manifest has 70 assets / 1,296,920 bytes and 14 HTML
pages (home plus 13 lesson pages), including:

| Section | Required pages and feature surface |
| --- | --- |
| 1 — Cells, ranges and everyday tools | Section_1_Study.html; worksheet simulator, guided/independent exercises, assessment |
| 2 — Essential formulas | Section_2_Study.html; SUM/AVERAGE/COUNT/MIN/MAX |
| 3 — References and business calculations | Section_3_Study.html; relative/absolute/mixed references |
| 4 — Working with business tables | Section_4_Study.html; format/sort/filter/validation |
| 5 — Decisions and lookups | Section_5_Study.html, Section_5_Conditional_Formatting.html, Section_5_Lookups.html |
| 6 — Summarize and report | Section_6_Study.html, Section_6_PivotTables.html, Section_6_Charts.html |
| 7 — Data import and preparation | Section_7_Study.html, Section_7_Transform.html, Section_7_Combine.html; existing samples and merge/append, not future Power Query phases |

The manifest is a source inventory, **not** an access allowlist or a
ready learner deployment: includes the legacy gate/SDK, offline controls
and PWA assets. All 14 HTML entry points load the legacy gate and link
to Commonplace/Office Work; home links to VBA. Inspect the full
transitive source graph, CSS/JS links, generated workbook/sample outputs,
inline script and local state before packaging. The reviewed page
controllers generate workbook/sample bytes locally; section 1 has
legacy localStorage state. Other controllers use fictional scenarios
and session-only state. These source observations do not substitute
for actual browser network/behavior tests.

Reuse the released HTML, styles, curriculum/runtime, assessments and
workbook generators through a **separate reviewed build output**.
No copied lesson authoring, no downgrade to assigned SUM only. Remove
legacy gate/SDK, cross-app navigation and offline entry/worker/manifest
from that build. Keep local quiz/practice functionality; use memory
or separately scoped reviewed session data, never legacy saved records
or cloud writes. Leave original source pages, PWA assets, pack hashes,
old progress and iPad installations intact. Preserve existing links
among all Excel lessons and optional external Microsoft references
with safe no-referrer behavior. Exclude all unrelated protected
sections, unreviewed paths, backups and private operator files.

**Server-enforced delivery:** a minimal same-origin session/content
gateway (hosting implementation selected in EA-3) uses the existing
Google PKCE flow and isolated verified Auth session, not a second
identity system. Browser navigation needs a secure server-verified
session boundary (e.g. narrowly scoped HttpOnly Secure cookie/session
bridge, reviewed rotation, CSRF and account binding); never put a token
in a query parameter or forward it to the legacy origin. For each new
protected HTML/lesson-bearing JS/data/file request, validate the current
issuer/session and user, active membership and exact allowed leaf via
the existing RLS contract or narrowly scoped checked server routine.
Reject expired, suspended/revoked, wrong-project and unregistered
identities, denied leaf, malformed/traversal/encoded paths and any
non-manifest asset. Admin data/actions require existing server checks;
admin page delivery is also denied to learners. Serve only the
reviewed allowlisted protected bundle from private server-side assets,
not a public static directory, bucket, CDN or bypass origin. Apply
no-store/private response policy, CSP matched to reviewed inline
scripts (hashes/nonces, not broad unsafe-inline scripts), no-referrer,
nosniff and no shared caching. No learner service worker or offline
fallback. The public auth shell contains no private curriculum or
personal records. Direct URL protection applies to the pilot's
protected resources. Revocation and sign-out deny subsequent
protected requests, invalidate/lock visible workspace on fresh checks
including resume/focus and before new download actions, and never
clear legacy website data.

**Public-static limitation:** legacy curriculum and other published
static lesson files are already retrievable without server-side
authorization (the old gate is a UI curtain). A new pilot cannot
retroactively privatize those URLs, hide public source on the internet
or recall content, generated workbook bytes or screenshots already
delivered. Do not claim that a learner cannot open unrelated public
material independently. The release guarantees no access to unrelated
*protected* apps/data and to ungranted pilot routes. A request for
global removal/private legacy hosting would need its own approved
migration; it is not necessary to begin this pilot. Public source
availability does not excuse frontend-only checks on the new portal.

## 5. Bounded remaining phases and G0 reconciliation

| Phase | Minimum scope | Existing work reused / stop |
| --- | --- | --- |
| EA-1 | Review and decision proposal; pinned source/route inventory and test gates | No runtime/DB changes; review PR and manual merge |
| EA-2 | Clean disposable isolated schema, standalone email admission, reuse existing admin UI, trusted sign-in status, pilot capability guard and online auth config | G1/G2 contracts and U9 PKCE; no General_apps signup candidate; synthetic fixture accounts only |
| EA-3 | Full seven-section packaged actual app, protected serving/session boundary and direct landing | G3 packaging primitives and curriculum; no private offline key, worker or sync; local test only |
| EA-4 | Negative/positive security and browser matrix, local recovery/rollback, release evidence | Adapt G5 checks to online-only scope, not full G0 acceptance |
| EA-5 | Separate target/resource approval, exact hosted preflight/installation/config/deploy, approved test identity/signup window, then actual friend enrollment and physical login acceptance | G1–G6 equivalent gates for isolated target only; distinct approvals for provisioning, hosted migrations, real accounts and activation; stop on any blocker |

EA-2 can be implemented and tested in a disposable local runner without
a hosted purchase. Before any hosted action, confirm pricing/limits,
project identity and distinct issuer, reviewed origin, provider/callback
settings, sole admin path, exact migration/ACL plan and recoverable
checkpoint. Request only the minimum resource scope; no automatic
production release, automatic PR merge or external service actions.
If EA-5 is not complete, the friend is not yet authorized. EA-5 can
have separate operator substeps, not a blanket approval.

Broader G0 remains NO-GO; EA does not close or bypass its shared-app
security, restore or rollout gates. Keep Roadmap RM-A3E onward and
Review 3/N10/G1–G6 in the existing queue. Restricted offline, cloud
progress, personalized assignments, analytics/reporting, remaining
Excel Power Query features and any later shared-platform consolidation
are deferred, not removed. A future migration of learner identities or
data back into General_apps would require a reviewed explicit mapping
and recovery plan; do not silently merge accounts.

## 6. Acceptance gates

EA-2: real local Auth/REST/RPC tests for approved/unapproved/expired/
withdrawn requests, parallel same-email claims, confirmed provider
identity, unique UUID, owner bootstrap, default deny, register
suspended, exact leaf activation, revision conflict, owner protection,
A/B/anonymous/admin isolation, metadata spoofing, signed tokens and
cross-project issuer rejection. Exercise direct table/RPC grants,
no unused private schema/Storage/Edge/cloud-sync route exposure.
Verify directory/status privacy and distinguish provider login from
authorized app access. No hosted Google flow is proven by fixtures.

EA-3/EA-4: actual packaged routes for all 14 HTML entries and complete
transitive dependencies, desktop/mobile browser behavior, each lesson's
study/practice/quiz/available workbook or sample download, direct
HTML/JS/file URL denial for no session/denied leaf/revoked/admin-only
routes, path traversal/encoded aliases, direct backing-origin or
storage access, cache/CDN and account A→B→A, stale/in-flight response
and revocation lifecycle. Prove no old backend requests or storage
reuse, no access to legacy private data, no worker/lease/sync path,
and no arbitrary return URL or sensitive browser log. Public legacy
URLs remain a documented limitation. Test allowed admin operations
and denied learner RPCs directly; UI absence alone is not proof.

EA-5: selected hosted project distinct from General_apps/Technical,
actual exposed schemas, grants/advisors, correct private asset hosting,
exact OAuth origins and redirects, no unrelated data/secrets, real
approved Google signup/confirmation and direct landing, denied
unapproved login and revoked access, test A/B and admin, actual
downloads and physical device browser acceptance. Verify existing
personal app/login/offline access remains unchanged without requiring
unrelated data reads or clearing website data. Use tracked synthetic
identities before actual friend. Record exact build, target and results
privately. Repeat a scoped test on the final release configuration.

Rollback: pause new admission, suspend/revoke exact membership if
approved, disable pilot route/session issuance, retain owned data and
audit, preserve separate project/origin, no account deletion, database
drop, old trigger replay or legacy cache clearing. Verify subsequent
requests denied and unaffected old apps still work. No claim to recall
downloaded bytes.

**EA-1 stop:** review only. Existing application/runtime, migrations,
deployment configs and General_apps remain unchanged. Manual merge
after exact-head repository regression results. Next bounded phase is
EA-2 implementation using local synthetic fixtures; no hosted project
creation, paid resources or real account creation. The proposed
isolated target and final hosting/provider selection remain subject
to the user's explicit approval.
