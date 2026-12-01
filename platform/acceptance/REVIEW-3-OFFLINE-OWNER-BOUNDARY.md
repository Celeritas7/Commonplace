# Review 3 — offline saved-owner transition boundary

**1 December 2026 JST. Bounded preparation only.**

Commonplace #224 merged at `2214cb5c483d33abf0246f67342e2f95e996a50d`; 798 native tests, 344 browser tests,
199 real disposable groups and cleanup passed on its corrected head.
Roadmap #44 passed CI but was still open at the latest check.

The old session checks only the saved owner UUID when processing storage
events or using tickets. A lock/reopen or A-B-A can leave an old ticket valid
if the final UUID matches. A delayed offline resume also checks only UUID and
local generation. Initial different-owner Auth events previously retired the
marker without rotating its lock.

Bind verification, offline resume, render, sync and pack checks to the shared
selector generation. A verified same-owner refresh retains its generation; a
different owner or reopened selection has a new selection ID. Historical
markers remain readable. Rotate the lock for initial mismatch while allowing
only the corresponding verification to continue. Reject late work without
clearing the newer owner's selector. Preserve all owner-keyed packs, private
bytes, study records, conflict history and public shell caches.

Native regressions cover A-B-A, lock/reopen, stable refresh, initial Auth
mismatch and delayed lease resume. Actual learner workspace browser tests
exercise delayed notification and pre-notification sync with synthetic Auth
and real IndexedDB, preserving existing notes and downloaded files. Existing
cross-tab and offline tests remain. Rebuild only affected public shell hashes;
all exact-head CI and full disposable cleanup are required before merge.

This is an honest-client boundary, not atomic cross-process localStorage CAS,
encryption or immediate disconnected revocation. Older installed shell
revisions require adoption. Hosted and physical device qualification remain
holds. No hosted changes, enrollment, restoration, activation, protected
reference changes or unrelated Excel changes. Review 3 remains open; N10
follows its closure. G0 remains NO-GO.
