# EA-5R2C2 — Private connection and zero-cost gateway feasibility

**Repository-only preparation; production NO-GO.** Base main
`d78c13626ab3ebb0a555e15ee490bf0d791fa737`, EA-5R2C1 #253 merged. No hosted inspection, role creation,
privilege change, real OAuth, configuration, deployment, account, new
project or expense is authorized here. Preserve EA-2–EA-4 guards, Admin
Studio, current Excel curriculum, General_apps records and G0.

## Decision and unresolved blockers

Route B remains preferred: application-only opaque learner session, no
General_apps Auth user/JWT, separate verified administrator, private
delivery with live Excel-only authorization. A database schema alone
cannot enforce this. The C1 SET ROLE tests are not actual connection
authentication. The shared database has not yet been shown to support
a login principal with the required boundary. The two existing Free
projects remain untouched.

| Gate | Current evidence | Required before acceptance |
| --- | --- | --- |
| PUBLIC and effective privileges | C1 synthetic drift witness; C2 inventory prepared | Review actual database/schema/column/table/sequence/routine/default ACLs, extension/system effects, dependencies; any unresolved authority is HOLD |
| Existing public APIs | EA-5R2B review leads, not exploits | Authorized review of actual REST/RPC, Storage, Realtime and Edge exposure and source; no personal record access |
| Login and pooler | NOLOGIN test roles only | Provider evidence, then separately approved real-connection trial; no inherited role, owner, superuser, bypass-RLS, service-role or postgres application credential |
| HTTPS gateway and free eligibility | Existing Vercel deployments, prior rate limit | Owner/account evidence for zero extra cost, private package, TLS and connection transport; actual gateway and quota acceptance |
| Recovery and incumbent compatibility | Prior preparation, no shared candidate installation | Verify recovery for any proposed changes and existing consumer compatibility, no broad revocation |
| OIDC and admin | Synthetic claims and workflow contract only | EA-5R2C3 server-side verified OIDC, private transport, independent admin and fail-closed sessions |

No acceptance of actual ACLs, pooler behavior, provider configuration,
current quotas or pricing is claimed. Public web verification is not
available in this session. Account-specific plan limits and eligibility
cannot be established from GitHub or catalog metadata.

## Narrow additional read-only evidence proposal

[ea-5r2c2-public-acl.sql](ea-5r2c2-public-acl.sql) supplements the two
already executed inventories; do not repeat the full catalog just to
obtain PUBLIC ACL evidence. It reports database CONNECT/TEMP, PUBLIC
schema/column/table/sequence/routine ACLs including built-in defaults,
core routine group fingerprints, individual definer and extension
routines, explicit default ACLs, extension inventory, recorded cross-
schema foreign keys/triggers/routine dependencies, PUBLIC foreign
server ACLs, aggregate large-object ACLs and proposed-role name
collisions. Names are metadata, not identifiers of users. No role
passwords, identity rows, data, large-object bytes, user mappings,
routine bodies, policy literals, tokens, secret settings or function
invocations beyond catalog helpers. Raw output remains private.
The role names are collision sentinels only; final names are undecided.
An empty lead category is not proof. PUBLIC is a pseudo-role, not an
ordinary role that can be excluded with NOINHERIT. A missing explicit
routine ACL is not a missing EXECUTE grant.

SQL records only declared dependencies, not dynamic SQL or all PL/pgSQL
or extension call chains. The output identifies ACL leads, not actual
RLS bypass or a verified runtime reachability graph. Core built-ins are
grouped for bounded review; their privileges and effects (including
temporary objects, advisory locks, notifications, large objects,
extension network/file authority, search_path and resource limits)
must be assessed, not treated as harmless. Existing role memberships,
policy fingerprints, API role grants and publications are covered in
EA-5R2A; reconcile the earlier evidence with the new fingerprint.
If drift or source gaps require more inspection, request a separate
bounded approval. No broad PUBLIC revocation is proposed.

**Separate owner approval required**, after exact-head CI and manual
merge, for the following scope only:

- General_apps, trusted operator identity and exact project verified
  independently; no Technical access. Run only the merged C2 catalog
  SELECT, twice in bounded read-only repeatable-read transactions with
  local statement/lock timeouts (e.g. 30s/2s) and rollback. Do not run
  tests or migrations on the hosted database. Treat timeout, partial
  results, unexpected role, scope mismatch, drift or unsupported server
  version as HOLD. Preserve raw results privately; compare canonical
  results and summarize counts/classifications, no catalog details in
  GitHub. No application/Auth rows, secrets or production endpoint calls.
