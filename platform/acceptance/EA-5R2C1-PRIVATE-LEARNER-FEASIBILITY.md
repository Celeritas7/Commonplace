# EA-5R2C1 — Separate learner authentication feasibility

**Repository-only disposable proof. Production NO-GO.** Baseline main
`6e313a1839b03b86dbdf5da897d569d1045335d4` (#251 merged). The approved EA-5R2B inspection used the
two merged metadata inventories in read-only transactions. It found 342/342
public tables with RLS, 39/39 invoker views (both `on` and `true` options),
557 public policies, 4 Auth triggers, no installed cp_* public objects or
cp_private, and broad-policy/grant review leads outside the seven existing
Commonplace tables. The 83 authenticated broad-read and 62 broad-write
relation leads, and 77 anonymous broad-read and 50 broad-write leads, are
not proven exploits or actual gateway exposure. Repeated catalog digests
matched. No raw private catalog, identifiers or application data are included.
Actual exposed schemas, Edge/provider configuration and recovery remain holds.

## Bounded design decision

Investigate Route B from [EA-5R1](EA-5R1-SHARED-BACKEND-REVIEW.md): use the
existing General_apps database, but issue an application-only opaque session,
not a General_apps Auth user or token. This preserves the current subscription
and avoids automatically entitling a new shared authenticated principal.
It does NOT establish that existing anonymous routes are safe. A learner
can still independently access public APIs. Close any personal-record
anonymous exposure and unreviewed relevant endpoints before release.
No third project, paid resource, new real account, live catalog query,
hosted change or activation. Do not change the EA-2 isolated candidate,
fixed issuer guard, current Admin Studio, curriculum, legacy login or G0.

## Test-only privilege proof

Files are under tests, not operations or migrations. The synthetic shared
catalog intentionally includes existing data and permissive incumbent access.
It uses NOLOGIN/NOINHERIT principals: a private schema owner and separate
trusted admission, delivery and admin server capabilities. No browser role
or shared service role receives private schema, table or routine authority.
Only owner-defined fixed functions with a pinned search path access the
prototype's private RLS-enabled tables. The server role must be separated
from browser input: admission accepts already verified synthetic claims,
delivery takes a server-derived session digest, admin has fixed typed
operations. None is an actual authentication or HTTP implementation.
The operator-only signup window remains closed by default.

The [fixture](../tests/ea-5r2c1-private-learner-fixture.sql) and
[role audit](../tests/ea-5r2c1-role-audit.sql) exercise:

- Incumbent access and existing Auth/Storage records are preserved.
- Direct cross-schema, private-table and learner-to-admin calls are denied
  in a synthetic clean ACL environment; explicit role and routine grants
  constrain the three server capabilities.
- A deliberate PUBLIC schema grant makes a previously denied foreign
  routine accessible even with NOINHERIT. The audit returns a HOLD finding.
  Membership drift, private schema/table grants and routine EXECUTE drift
  likewise produce findings. Empty audit results are only a fixture result.
- Exact approved mailbox and original subject binding, window/expiry,
  recorded synthetic sign-in, initially suspended registration, revision-
  checked explicit Excel grant, stale revision and other-section denial.
- Opaque-session digest authority, rotation, logout, expiry, suspend,
  reactivation without reopening the old session, leaf removal, terminal
  revoke, and other-mailbox subject collision. No personal rows or
  General_apps Auth users are created.

**Important feasibility limit:** PostgreSQL grants to PUBLIC apply to every
role. NOINHERIT does not remove them. The fixture's clean foreign-schema
ACL is constructed only for tests. Do not replay its global schema
revocation or its synthetic records against General_apps. We have not
established that the actual shared catalog permits a truly scoped server
role without breaking incumbent consumers. A live role must not be
introduced to test this. First separately review existing PUBLIC/schema
and inherited grants, relevant system/extension routine effects, object
owners/default privileges, database CONNECT and TEMP privileges, indirect
foreign keys/triggers/definers, exposed API settings, and role/pooler
behavior. The fixture audit is conservative and deliberately incomplete;
it is not a production ACL validator or runtime drift monitor.

## Preserve the Admin Studio workflow

Retain its existing user-facing approval, request directory, verified
registration, suspended member, exact grant, revision checks and
suspension/revocation interaction. This prototype mirrors the core
state transitions only, not the RPC shape or rendered UI. The next
design must adapt that interface to a private same-origin admin transport
without trusting browser-supplied administrator identity. Independently
pin the designated administrator, require verified fresh authentication,
protect CSRF and account switches, and prove all other identities denied.
Keep existing audit/withdrawal/renewal semantics, transactional claims,
concurrency, complete identity and last-auth-sign-in evidence. The
fixture uses synthetic trusted Google claims and a simple audit-event
witness; it is not real OAuth proof, an exact production audit or a
replacement for the existing Admin Studio.

Actual Google OIDC requires server-side code exchange, exact callback,
state, nonce, PKCE, verified issuer/audience/signature/expiry/subject and
email_verified, one-use claim binding, secure cookies, logout, expiry and
replay controls; use a reviewed maintained library, not decoded claims or
browser assertions. Do not forward Google tokens to Supabase or enable a
new shared Auth provider. Server-generated session entropy and one-use
issuance must be enforced, and session/authorization races must be tested
with real separate connections and the protected HTTPS gateway. The
fixture's supplied digest and SQL SET ROLE simulate trusted capabilities;
they do not authenticate real database connections or enforce request
ordering against concurrent HTTP traffic.

## Next bounded feasibility gate

EA-5R2C2: review the private role/connection and hosting feasibility,
including separately approved read-only actual ACL/source metadata if
needed. Identify a no-new-subscription HTTPS gateway that supports
credential custody and private content, durable state and safe runtime
behavior; current free eligibility is unverified (including the observed
Vercel deployment limit). No assumptions about custom roles/pooler
availability, external OAuth settings or hosting cost. If strict
isolation needs unsafe broad revocation, unbounded credentials or paid
infrastructure, stop and report alternatives. No new learner credential
until anonymous and authenticated exposure, recovery, actual OAuth,
Admin Studio adapter, gateway, real-stack and device gates pass.

Exact-head CI required before manual merge. No production SQL candidate,
activation config, migrations, application code, or existing test
assertion changed. See Supabase [database roles](https://supabase.com/docs/guides/database/postgres/roles)
and [API grants](https://supabase.com/docs/guides/api/securing-your-api).
