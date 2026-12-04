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

The issuer, callback, client and administrator are fixed synthetic
example.invalid values. There is no real token exchange, listener, live
configuration or deployment entry. The injected adapter models an already
verified provider result, not signature verification. The synthetic page is
not the protected curriculum bundle. Reproduce in platform with
npm ci --ignore-scripts and node --test tests/ea-5r2*.test.mjs.
Exact-head CI and manual merge are required.

## Remaining within EA-5R2

Resolve the actual shared privilege boundary and incumbent compatibility
without broad unreviewed revocation; qualify the selected hosted transport,
actual provider/hosting and recovery. Implement maintained server-side Google
OIDC verification, the real independent database transport, permitted
Excel content grants/private packaging and the Admin Studio UI adapter.
The generation fence now covers an established browser anchor in the
disposable controller, including stale responses after commit. The real
login UI must establish the anchor before any start, coordinate first-time
initialization across tabs, and prove browser cookie ordering and timeout
behavior. A missing/expired/mismatched anchor denies access; the synthetic
HTTP handler is not a real browser/provider or hosted pooler proof.
Reconcile withdrawal/renewal, audit, actual callback parameters and real-stack
concurrency. The single anchor intentionally invalidates its previous
learner/admin session on account switch. The flow admission capability can
cancel only sessions bound to the supplied browser digest, not arbitrary
admin operations or sessions by session digest. The direct unfenced
admission mint and delivery check are revoked in the disposable overlay.
No production role/privilege changes are proposed. EA-5R3–R7 remain unchanged.
