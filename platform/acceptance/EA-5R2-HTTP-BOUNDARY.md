# EA-5R2 — Durable HTTP boundary, disposable only

**Production NO-GO.** Continue the existing EA-5R2–EA-5R7 sequence.
No new phase, migration, deployment, real identity, provider call, credential,
paid resource or hosted SQL is authorized here.

## Evidence and scope

The owner reported successful strict TLS and read-only capture of all 32
scoped routine definitions, with all 32 body fingerprints matching in
offline triage. Raw definitions and worksheets remain private. Textual
analysis cleared no routine. The operator session-pooler connection does
not qualify the runtime transaction pooler or its database-side TLS.
Shared PUBLIC privileges, extension authority, anonymous API exposure,
actual provider/hosting eligibility and recovery remain holds. No live
grant changes are proposed. Preserve the original C1/C2 sources and the
earlier isolated EA-2–4 guards.

## Repository implementation

- Private five-minute OAuth flow records bind a random state digest to a
  separate browser cookie digest, nonce, PKCE verifier and learner/admin
  purpose. A same-origin context operation establishes the browser anchor
  before login. Bounded admission and one-use claims survive recreation of the
  handler. The generation remains durable while the provider exchange runs;
  finalization checks the generation and mints the session atomically.
  Logout/replacement invalidates an in-flight generation or revokes the
  session bound to a completed generation, including a committed session
  whose cookie has not yet arrived. The protected request must present both
  the matching anchor and session cookie. Callback responses do not change
  the anchor; the flow's verifier and nonce are cleared on finalization.
- Fixed parameterized SQL capabilities, existing C1 opaque learner sessions,
  separate pinned synthetic administrator identity, independent short-lived
  admin session and a same-transaction locked check before an admin operation.
- Exact synthetic origin, same-origin POST, bounded JSON, explicit routes,
  host-only secure cookies, no-store response and synthetic Excel delivery
  witness. No arbitrary SQL, generic filesystem handler or proxy.
- Admin interface contract: approval, directory, temporary signup window,
  initially suspended registration, revision-checked Excel grant, suspend,
  revoke and last sign-in evidence. Existing Admin Studio UI is unchanged.

## Test boundaries

The PGlite tests extend the unchanged disposable C1 fixture. They exercise
approval, session restart, state replay and simultaneous callback consumption,
nonce/PKCE/claim checks, independent admin identity, wrong origin, expiry,
suspension, revocation, logout, role denial, rollback and incumbent row
preservation. SET LOCAL ROLE is used only in this disposable adapter; the
native independent LOGIN/TLS runner now repeats generation claims, cancellation,
replacement, purpose denial, browser binding and direct capability denial over
three actual independent logins after the original regression groups. It removes
the disposable overlay and verifies restoration of the original privilege and
catalog evidence. The original C1 fixture, audit, tests and C2 notes stay pinned.

The original synthetic verifier remains a regression fixture. The second
Google-protocol fixture uses exact Google authorization/token/JWKS contracts,
fake credentials and injected transport (no default network implementation).
JOSE 6.2.18 verifies actual RS256 signatures against ephemeral test keys;
the exact version and integrity come from an existing pinned lock entry.
The library is a dev dependency only. Issuer, audience, azp, nonce, time,
Google-authoritative Gmail/Workspace email, key selection, rotation, and
bounded response checks fail closed. No provider tokens or full claims
leave the verifier. Other mailboxes require separately reviewed ownership
verification. Callback metadata cannot authorize a user. Duplicate/unknown
parameters and mixed success/error are denied; cancellation and failed
verification retire only the claimed generation.

The unchanged isolated compiler and integrity validator can now supply the
actual seven-section Excel bundle under one exact synthetic configuration.
The new boundary serves only reviewed Excel routes; each requires current
browser-bound learner authorization. HTML and the recheck endpoint share a
derived context distinct from the stored digest, retaining the existing
online/download presentation lock. No earlier Auth SDK/configuration,
Admin Studio module graph, legacy path, worker or offline asset is served.
The minimal account shell coordinates initial context using a same-origin
Web Lock, or fails closed. It is not the real Admin Studio or production UI.

No real Google credential, provider exchange, listener or deployment entry
is introduced. Reproduce in platform with npm ci --ignore-scripts and
node --test tests/ea-5r2*.test.mjs.
Exact-head CI and manual merge are required.

## Remaining within EA-5R2

