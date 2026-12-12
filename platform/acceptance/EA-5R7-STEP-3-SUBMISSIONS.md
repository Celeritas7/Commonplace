# EA-5R7 Step 3 — workbook submission and manual review candidate

This is the first implementation of Step 3, not closure of all Step 3 requirements. It is repository-only and must not be installed or activated without separate owner approval.

## Implemented workflow
- An authorized learner opens Assigned workbooks → Submit workbooks and view manual reviews, downloads an assigned practice workbook and submits a completed XLSX against the exact published version.
- The gateway validates the workbook using the existing attachment inspector. It derives learner identity from the bound session, rechecks current package, section and assignment in the same database transaction, stores the immutable uploaded bytes and records the original practice SHA-256.
- A UUID identifies the operation. An exact retry returns the same submission; changed bytes/identity for that operation are refused. A revised workbook is a separate retained submission.
- Admin Studio → Workbook Manager → Learner workbook submissions: search, download exact submitted bytes, inspect manually, save Accepted or Revision requested with optional feedback. One immutable review per submission; later corrections are new learner submissions. No review changes automatically graded quiz scores.
- Own submission history is visible only to an authenticated learner with current access to its section/package, even if that version has since been archived or unassigned. Submission creation requires a current published assignment. The administrator retains review access across learner lifecycle changes.
- Retain submitted files and reviews after suspension, revocation, package change or rollback. Never erase earlier records to make room.

## Guarded upgrade and provisional capacity
The exact Step 2 preauthorized online dispatcher is the predecessor. The review-only staging profile `online submissions` adds two private tables, narrow owner-only routines and two fixed signed operations. Existing access policy, content, workbook and performance records are unchanged. No direct browser grants or new external storage. The Node adapter and signed transport allow larger envelopes only for exact binary upload routes. Default gateway deployment keeps submissions disabled; enabling requires existing Workbook Manager activation plus `CP_EXCEL_SUBMISSIONS_ENABLED=true` and `CP_EXCEL_SUBMISSION_CAPACITY_APPROVED=true`. The provisional new limits are 2 MiB/file, 8 MiB total retained submission bytes, 100 submission records, in addition to (not a change to) the earlier 16 MiB workbook catalog proposal. These require explicit approval and current Free-plan capacity verification. No automatic deletion. Reject if limits are reached.

Rollback: disable submissions before restoring the exact Step 2 dispatcher. Preserve both private submission tables, bytes and review records. Do not rerun CREATE against retained catalogs. Use a separately reviewed retained-catalog path. All hosted changes and staging/activation remain unauthorized here.

## Acceptance and remaining Step 3 work
Signed disposable database acceptance and browser acceptance are required, together with the existing regression suite. Production tests require consented accounts and separate approval. Private lesson images were subsequently merged in PR #309. Persistent original worksheet state, original lesson quizzes and their performance integration are implemented in the [original-learning review candidate](EA-5R7-STEP-3-ORIGINAL-LEARNING.md). The current [pending-work list](EA-5R7-PENDING-WORK.md) tracks review, offline integration and production gates. Offline inclusion of custom workbooks and preservation of pending records during offline material updates remain Step 3/4 integration work. No new numbered phase is introduced.
