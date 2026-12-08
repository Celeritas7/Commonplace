# EA-5R7 Step 4 — authorized offline material inventory

Partial review candidate based on the exact deployment-guard correction in
PR #310, `71b6d6441529d07e0f561f112dd37981344a43a8`. This is a stacked
draft, not a new numbered phase or a production candidate. Do not merge until
#310 is merged, the target is reviewed against current main, the deployment
hold is verified, and all applicable checks pass.

## Reuse and changes

The EA-5R6F offline PWA already has a signed v1 manifest, lesson hash
verification, resumable downloads, isolated IndexedDB, an authored-progress
outbox and current authorization checks on sync. Preserve that path and the
existing owner packs. The old offline SQL is composed from the pre-Step-1A
registration predecessor; do not install it against the current image/original
learning profile. The original-learning successor remains the authority for
original worksheet checkpoints and server-graded quiz receipts.

This component adds a review-only, read-only inventory operation to the exact
original-learning dispatcher. It derives identity and current mask/package
from the existing bound learner session and member lock; rechecks both
incumbent approval expiry and explicit Step 1A policy where present; reads all
published authorized content, assigned workbooks and released solutions,
and non-retired version-bound images in one statement snapshot. It returns
only safe learner content and file metadata, never binary bytes, private
answer keys or other learners' assignments. No new table, role or browser
grant. The existing signed review transport and store are extended; the
hosted transport refuses this new operation and the hosted store has no
method for it. The review-only packet is not registered with the operational
release assembler. The inverse restores the exact predecessor dispatcher
and removes only the new read-only function.

The material planning module validates the existing learner content, package
and raster metadata contracts and the workbook metadata returned by the
current authorized list operation. It demands a complete exact lesson-packet
inventory for the current section mask, rejects duplicates and foreign content,
caps the existing 24 MiB total including private material, and calculates the
earlier of configured lease length and approved access expiry. Canonical
inventory SHA-256 binds the exact owner, package version, approval expiry,
content revisions and metadata. A fresh inventory plus exact byte count,
SHA-256 and matching metadata are required when checking a planned file.
The plan is **unsigned**, internal and not accepted as offline permission.
No saved pack, pending event, worksheet record or learner data is modified.

## Remaining integration within Step 4

- A dependent [signed v2 download review](EA-5R7-STEP-4-SIGNED-DOWNLOAD.md)
  composes the manifest and current-authorized delivery. It remains review-only
  and preserves v1 recovery and original file controls.
- Use the plan to download/resume workbook and image bytes, hash-verify them
  before ready, render images inside the opaque sandbox, and serve only
  current authorized offline files. Keep owner-scoped cached bytes and frozen
  pending work through account, package and revision changes.
- Implement sandbox-to-outbox original worksheet/quiz capture and exact
  receipt synchronization, including server grading, stale-save conflict
  recovery, capacity and acknowledgement checks.
- Qualify actual browser interruption/reopen/update, revocation, access
  expiry and account transitions on disposable fixtures; retain all legacy
  regressions. Physical device and current provider capacity checks follow.
- Only the complete reviewed integration may be assembled as a concrete
  production proposal, with separate approval and recovery rehearsal.

No offline issuance, hosted schema change, deployment, activation, new
project or additional expenditure is authorized by this component.