- Separately authorized read-only account/dashboard evidence: current
  General_apps plan and resource limits, supported connection endpoint
  types, custom-role support documentation, whether public APIs expose
  personal routes, and recovery options. Do not retrieve passwords,
  connection strings with credentials, keys, identity rows, or change
  settings. No new DB connection test role or invocation of application
  SQL is included in the catalog approval.

An inventory does not attest project identity, actual pooler login,
exposed API schema, real provider settings, or recovery.

## Connection feasibility acceptance contract

Prefer TLS with hostname/certificate validation and a provider-supported
connection method that works with the selected gateway network. Compare
direct connection (including IPv4/IPv6 reachability), session pooler
and transaction pooler; do not assume a custom LOGIN role can connect.
For each selected runtime role require independent credentials and
session_user/current_user verification; no SET ROLE switching from a
broadly privileged login. Verify no unexpected membership or ownership,
no writable foreign schema or unreviewed object/system/extension
authority, no unintended TEMP-based shadowing, no arbitrary SQL from
HTTP input, parameterized fixed operations and pinned function search
paths. Verify database CONNECT, role timeouts/connection caps, TLS
failure rejection, prepared statement compatibility, transaction and
connection reuse isolation, reconnect/restart, role disable/rotation,
concurrency and permission drift. A private owner is NOLOGIN and not
used as an application connection. No user session variables or
authorization decision retained across pooled requests. No shared
postgres/service_role credential, plaintext or client credential.

The next real connection experiment requires separate approval and a
safe disposable environment or exact reviewed reversible hosted
candidate; the current catalog approval cannot create LOGIN roles.
If strict boundary would require incompatible shared PUBLIC revocation
or unsafe credentials, stop Route B, report scope and revisit a safe
alternative rather than weakening it.

## Zero-cost hosting decision matrix

| Candidate | Why investigate | Holds / account evidence |
| --- | --- | --- |
| Existing Vercel project or eligible existing account gateway | Existing site deployment; Node-compatible server-side OIDC and private function packaging may avoid new infra | Confirm actual plan terms (personal/noncommercial eligibility), remaining deployment/function/transfer/build quotas, hard no-spend behavior, supported runtime, egress/IP and pooler/TLS, server secrets and private assets. Rate limiting is a hold, not reason to upgrade. |
| Existing Supabase Edge Functions | Already allocated project; potentially avoid new provider | Confirm actual free invocation/compute/egress allowances and supported custom DB-role TLS connection without shared service key, private artifact packaging and HTTPS/cookie/redirect requirements. Do not enable ordinary shared Auth or use service_role. |
| Cloudflare Workers free or other eligible free HTTPS gateway | Possible separate gateway without another database | Confirm current account eligibility, runtime/CPU/request/size/egress/connector quotas, durable DB-backed sessions, direct or supported pooler connection with strict TLS, secret custody and private assets; no paid add-on. New account/provisioning is not authorized. |

The existing deployment is a candidate, not evidence of entitlement
or zero marginal cost. Collect official provider plan documentation
and account-specific redacted quota/plan evidence before choosing.
No free-trial, card-dependent, metered-overage or paid add-on assumptions;
zero-cost operation must fail closed at limits and not silently spend.
If none meets all requirements, stop and present the specific blocker
and no-spend options; no public static curriculum fallback or unbounded
credential compromise.

All candidates must implement same-origin HTTPS OIDC callback, exact
redirect allowlist, independently authenticated admin, HttpOnly Secure
host-scoped cookies, CSRF/state/nonce/PKCE, server-held secrets,
private bundle inaccessible by raw/static/backing URLs, no public
CDN caching, per-request authorization including downloads and ranges,
bounded sessions, reliable revoke/logout/expiry and fail-closed
dependency or quota failure. Admin Studio's approval, directory,
revision, sign-in binding, suspend, grant and revoke workflows remain
the UI contract. Review logs and crash reports for credential/identity
leakage; keep runtime artifacts private. Persistent authorization
state belongs in private DB, not a serverless instance.

## Disposable regression and next gate

The new PGlite test checks invalid context, read-only repeatability,
implicit PUBLIC EXECUTE, schema accessibility drift, column-only
grants, sequence and database privileges, default ACL changes,
cross-schema FK/trigger, proposed-role collision and no synthetic
private rows or routine literals. This is not a network login test.
Exact-head CI is required before manual merge. No runtime, existing
assertion, curriculum, migration or deployment setting changes.

After merge: request the specific metadata-only approval above;
obtain actual hosting/account evidence without changing settings;
classify the observed boundary and choose a zero-cost gateway only
when supported. Do not start EA-5R2C3 implementation until connection
and hosting feasibility have a documented decision. If actual
anonymous exposure or required recovery remains open, keep production
NO-GO even with a clean private role. No friend enrollment yet.
