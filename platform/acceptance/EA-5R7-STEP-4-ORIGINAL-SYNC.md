# EA-5R7 Step 4 — original offline worksheet and quiz synchronization

Dependent review candidate against PR #313 exact head
`3125f5dc8b75436e18287cbbeeb69b43e5e206d8`. At preparation the predecessor
had 19/20 checks passing. The final job was cancelled during Chromium
system dependency installation before browser assertions. The targeted retry
subsequently passed; #313 has all 20 checks passing on its unchanged head.
Do not merge until the predecessor is fully qualified, prior merge/deployment
holds are resolved, and this candidate passes its own exact-head acceptance.
No hosted installation, provider changes or activation.

## Native lesson capture

An explicit review-only originalSync flag seals a new packet format using
the existing native controller hooks and the pinned reconstruction helpers
already reviewed in Step 3. The original lesson source files remain unchanged.
The exact assigned scenario/page revision and inert per-target checkpoint
metadata are signed with the packet hash. Only question choice counts are
included in the capture catalog, never private grading keys. The existing
native quiz UI and ordinary practice feedback remain; no practice task or
worksheet save is treated as a quiz attempt. The online import hook is
replaced in the offline packet by the native offline bridge, not a network
request. The original v1 and previous v2 packet behavior is preserved when the
review flag is off.

In the opaque-origin frame, Save captures the controller's current worksheet.
Load and Resume require explicit replacement confirmation and refuse to
overwrite inputs changed during the read. Original quiz checks queue exact
answers; the account score remains pending until server grading. The frame
uses a narrow postMessage bridge; it receives neither cookies, capability
keys, signed leases nor direct access to the device database. The parent
accepts messages only from the current sandboxed lesson and generation.

## Device journal

The v2 metadata store retains original operations under a distinct owner and
operation ID namespace, without opening, migrating or deleting older stores.
A single transaction checks the current signed selection and freezes the
exact operation with its original lease, item proof and worksheet checkpoint.
Local storage confirmation is distinct from a server receipt. The journal
allows 100 unresolved and 2,000 total retained operations, subject to a 16 MiB
logical retention bound; existing rows are never pruned automatically.
Checkpoint input has the existing 32 KiB canonical bound, with additional
conservative envelope and browser capacity checks.

Each exact target starts with expected server revision zero unless a prior
local operation establishes the next revision. Subsequent device saves are
chained to the predecessor; synchronization will not send a dependent write
until the predecessor is confirmed. A preexisting server worksheet or a
concurrent device may produce a conflict. This candidate deliberately does
not assume or rebase to the current server revision. The native local copy
remains restorable, and retained original rows can be exported for the current
verified owner. Export is not an import or automatic conflict resolution
mechanism. Retrieval of the existing server checkpoint and explicit
conflict resolution remain a separate part of Step 4.

## Synchronization boundary

The review-only route accepts only original save and quiz operations. Signed
lease and item proof bind the previous owner, package and exact lesson bytes.
The gateway independently rechecks the current learner, assigned scenario,
section, expiry and exact page revision before forwarding. Expired leases
are evidence of a previously issued lesson, not proof of the time an action
occurred, and cannot authorize opening or downloading. Pending commands may
synchronize after reconnect only when the same owner has current approved
access and the signed lesson still matches. Changed lessons are retained
conflicts; there is no silent migration of targets.

The guarded successor to the reviewed inventory dispatcher repeats current
access and expiry under the member lock in the same transaction as the
existing original record writer. Existing operation-ID deduplication, exact
receipt checks, worksheet compare-and-swap and native server grading are
reused. No new table or role is created; the narrow wrapper has no direct
client execute grants. Inverse restores the exact prior dispatcher and removes
only the new wrapper, preserving every committed record. The hosted transport,
gateway and operational release assembler remain disabled for this operation.

Browser synchronization is explicit and renews authorization first. It
acknowledges a row only after a matching saved/duplicate receipt and current
generation verification; lost or denied responses retain exact pending work.
An explicit revision conflict remains in recovery and blocks dependent saves.
Other accounts and packages cannot adopt or send the previous journal. No
caller-supplied score or authoritative offline timestamp is accepted.

## Acceptance and outstanding work

The candidate includes all-fourteen-packet structural tests, actual signed
disposable PostgreSQL successor/rollback tests for worksheet and quiz
receipts, expiry, cross-owner denial and duplicate/conflict behavior, and
browser acceptance of native formula capture, cold resume, lost-response
retry and dependent conflict retention. Exact-head CI is required; these
are test implementations, not a claim of passed tests or deployed features.

