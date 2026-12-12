# EA-5R7 Step 4 — browser offline storage and rendering

Dependent draft from exact #312 head
`bccde3cea5d469ad816786f74dd01ea78f747c9a` (20/20 GitHub checks passed).
Keep #310–#312 and this candidate in draft until earlier merge and
deployment protection requirements are satisfied. Requalify against main
in order. This is a synthetic browser review, not an authorized release.

## Browser behavior

The existing lesson interface is retained. In the explicitly configured
review gateway only, the original learner launcher links to a separate
`/saved-study-v2/` shell with Study offline / Resume download, Pause,
Check permission and updates, Lock, total verified bytes and items, remaining
size, access expiry and Ready offline. The separate service worker caches
only hash-pinned public shell assets; it never caches private HTTP responses.
A cold reopen uses the cached shell. All private lesson/workbook/image bytes
are stored in an independent v2 IndexedDB, by owner and SHA-256. No migration,
cleanup or mutation of v1, owner packs or original-learning pending records.

The browser verifies the exact P-256 outer manifest, lease, every item
proof, complete authorized lesson list, material metadata and pack length.
Completed items are committed only after exact length/hash verification and
a transaction that checks selection generation, signed lease and clock.
A partial transfer restarts at the item boundary. Completed verified bytes
are reused after reauthorization; changed hashes are downloaded again.
After the final item, obtain a fresh manifest before permitting offline
opening. A changed assignment leaves a partial pack rather than marking
stale files ready. A proposed 96 MiB logical retained byte ceiling across
v2 owners and versions refuses new storage without deleting old bytes.
The existing 24 MiB current pack and 2 MiB item ceilings remain; actual
browser quota and physical Free/Hobby capacity require qualification.

Online renewal, explicit lock, auth form submission and account entry
retire the selection generation without erasing files. An in-flight write
cannot commit to a retired generation. A separate tab observes selection
changes and closes its reader. Offline open requires an explicit action,
valid lease, all verified bytes and controlled shell; expiry and detected
clock rollback refuse access. Reconnect rechecks authorization. Offline
lease enforcement is an honest-client boundary, not DRM or remote recall.

The worker issues a bounded, short-lived single-use frame grant for the
selected exact lesson. It reads the verified packet, projects matching signed
version-bound raster attachments into the corresponding content card using
data URIs and escaped metadata, rechecks selection, and serves a response
with opaque-origin CSP sandbox, original script hashes and no network
connect capability. No private top-level or network fallback. The parent
shell offers only currently selected assigned workbook versions and
released file kinds, with hash-checked Blob downloads. Original generated
workbook behavior remains in the frame. The review has no offline original
worksheet persistence, quiz-attempt capture or authored-progress sync yet;
existing records are untouched. Physical iPad download behavior and PWA
acceptance remain required.

## Acceptance and next work

Review browser fixture uses loopback, synthetic content, a disposable
signing key and the same plan/proof contracts; the preceding #312 tests
qualify the actual signed server routes and private SQL reads. Test actual
service worker cold offline reopening, interruption/retry, verified-byte
reuse, images, workbook download, lock/expiry, account change, invalid
signatures and old-store preservation. Production never registers the
new shell or runtime. No database migration, hosted deployment, activation
or expenditure.

Next: capture original worksheet and quiz commands (plus authored study
events) from the opaque frame and persist exact pending operations outside
it; synchronize after fresh same-owner authorization, use server grading
and compare-and-swap revisions, retain unresolved conflicts and recovery
exports. Complete disposable/browser regression, operational recovery,
capacity and physical-device acceptance before requesting production approval.
