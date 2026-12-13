# R4-2E — resumable multi-set backup and explicit personal recovery review

Base 1f3c52ce6ee6c1fb175bc1ca316402794cfc2b00. PR #271 corrected head ae366f0e3344a17fbf164cd7a8279a0396bea5a8 merged; 22 exact-head checks and Vercel status succeeded.

## Export

The existing loopback F1 review can create a fixed captured inventory, plan reproducible sets, prepare one set at a time, and regenerate the same manifest/part names and bytes after reopening the capture. The plan walks immutable paged captured rows, retains only bounded range descriptors, binds deterministic versioned export IDs to scope/capture/ranges, and includes captured empty streams exactly once. Every part and manifest retains the existing v2 framing and hash validation. Standard sets contain up to 2,000 logical rows; an optional smaller 100-row setting is for portability. Keep the capture ID and same size setting, save all manifests and parts, and never mix alternative plans. The UI never asserts that browser downloads completed. Encoded per-set target 32 MiB; a single original up to the existing 32 MiB raw record bound may require its own larger set, with a 56 MiB link-byte ceiling. The existing 128-set recovery and 512 MiB capture bounds still apply; smaller plans that exceed the set count fail without deleting or truncating the capture. A capture on the old installation can be regenerated only where its original data remains available.

## Recovery and explicit copy

The existing recovery interface stages all selected original files and continues semantic validation/promotion. A completed or already prepared isolated recovery workspace can be reopened by source installation and capture IDs without downloading or importing its files again. The source journal is read through verified recovered receipts and its captured identity index, not rewritten into the current journal. A separate curriculum projection shows eligible original guided, independent and quiz results, with collisions and unsupported evidence excluded. The current installation's totals are not added to the recovered totals; no inferred cross-capture equivalence. Original source scope and attempt IDs remain intact.

Compare each recovered draft/resume checkpoint with the exact destination slot, including its selection, state, revision and time. Confirm an explicit copy only to a vacant slot. Compare again immediately before commit, bind the decision digest to both scopes and the recovered receipt, and enforce destination CAS. Different saved work cannot be overwritten; identical contents need no copy. A copy becomes a new local checkpoint; the original is still available with its provenance in the isolated workspace. No automatic change to current editor contents, no promotion of historical attempts into a new scope, and no central-account adoption or delivery. F1 drafts and exact resume selections are eligible; other controller drafts remain inert alternatives pending their restore validation. Active copy does not yet carry a durable origin pointer into a subsequent local export; the isolated workspace retains the original. Keep its source files. This deliberately does not claim merged lifetime history, automatic restoration of a different active draft, or complete live-app recovery.

## Qualification

    node --test platform/tests/excel-personal-export-plan.test.mjs
    cd platform
    npx playwright test tests/browser/excel-personal-f1-review.spec.mjs

New tests cover deterministic split-set coverage, large records and missing ranges; actual Chromium export/reopen/replay/isolated projection and explicit replacement-installation draft copy. Exact final-head CI remains required.

Remaining R4-2 gates: real personal scope policy and legacy source capture/adoption, controller-specific draft restoration, integration into the released learning pages and offline inventory, preserved rollback reader, and actual learner-flow acceptance. No released page/controller, installed pack, old U8 database, workbook, hosted data, account, permission, or production activation is changed here.