Resolve the actual shared privilege boundary and incumbent compatibility
without broad unreviewed revocation; qualify the selected hosted transport,
actual provider/hosting and recovery. Qualify the maintained verifier with
the separately approved real Google client and transport; review real key
caching/rate bounds, redirects, email policy and logging. Implement the
real independent database transport, permitted section grants, private
function-only output and the Admin Studio UI adapter.
The generation fence covers an established browser anchor including stale
responses after commit. The review shell coordinates first-context
initialization where Web Locks are supported; desktop/Android/iPad cookie,
lock, timeout and download behavior still needs acceptance. Missing/expired/
mismatched anchor denies access. The injected transport and in-memory
bundle are not actual provider, browser or hosted pooler proof.
Reconcile withdrawal/renewal, audit, actual callback parameters and real-stack
concurrency. The single anchor intentionally invalidates its previous
learner/admin session on account switch. The flow admission capability can
cancel only sessions bound to the supplied browser digest, not arbitrary
admin operations or sessions by session digest. The direct unfenced
admission mint and delivery check are revoked in the disposable overlay.
No production role/privilege changes are proposed. EA-5R3–R7 remain unchanged.

## Native fixture preparation reliability

Both initial #279 runs passed all 41 focused tests but failed before the native
connection groups with an undifferentiated preparation error. The exact root
cause was not retained. The runner now pins the repository digest recorded in
the successful #277 native proof, verifies the resolved image and container
custody, reports fixed preparation stages and bounded error categories only,
and permits recognized transient startup disconnects on the owned loopback
container within the existing deadline. TLS/identity/authorization failures,
unknown errors and an exited container still fail closed. The existing
native groups and refusal assertions remain mandatory; these changes are
not evidence of a successful native rerun until exact-head CI completes.

## Restricted Admin Studio workspace (repository implementation)

The explicit `adminStudio: true` disposable boundary now serves a dedicated
Excel learner workspace from the Admin Studio directory using its existing
stylesheet. The incumbent Studio entry, Auth client, existing isolated bundle
and personal-data controls remain unchanged. The private workspace has a
fixed route list, administrator-only asset authorization, session-derived
page context on every read and mutation, no-store responses, and no generic
filesystem mapping. Browser state is cleared on visibility loss, page hide,
offline or failed periodic verification. Writes use the existing revision-
checked fixed capabilities, require explicit confirmation, and never retry an
ambiguous response automatically. The new read-only `studio_snapshot` returns
only the enrollment window and private learner directory fields including
approval expiry and verified sign-in evidence. Separate native logins test
readback and denial; the original audit is restored after fixture teardown.

This workspace intentionally grants only the entire reviewed `office.excel`
application or no access. Do not mistake seven displayed lesson groups for
seven independently protected content scopes: the reviewed shared
`excel-curriculum.js` and workbook generators embed cross-section data. Before
partial grants can ship, split and integrity-pin the content dependency graph,
validate every HTML/JS/workbook route and current session against the exact
section grant set, and prove direct-route and shared-asset denial. Unknown or
partial grants remain rejected rather than silently granting the full bundle.
Approval withdrawal/renewal, incumbent Studio navigation, physical UI testing,
actual provider/transport configuration, shared privilege resolution, private
production packaging and recovery remain within EA-5R2. No hosted changes,
activation or new numbered phase.

## Seven-section private delivery and approval review

The new opt-in disposable section compiler builds from the existing exact source
pin. It emits seven separate route namespaces; shared curriculum definitions and
workbook-generating code are projected at build time, not hidden after delivering
the full bundle. Explicit source spans are pinned by SHA-256, with reviewed
runtime/capability/rubric catalogs materialized in an isolated build context.
Shared fictional scenario identity and generic formula/ZIP utilities are retained;
other sections' lesson data, controllers, workbook builders and raw asset URLs
are not served. The original full-bundle compiler and isolated EA-2–4 guards are
unchanged. The sectioned landing and cross-section navigation show only granted
content. Every scoped request checks the browser-bound current section mask;
legacy full-bundle delivery requires all seven grants. The new grant function
wraps the original revision-checked operation in the same transaction and revokes
its direct runtime bypass. Any grant change invalidates the current session.

Withdrawal expires the pending approval without releasing its bound Google
identity; renewal preserves that binding and requires fresh verified sign-in.
Completion checks current approval expiry and the renewed approval's sign-in
window under a row lock. No ordinary Supabase Auth accounts are created. The
restricted Studio gains seven section checkboxes, withdrawal and renewal.
All changes remain disposable-only, pending exact-head CI and real browser
acceptance. Shared project privilege closure, production transport, hosting,
private packaging and actual provider acceptance remain NO-GO.

