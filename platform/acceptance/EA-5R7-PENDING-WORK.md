# Commonplace — EA-5R7 continuation list

Updated 12 December 2026 (JST), after merged PR #316 and verified main
`a080081`.

## Completed repository work

| Work | Repository status |
| --- | --- |
| Step 1A simplified learner administration | Merged; preserve email preauthorization, section grants and package selection. |
| Step 2 online management integration | Merged; includes the durable Workbook Manager with preauthorized access. |
| Step 3 workbook submissions and manual review | Merged; private immutable submission files and reviews. |
| Step 3 private lesson images | Merged PR #309; version-bound attachments and authorized delivery. |
| Step 3 original worksheet persistence, original quizzes and Learner Performance | Merged [PR #310](https://github.com/Celeritas7/Commonplace/pull/310). See the [original-learning acceptance record](EA-5R7-STEP-3-ORIGINAL-LEARNING.md). |
| Step 4 offline inventory, signed download, browser storage, original and authored sync | Merged PRs #311–#315 through [PR #316](https://github.com/Celeritas7/Commonplace/pull/316). Review only; nothing hosted or activated. |

Repository completion does not imply hosted installation or activation. Review
the actual hosted predecessor before preparing any production proposal.

## Remaining sequence

1. **Review and merge [PR #310](https://github.com/Celeritas7/Commonplace/pull/310).** Require all applicable
   automated checks to pass. Preserve the exact reviewed commit and acceptance
   evidence. No automatic merging. The Vercel main and review-branch guard
   and the BAT publishing hold are in the candidate. GitHub Pages is also
   enabled and previously built from main merges; keep PR #310 on hold until
   the independent Pages publishing path is demonstrably blocked without
   disturbing the existing live site. No provider settings change in this PR.
2. **Step 4 offline integration.** Drafts #311 and #312 passed all 20
   applicable checks on exact heads `65bca69ec7e35afe72b336cfe0fb93c5a44874ec`
   and `bccde3cea5d469ad816786f74dd01ea78f747c9a` respectively. See the
   [offline inventory review](EA-5R7-STEP-4-OFFLINE-INVENTORY.md) and
   [signed v2 download review](EA-5R7-STEP-4-SIGNED-DOWNLOAD.md).
   PR #313 adds [browser offline storage and rendering](EA-5R7-STEP-4-BROWSER-DOWNLOAD.md)
   at exact head `3125f5dc8b75436e18287cbbeeb69b43e5e206d8`; its final
   browser regression check was cancelled during Chromium dependency installation.
   The targeted retry passed: all 20 checks now pass on that exact head.
   The next dependent draft adds [original worksheet and quiz synchronization](EA-5R7-STEP-4-ORIGINAL-SYNC.md),
   including a sealed native capture adapter, device journal, signed review
   sync boundary and retained conflicts. PR #314 initially failed two Node
   tests because its duplicate-meta guard matched a native JavaScript selector.
   A focused correction preserves the actual-tag and exact-hook checks.
   All fourteen original packet checks then passed. The remaining integration
   failure returned HTTP 503 at the first valid original sync. A second
   focused correction disambiguates the authorization wrapper's PL/pgSQL
   local names from access-policy columns. The test now reports bounded
   disposable database diagnostics and checks mismatched policy masks.
   The SQL correction passed all 1,153 applicable Node tests (one skip) and
   both Deno suites. Browser acceptance passed 450 of 451 tests; the native
   form submit event was suppressed by the sandbox. The third correction
   permits local form events only in verified review-only native packets,
   preserving the opaque frame and explicit CSP ban on form navigation.
   An additional browser witness checks actual form-action enforcement.
   The subsequent head passed 450/451 browser cases: native quiz and cold
   resume passed, but the dropped-socket fixture could transparently retry and
   complete all three operations during the first explicit sync. The fourth
   correction withholds a valid receipt after committing, reports the unreadable
   receipt, and explicitly verifies one request before the exact retry.
   The fourth correction passed native quiz, cold resume, exact retry and
   three-record synchronization; the remaining conflict test could reconnect
   before the second repeated save committed because the success text was
   identical. The fifth correction displays capture-in-progress status and
   requires each exact durable pending-count increment before reconnecting,
   retaining the dependent-conflict and account-isolation checks.
   PR #314 subsequently passed all 20 checks at exact head
   `9cc51a8b1a3da2a2ce946aede366f661f68cd8c9` and merged into #313,
   not main. The parent review head is `9e091c47fef91f4fda34f1bf17bf5b3d599bcc67`.
   The next dependent draft implements [authored supplemental sync](EA-5R7-STEP-4-SUPPLEMENTAL-SYNC.md).
   Fresh exact-head acceptance is required for that draft. All remain review-only. Retarget
   and requalify in order against verified main after preceding merges.
   No provider activation.
   PRs #311–#315 landed on main through PR #316 (main `a080081`).
   The next review candidate adds [original worksheet recovery and conflict
   resolution](EA-5R7-STEP-4-ORIGINAL-RECOVERY.md): a read-only signed
   recovery of the existing server revision, then an explicit device choice
   to keep the server or device copy. Resolved rows are retained and exported.
   Exact-head CI is required; no automatic merge.
   That candidate merged as PR #317 (main `118527a`). The next candidate adds
   the [consolidated integration and rollback rehearsal](EA-5R7-STEP-4-INTEGRATION-REHEARSAL.md):
   one ordered, sealed Step 4 release packet and a disposable rehearsal of
   full forward, every operation, full rollback and reinstall.
   Remaining after that: [physical-device acceptance](EA-5R7-STEP-4-DEVICE-ACCEPTANCE.md)
   on Windows, Android and iPad, run by the owner. It needs a reachable HTTPS
   review host, which needs owner approval.
   Preserve old offline packs and every existing pending record.
3. **Operational recovery and a concrete production candidate.** Inspect the
   exact hosted source and authority through read-only inspection, assemble the appropriate
   reviewed upgrade sequence, prepare targeted backup plus isolated restore
   and rollback evidence, check existing Free/Hobby capacity, and bind the
   private gateway package to the reviewed source and SQL hashes. Present the
   complete candidate before asking for any production approval.
4. **Separately approved production installation/deployment/activation.** Use
   only the existing Supabase and Vercel projects, preserve accounts and records,
   and stop on verification failure. This work remains unauthorized.
5. **Final acceptance and handover.** Qualify the original interface, assigned
   package and sections, direct approved login, workbook/submission/image
   workflows, original state and quiz history, Learner Performance, offline
   updates and recovery on Windows, Android and iPad. Confirm friend continuity
   before declaring final completion.

## Continuing constraints

Preserve the original Commonplace interface, all accounts, permissions,
learning records and pending offline work. Combine implementation and
automated acceptance in reviewable GitHub PRs, update this list after each
completed PR, and require applicable checks to pass. No automatic merging,
hosted database changes, deployment, activation, new projects or additional
expenditure without the corresponding explicit authorization.
