# EA-4 — Combined security acceptance

**Preparation only. No hosted access, resource provisioning, account, SQL,
permission, deployment or production activation. Production remains NO-GO.**

EA-3 Commonplace #243 merged at `2f4e110ebfdd57ef7b54d64846046976241583b6`.
The corrected head `57f7b6cfd26ecc4f2240b47dc3da86941e21996e` passed all ten
applicable workflow jobs after the bounded overall CI timeout correction.

## Merge-time reconciliation

Commonplace main also incorporated the concurrent F6D curriculum release.
EA-3's original 70-entry F6C offline manifest pin no longer matches the
74-entry released manifest. The old fail-closed build correctly refuses
that drift. This phase reviews and repins the actual released manifest
revision `2971a72d0d35c2f05bd148f87d45a1856d4e37340a15d0f1452d1dae2b9ae340`.
The protected package now includes 66 source assets, 15 HTML entries
(home plus 14 actual lesson pages), all seven sections and the released
query-refresh lesson. The eight legacy login/PWA/offline assets remain
excluded. The new query-refresh implementation has four locally generated
sample CSV buttons; all four now require a fresh online authorization
check before invoking the existing generator. Source lesson files,
personal offline manifest and worker are unmodified.

The earlier EA-3 checks are not claimed as evidence for this new release
pin. EA-4 must pass its exact-head build and acceptance again.

## Bounded corrections found during the combined review

- A new login shell has a one-use delivery-session open challenge.
  Opening consumes it before checking the bearer. Closing consumes it
  too. A replayed or delayed open from the same shell cannot replace
  an established identity or reopen a closed session; a new login
  shell is required. Generation checks still protect in-flight requests.
  Closing does not prolong an expired delivery record.
- A small inline initial presentation lock remains effective when a
  subsequent protected CSS request is denied. This is not a replacement
  for the gateway; previously delivered bytes cannot be recalled.
- The production verifier retains its exact fixed isolated HTTPS
  project target and existing JWT/verified Auth/RPC checks. A separate
  guarded test adapter reuses the same verifier logic at only the
  hard-coded runner-local loopback endpoint. The serving executable
  does not accept an override or use that test adapter.
- No changes to the six base migrations, the EA-2 admission candidate,
  production activation configs, General_apps, old study data or
  personal application runtime. Existing regression assertions are
  retained. The legacy core test helper has an explicitly separate
  online-only mode for the intentional session-only reading state;
  the original offline persistence/reload path remains tested.

## Combined disposable test

The new **ea-4-disposable-combined-excel** job starts the same guarded
fresh local Supabase stack with the six base migrations and EA-2
isolated candidate. It reuses the actual owner/approved suspended
learner fixtures from EA-2, including the exact verified registration
path. The independent EA-2 full acceptance job remains unchanged.
No real Google identity or refresh secret is created. Provider rows
and OAuth-method tokens are synthetic and signed only by the runner's
local signing key. The test uses the real local Auth server and
PostgREST/EA-2 RPCs for authorization, not a mocked permission result.

The exact private bundle and HTTP gateway run on loopback behind a
disposable HTTPS reverse proxy with a generated self-signed certificate.
Browser cookie transport uses the actual Secure, HttpOnly, SameSite
Strict cookie; test Chromium explicitly permits that local certificate.
The protected-site browser requests go over real loopback HTTPS.
Only the SDK's explicitly enumerated fake-project API requests are
relayed to the same real disposable Auth/API service; every other
external destination is blocked. This proves the integration contract,
not hosted certificate trust or a real Google consent/callback.

The checks cover:

1. Every protected bundle entry denied without an approved session;
   missing backing-file routes, unrelated application URLs, unregistered/
   suspended learner, wrong issuer/signature/auth method/session and
   direct administrator delivery/RPC denial. An administrator's exact
   grant permits a learner; a second suspended learner remains denied.
2. Actual packaged login and Admin Studio with pre-seeded synthetic
   verified SDK session; exact landing, private directory and paused
   signup status, deferred features absent.
3. All fourteen actual lesson pages, including query refresh, plus the
   homepage. Reuse the existing core/advanced/import/transform/combine/
   query regression flows and the full workbook matrix (94 downloads,
   90 distinct pinned releases). Verify the canonical sample CSVs,
   workbook bytes, exercises/quizzes, intentional page-memory state,
   absence of an enabled worker and no unrelated network traffic.
4. Live suspension, removal of exact leaf, revocation, stale tab
   A-B-A and one-use challenge rejection, actual local Auth logout,
   token expiry, disabled gateway and restart recovery. Verify no
   cloud progress/material writes, three retained synthetic memberships,
   paused signup and no old delivery session reopening.
5. Prior native/browser/standalone offline/Edge and real local
   regression suites remain required. The local process, generated TLS
   material and disposable stack must be cleaned up.

Exact-head CI is the source of PASS/FAIL. The existence of this test
matrix is not a test pass or hosted approval. Failures stop the phase.

## Release gate

EA-5 remains separately approved. Before any hosted action verify the
exact new isolated project and distinct issuer, current availability/
pricing, approved HTTPS origin, chosen private hosting boundary and
actual TLS/proxy behavior, capacity/operational controls, private
bundle checksums, exact six-migration/EA-2 installation and rollback,
provider configuration and actual Google consent, refresh and callback.
The delivery cookie uses a bounded access-token lifetime; returning
through Account obtains a fresh authorized session. Physical Safari/
iPad/Android download and account-switch behavior remain hosted/device
acceptance gates. Existing local synthetic provider tests cannot establish
real OAuth success or third-party provider behavior. Do not provision
anything, create a real account, configure Google or activate the route
without the corresponding separate approval.

No claims of recall of downloaded content, confidentiality of already
public legacy curriculum or full General_apps G0 closure. Keep the
Roadmap and shared G0 roadmap and deferred learner features intact.
**Stop for manual merge after exact-head CI.**