## Private installation candidate and inactive function payload

The source-pinned private schema candidate is derived from the exact merged C1
and HTTP fixtures, discarding all synthetic incumbent setup. The four candidate
roles (`cp_excel_*`) are NOLOGIN and the only created schema is
`cp_excel_private`. The candidate is not a migration or a hosted install script.
No existing schema, owner, role, PUBLIC ACL, application row or API setting is
modified by its private definitions. It deliberately does not close incumbent
PUBLIC exposure. The disposable preservation rehearsal demonstrates that a
PUBLIC schema-usage fence with explicit grants to a complete reviewed incumbent
role set can deny direct access without changing the routine bodies. It also
shows an alternate exposed wrapper remains a hold until its schema is closed.
This is a route for minimizing changes to the 32 captured definer routines,
not approval to perform blanket revocations. Actual complete role/ACL coverage,
indirect/core/extension paths, TEMP/CONNECT, default privileges, future roles,
anonymous API safety, exact recovery and compatibility remain unresolved.

The reviewed store uses the same fixed operations against the proposed private
namespace. The transaction transport independently verifies current/session
identity, database, role flags, membership, TEMP/CREATE and non-core foreign
schema denial; it uses unnamed fixed parameterized queries, transaction-local
settings, bounded pool options and fail-closed errors, with no retry or broad
login. The pure pool-options builder requires explicit exact project/host/CA
review metadata and independent credentials; it never creates a pool. The
native loopback runner exercises the transport using existing disposable LOGINs.
Actual shared-pooler mapping, TLS on both legs and actual privileges remain HOLD.

The private content runtime no longer needs the compiler or repository at
request time. Build-only code seals the exact seven-section assets plus four
account/admin shell assets into a function-private payload, binds source and
manifest revision and verifies a separately retained package SHA-256. The
isolated payload loader rejects missing/extra/altered routes and has no raw
file fallback. No static files, runtime credentials, route configuration or
`.vc-config.json` are generated; the review entry is permanently unavailable.
The repository is public (verified GitHub metadata); the scoped gateway cannot
retract public lesson source or historical static deployments. Real dedicated
origin/alias, private-output and existing-site compatibility review remain
necessary. No repository visibility change is authorized. The review bundle
is not an active production gateway and does not make a provider call. Current
provider eligibility and account-specific quota evidence remain unverified.

## Integrated inactive gateway review

The request engine and fixed capability store are separated from the older
compiler and fixture loader without changing the isolated EA-2–4 gateway.
The integrated review gateway loads the sealed function payload, constructs the
prepared namespace store and the bounded transaction adapter, and uses the same
signed JOSE verification and durable generation fence. The account/admin assets
come from the verified payload rather than repository paths. Its one synthetic
HTTPS origin, client, administrator and cookie namespace are distinct from the
older fixture; no user-supplied real identity, credential, host, environment
configuration or default network adapter is accepted. The function-shaped Node
adapter validates the exact host, relative request target, method and bounded
headers/body, ignores forwarded routing claims and preserves Set-Cookie fields.
The existing review package now includes the exact server module graph and an
explicit pinned runtime dependency manifest, but the default index still returns
503 and no Vercel routing/build configuration or deployment command is emitted.
A bounded/coalesced per-instance JWKS cache is exercised in this synthetic path;
provider cache semantics, global admission limits and real credentials still
require separate review. The offline Google configuration shape contract
requires a dedicated HTTPS origin, exact callback, Google client ID and original
administrator subject/email; it does not attest ownership or provider settings.

The shared database authority hold remains: no installed ACL or routine has been
cleared by these changes. No actual project inspection, grant, provider call,
secret upload, hosted deployment, or activation is performed. A live release
still needs exact incumbent/extension/PUBLIC closure and recovery evidence,
reviewed dedicated origin/host eligibility, actual pooler and Google acceptance.
Do not add a new numbered phase or treat the review package as production.

The integrated review path permits only top-level document navigation to the
exact account/learner/admin landing pages when Google redirect metadata remains
cross-site. It still denies cross-site scripts, APIs, range requests and writes;
current cookie/session authorization and frame denial apply. The Node adapter
bounds body duration and rejects ambiguous transfer framing. The new end-to-end
review test loads the emitted function module graph from a temporary directory
with only its pinned JOSE dependency and the sealed asset payload, injects
synthetic signed tokens, and uses PGlite with transaction-local session-role
switching as a disposable SQL witness (not independent TCP login proof). The
native separate-login transport qualification remains independently required.
