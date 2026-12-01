# C4-R-C — Calendar and Sukkiri reference reconciliation

**1 December 2026 (Japan). Source corrections and review evidence only.**
Commonplace #219 and Roadmap #43 are confirmed merged. This review starts from
Commonplace `34ec850acd4acaa514ac9843790cf47615d53761`, which also includes the
separate Excel #218 work. Existing server candidates, acceptance fixtures,
caller pins and Excel changes are preserved.

## Reviewed sources and paired corrections

| Repository | Reviewed main | Correction |
| --- | --- | --- |
| Calendar | `543d6b89808647e48bff718e8ffde2e4e90f072a` | [Calendar #10](https://github.com/Celeritas7/Calender_app/pull/10), `717ec9c502bd9a7eb1de53e7d74e3bf198aa6f3b` |
| Sukkiri | `91d9e75ecfdc294f6b6b22bc6fc2c50948139c8f` | [Sukkiri #16](https://github.com/Celeritas7/Sukkiri/pull/16), `07a38824521d31cd5ff0e22ac66f2d1f629387f8` |

The protected Calendar reference is a notification/push/cache branch. The
protected Sukkiri reference is a theme/Classic/offline-PWA branch. Comparing
their individual behaviors found two current regressions with a bounded fix.
Their broader feature proposals remain separately recorded below.

## Calendar: preserve other apps' caches

Current Calendar registers `sw.js` on page load. Its activation handler
enumerated the shared origin's CacheStorage and deleted every cache except
`mycal-v7`. The exact-source regression reproduced removal of unrelated
Roadmap, Sukkiri and Akatsuki cache names. This establishes the deletion
behavior, not a claim that a particular user's device has already lost data.

Calendar #10 adopts the reference's existing `mycal-` namespace predicate.
Activation retires older Calendar caches, retains the current cache and every
unrelated name/content, then claims clients in the existing order. The cache
version, shell, registration, network-first fetch behavior, API exclusions,
Auth and application records remain unchanged. This prevents future collateral
deletion once the corrected worker is deployed; it does not restore prior cache
contents.

The isolated builder's exact worker blob pin changes from
`e57f67645a3a4f3f2047bff88dc2805368e8949d` to
`ba6898ffa494108562346afef7d49ba5d6a79f2a`. It still strips service-worker
registration and emits no worker. Four tests execute the actual worker source,
covering retained cache contents, repeated activation, precache/skipWaiting
ordering, online refresh, offline asset/navigation fallback and write/API
exclusions. The activation case fails on the prior source and passes with the
correction.

Local verification passed 47 original/worker tests, 36 prepared controller/cache
tests, all five existing prepared browser groups and the desktop/mobile
screenshot checks with zero horizontal overflow and page errors. Worker tests
use synthetic CacheStorage handlers. The prepared browser suite blocks workers;
these results do not qualify a deployed Home Screen PWA or physical-device update.

## Sukkiri: clear restored transient feedback

Both production and reference `load()` clear a previous visit's `notice` and
`inspectError`. The prepared DC/React runtime's `initial()` restored them from
private state, so an old success or inspection error could appear current.

Sukkiri #16 clears only those rendered transient fields during actual-runtime
initialization. It first retains the exact original snapshot in `editorLocal`,
preserving the comparison baseline for the first subsequent save. Original
storage bytes, owner proofs, pending intents, rejected history, private work and
cache capacity remain intact. The synchronous extraction harness and production
HTML/support/legacy adapter are unchanged. Fresh action feedback still appears
and expires through the existing runtime behavior.

The new actual DC/React browser case constructs a pending request after a lost
response, a retained rejected draft, private work and a confirmed Calendar cache.
It compares every localStorage value and both owners' IndexedDB records through
cold reload and A–B–A, then tests the first new save and current-notice expiry.
All 58 native tests and all ten browser groups passed locally, including prior
publication validation, capacity and real browser quota coverage.

The runtime and DOM are real; RPC transport is synthetic. The offline probe
makes that transport unavailable while the loopback shell remains served. It
does not establish offline installation of the reference PWA or hosted runtime
acceptance.

## Existing shared-contract evidence remains intact

| Concern | Existing evidence | Exact qualification boundary |
| --- | --- | --- |
| Owner changes and retained shared work | Review 1R/1R-R and R1R-CAP use exact adapters/controllers, real signed local Auth, independent Chromium contexts, Web Locks and IndexedDB | Controller/backend evidence; these fixtures do not render the complete Calendar or Sukkiri app |
| Scalar/collection reconciliation | N5A/N5R-B and Review 1R/1R-R cover atomic legacy garbage conversion, mixed representation refusal, complete collection reads, empty arrays, false values and tombstones | Preserve the stronger current prepared contracts and historical witnesses |
| Replacement and rejected-intent recovery | Candidates 30/31 and Review 1R-R cover replacement races, lost rejection responses, cold retry, fresh-UUID re-review, invalid history, valid projections and opaque fields | No reference feature requires a SQL or writer change |
| Capacity and private data | R1R-CAP covers 1024/1025 retained rows, raw/snapshot byte bounds, real Chromium quota exhaustion, cold retries and original journals/private records | Cache/controller persistence, separate from service-worker installation and a complete offline app |
| Legacy mutation closure | N9 checks signed direct CRUD, forged headers, old whole-payload writes and reviewed successor RPCs | Server boundary; Review 1R transport separately refuses non-reviewed table endpoints |
| Rendered controls | Review 2 renders Weekly Focus Wishlist and Akatsuki Location against the real disposable backend | It does not qualify Calendar's proposed alert panel or Sukkiri's full app DOM |
| Worker activation | Calendar's new exact-source handler tests | Commonplace fixtures use `serviceWorkers:'block'`; Commonplace's own worker tests are not Calendar worker evidence |
| Transient feedback on restore | Sukkiri's new actual-runtime browser case | Commonplace's controller helper does not call `preview.initial()` or include those transient fields |

Review 1R-R retains its intentional historical Calendar `268e0d8...` and Sukkiri
`133b1fc...` snapshots. Current capacity qualification retains Calendar
`543d6b8...` and Sukkiri `91d9e75...`. Those manifests pin writer/cache/adapter
bytes, excluding Calendar's worker/builder and Sukkiri's preview entry. The
selected fixes leave every pinned blob unchanged. No Commonplace test, source
pin, fixture, SQL candidate, acceptance group or workflow is changed to duplicate
the owning repositories' new regressions. Final Commonplace CI still checks the
whole retained suite, including all 196 disposable integration groups and cleanup.

## Protected references and separate feature work

| Protected PR | Exact preserved head | Disposition |
| --- | --- | --- |
| Commonplace #150 | `38ec44a76d9b4824d0b0532e8be09742a27a60cd` | No-reply/first-day server evidence and owner/clock/task regressions reconciled by C4-R-A/B; retain draft |
| Roadmap #32 | `cee46bbd4d365d35d49413b4d258c1898eaad1d7` | Actual prepared consumer/sender reconciled by C4-R-B with stronger current outcome/normalization checks; retain draft |
| Calendar #4 | `66223df4e7931225de8513a2f2931bc5d64ae692` | Cache-isolation regression corrected separately in #10; retain draft |
| Sukkiri #4 | `2da38f3cf75c4e73c986f409729797df44b9e8c8` | Prepared restore regression corrected separately in #16; retain open, non-draft state |

Calendar's notification panel, keyboard/sign-out hooks for that panel, push
reception/expiry/click handling, Done/Snooze navigation, birthday/rain settings,
subscription operations and scheduler remain separate feature/deployment work.
Their ownership, account transitions, navigation and real Android/iPad delivery
require their own review before implementation or activation. The cache fix
adds no notification handlers, subscriptions, RPCs or scheduler SQL.

Sukkiri's token styles, Forest Morning/Classic choice, manifest, service worker,
installation flow and hosting/Auth redirect setup remain separate design/PWA
proposals. Its support/legacy adapter files match current main; no uniquely
missing shared-writer contract was found. None of those proposals is adopted by
the transient-feedback correction.

## Decision and next bounded work

Accept C4-R-C's bounded reference review only after both correction PRs and this
record pass their final-head CI. Record the exact tested commits and results in
the PR descriptions, then leave manual merge to the user. A useful order is
Calendar #10 and Sukkiri #16, followed by this Commonplace record. The four
protected references remain untouched.

After those merges, C4-R-A/B/C's prepared acknowledgement and reference-regression
work is closed for development. Proceed to Review 3, then N10; carry the separate
notification/theme/PWA proposals and the stated coverage limits forward. This
does not clear G0, qualify physical devices, or authorize hosted SQL, enrollment,
installation, production caller cutover, restoration or activation.
