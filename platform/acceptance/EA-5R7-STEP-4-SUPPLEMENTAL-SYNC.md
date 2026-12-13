# EA-5R7 Step 4 — authored supplemental offline progress (review only)

Depends on PR #314, merged into the #313 review branch, not main.

- Explicit device-side reading, material completion and authored quiz responses; the existing original native journal is separate and unchanged.
- Review flags are disabled by default. Signed lesson packet proof binds the same account, package version, released section and exact packet bytes; current authorization and version applicability are rechecked on reconnection.
- No answer key or locally accepted grade. The disposable SQL wrapper reuses the existing performance ledger and server grading, with exact event identity on retry. It does not create a new table or grant direct access.
- Separate bounded account-scoped metadata outbox, generation-fenced capture and receipt application; confirmed, pending and conflict rows are retained. Explicit export excludes signed ticket/proof. A changed packet is a conflict; no silent migration to a different release. An interrupted or unreadable response leaves the exact event pending.
- Forward and rollback use exact predecessor dispatcher source/authority guards. Rollback removes only the review operation; it never deletes learning history or device records.
- Tests cover the contract, authorized disposable database delivery, invalid guesses/grade injection, owner and policy checks, changed packets, exact retry, rollback and browser capture/cold resume/recovery retention. CI must pass on the exact review head. Physical-device acceptance and explicit native worksheet conflict resolution remain separate.
- No production installation, merge to main, provider settings, deployment or activation. Vercel branch deployment is explicitly disabled; the existing independent Pages hold remains.

## Initial CI correction

The first exact head passed the disposable inventory/sync/rollback integration and 1,151 of 1,156 Node checks (one skip). Four failures shared an omitted static validation dependency in the sealed review/hosted gateway package. Include only the pure contract in the explicit package allowlist; keep review-only SQL and sync runtime excluded. Verify the hosted route returns 404 without transport calls. Fresh exact-head CI is required, including browser tests that were skipped after the Node failure.

The second head resolved all four missing-module failures, including the hosted route-denial regression. It passed 1,152 of 1,156 Node checks (one skip); three legacy exact inventory counts still expected 40 direct/41 HTTPS files rather than the new 41/42. Update those three explicit counts, require the newly allowlisted file, preserve all individual hash and exclusion checks, and independently import the sealed pure validator. Full CI including browser remains required.
