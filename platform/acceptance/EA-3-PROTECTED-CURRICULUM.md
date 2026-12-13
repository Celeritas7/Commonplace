# EA-3 — Protected online Excel curriculum delivery

**Repository preparation only. No hosted project, real account, migration, OAuth
setting, resource, permission change, deployment or activation. Production NO-GO.**

EA-2 #240 merged at `eeca795ce285e1896b111911c4c933c4afedc3b4`. Its
final head `163b7223c809173622d17712da92e3726458abfb` passed all ten applicable
checks. The separate EA-2 database candidate and all six base migrations are
unchanged. EA-3 implements the protected content delivery boundary proposed
in [EA-1](EA-1-RESTRICTED-EXCEL-RELEASE.md); EA-4 owns combined security
acceptance and EA-5 remains the individually approved hosted release.

## Actual curriculum, not assigned samples

The [source pin](../excel-online/curriculum-source.json) records the exact
F6C legacy manifest release: 70 source entries, 62 included and eight excluded,
including all 14 HTML entries (homepage and 13 lesson pages across seven
sections). The builder checks byte lengths and SHA-256 for every included
source file against both the pinned inventory and current legacy manifest.
A changed curriculum requires a new reviewed release pin; it is not silently
served. The source pages and personal app's offline manifest, service worker,
legacy login, saved work and data remain unchanged.

The generated online-only pages preserve the actual lesson content, exercises,
quiz controls, worksheet logic and client workbook/CSV generators. Only the
packaged copies remove the legacy gate, other-app navigation, VBA link, offline
download block/scripts and PWA assets. Section 1's legacy preview storage
is replaced by page-memory state; this initial release does not promise
durable learning history. Generated workbook/sample files still use the
reviewed existing functions. Public legacy curriculum remains public; this
does not retroactively privatize unrelated public sites or recall already
downloaded data.

## Private package and gateway

`platform/excel-online/build.mjs` compiles an in-memory route bundle,
not a public website directory. All curriculum HTML, JS and CSS are
protected Excel routes. The actual Admin Studio is reused in its
EA-2 access-only mode; its entry and dependency graph are admin-only.
The public graph is a fixed list containing the login page, compiled
public config, pinned SDK, auth/bridge modules, login stylesheet and the
existing pure saved-owner helper imported by the reused login (not an
offline worker or an enabled offline flow). No public lesson, profile,
material, backup, SQL, package manifest, worker or directory listing.
The Admin Studio and Excel application sources are not independently
published on the pilot host. Relative dependency or lesson URL drift
fails the build. Every original inline script is hashed into the page's
CSP. No script unsafe-inline or unsafe-eval; CSS inline styles remain
necessary for the existing curriculum.

The review CLI takes a private EA-2 configuration (version 1,
environment excel-online, separate exact HTTPS origin, isolated project ref
and publishable browser key) and empty external directory. It requires a
clean reviewed source commit and installed pinned dependencies:
```sh
npm ci --prefix platform --ignore-scripts
node platform/excel-online/prepare.mjs /private/config.json /private/ea-3-review
```
Keep **all** output private, including private-bundle.json. The CLI writes
a SHA-256 review manifest. It does not provision, deploy, open a listener,
apply SQL or contact an external service. Format-valid config is not
proof of isolation. The checked-in activation files remain null.

`gateway.mjs` loads exact route bytes with integrity, scope and inline
script hash checks. There is no generic static-file route or arbitrary
upstream proxy. Each protected request verifies the opaque cookie's
current server-side session, calls only the exact configured isolated
Auth get-user endpoint and the EA-2 cp_ea_access RPC with the caller's
access token and publishable key, and checks the matching verified UUID,
role and exact Excel leaf. JWT decoding alone never authorizes access.
The two known shared project refs are denied by existing configuration
validation. Wrong roles, revoked/expired identities, wrong issuer,
foreign signatures, missing sessions, direct paths and unknown routes
do not deliver protected bytes.

The existing Google PKCE login is reused, with a separate bridge only
in the online package. An authorized login posts its current access
token to the same-origin session endpoint. The gateway stores it in
memory only, never in a cookie, URL or log. A random HttpOnly Secure
SameSite=Strict host-only cookie points to a short-lived record. Exact
Origin, JSON request shape and a random per-login-page challenge
protect open/close endpoints; an old login shell cannot reopen the
newer session. Closing or replacing a session invalidates in-flight
authorization via generation checks. Admin-only delivery is separate
from learner delivery; all underlying EA-2 RPC permissions remain
authoritative. Cookie session expiry is no later than the token expiry
or one hour; no refresh token is copied. Returning through Account
reverifies the current existing SDK session. The in-memory store is
bounded, intentionally single-process and non-durable; restart closes
all delivery sessions.

Responses use private/no-store, no-referrer, nosniff, exact CSP, frame
denial and worker-src none. Protected HTML carries an opaque context
marker. The online UI locks on initial load, offline, background/BFCache,
account-storage changes and reauthorization failure. It rechecks on focus,
resume, periodically while visible and immediately before an existing
download generator. The UI lifecycle checks complement—not replace—
the server-side gate. Replayed generated download clicks and physical
Safari/iPad behavior need acceptance. No claim that a previously delivered
HTML document or generated file can be remotely erased.

The explicit executable `serve.mjs` binds only to 127.0.0.1 with a reviewed
private bundle/hash and fixed port; it is not an approved deployment.
The future hosting/TLS proxy must preserve the exact Host, enforce HTTPS,
not expose the loopback port or backing files, bypass all CDN/shared
cache behavior, protect secrets and retain no tokens in logs. A publicly
accessible static backing origin is not allowed. No paid service or
resource is selected or provisioned.

## Verification and remaining work

The new native tests build the actual pinned package and exercise a
real loopback HTTP listener with synthetic authorization, route/scope
denial, CSRF, session rotation, revoke, in-flight invalidation, bridge
and exact isolated verifier URL/claim checks. The browser test serves
actual gateway responses through an intercepted synthetic HTTPS origin,
opens all 14 pages and exercises real practice/quiz and generated
XLSX/CSV downloads plus revoked download denial. It makes no real
Google or hosted request. Existing EA-2 native, browser and disposable
real Supabase tests and all earlier CI jobs remain unchanged. CI results
are tracked for the actual PR head.

EA-4 must combine the exact gateway with a clean disposable real EA-2
Auth/PostgREST target, exercise all lesson flows and download types,
real cookie transport/TLS and direct backing-origin denial, session
refresh/signout and cross-tab/account A-B-A, concurrency/expiry and
rollback, browser and app regressions. Actual provider consent and
callback, selected origin/host, distinct issuer and target, current
pricing/slots, physical devices and actual tracked accounts remain
EA-5. Do not treat synthetic browser delivery as a hosted authorization
or physical iPad test. EA-5 requires separate explicit approvals
for resources, hosted migration/configuration, enrollment and actual
learner activation.

**Stop at manual merge after exact-head CI.** No actual learner can sign
in yet. General_apps G0 and RM-A3E onward remain paused; existing
personal app, records, offline study, and all deferred features are
preserved.