Remaining: authored supplemental learning outbox, explicit server/local
worksheet recovery and conflict resolution (including preexisting online
revisions), combined offline regression and device acceptance. Review
actual capacity, recovery/rollback and complete concrete production
proposal before separate approval. No paid service, deployment, activation,
or hosted database change.

## Correction to the first #314 candidate

The initial Node suite passed 1,150 tests, failed two and skipped one. Both
failures came from the packet projection rejecting the native JavaScript
selector `meta[name="cp-ea-original-revision"]` as though it were already an
HTML metadata tag. Inspect the actual markup outside scripts instead, still
require exactly one reviewed import in an inline controller, reject preexisting
revision tags and malformed/duplicate hooks, and insert the reviewed bridge
without replacement-string interpretation. Add a focused regression; keep
the complete fourteen-page and signed disposable acceptance cases. No test
is removed or downgraded. All corrected exact-head checks remain required.

## Correction to the second #314 candidate

On head `8dceb719cf15de16101bd5c71702f5f1f1dce87b`, all fourteen native
packet tests and the focused projection regression passed. The Node suite
reported 1,152 passes, one failure and one skip. The remaining failure was
HTTP 503 for the valid signed quiz operation at the first original sync.
Static review identified the ambiguous PL/pgSQL local variable `mask` in
`p.mask=mask`, where the access-policy table also defines that column.
Use `allowed_mask` and `target_member` locals, preserving the exact scope,
policy equality, expiry, lock, receipt and deduplication conditions. Do not
change the PostgreSQL variable-conflict setting. Add fixture-only bounded
error diagnostics and a deliberately mismatched policy-mask denial witness,
including preservation of the existing ledger. All original integration
assertions remain. This is a source-based correction; the disposable SQL
execution and full browser acceptance must still pass on the corrected head.

## Correction to the third #314 candidate

Exact head `eba113d47b92645437550f642cc40f4fcdb5e27c` passed 1,153 Node
tests (zero failures, one skip), and both Deno suites (3 and 6 passes).
The browser suite passed 450 of 451 tests. The native formula quiz's Check
answer button did not reach its handler: the sandboxed-forms flag suppresses
native submit events even when the controller cancels navigation. Permit
local form events only in the explicitly enabled, verified schema-2 native
packet. Preserve `form-action 'none'`, `connect-src 'none'`, opaque origin,
script hashes and the existing parent/owner/generation validation; legacy
packet policy remains unchanged. Add a real-browser witness that a direct
form submission triggers a form-action violation and cannot access the parent,
while the existing quiz assertion continues to require an exact pending
record. Full corrected-head browser and regression checks remain required.

## Correction to the fourth #314 candidate

The next exact head `01073421bf9164df8e33d6d7beff02fe8c99c5c8` again passed 450 of 451 browser cases.
The native quiz now queues successfully and the cold-resume assertions pass.
The remaining failure occurs after reconnection: the test expects three
pending operations after a dropped receipt, but Chromium completes all three.
The fixture destroyed the socket before response headers; transparent HTTP
transport retries can turn the same explicit synchronization into a successful
duplicate request. Instead, commit the first operation before returning a
complete HTTP 200 envelope with deliberately incomplete JSON, withholding the
receipt without triggering a transport-level retry.

The client explicitly reports an unreadable receipt and retains pending
operations. The browser case must witness exactly one command and one committed
server record after the first explicit sync, all three device operations still
pending, then the same frozen command on the next explicit sync, three
synchronized records, and no duplicate record. Existing authorization,
dependency/conflict, form CSP and owner-isolation assertions remain unchanged.
Node syntax checks and a local loopback HTTP receipt-decoding harness passed.
Full corrected-head browser and CI acceptance remain required.

## Correction to the fifth #314 candidate

Exact head `d94b1a9b1805306f14143afaf56c7a81d7958cfd` passed 1,153 Node tests (one skip), both Deno
suites and 450/451 browser cases. The native quiz, cold resume, unreadable
receipt, exact retry, and all three synchronized records were witnessed.
The remaining browser failure reported one new conflict and zero held rows
instead of the required one conflict and one dependent pending row. The
fixture's repeated worksheet saves waited on identical success text, which
could still describe the previous operation when reconnect closed the frame.
Show an in-progress status before awaiting each worksheet/quiz capture. The
browser fixture now waits for the exact durable journal increment after each
save and the enabled save control, before changing inputs or reconnecting.
Preserve the conflict/held and owner-isolation assertions and additionally
require the exact first conflicting formula and expected revision. No change
to capture eligibility, ledger, scope or dependency semantics. Exact-head
CI remains required.
