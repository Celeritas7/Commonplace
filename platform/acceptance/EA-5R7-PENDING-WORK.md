# Commonplace — EA-5R7 continuation list

Updated 8 December 2026 (JST), from merged PR #309 and verified main
`39d72df75b1f9b6ac44591b39f44aa8736ee8631`.

## Completed repository work

| Work | Repository status |
| --- | --- |
| Step 1A simplified learner administration | Merged; preserve email preauthorization, section grants and package selection. |
| Step 2 online management integration | Merged; includes the durable Workbook Manager with preauthorized access. |
| Step 3 workbook submissions and manual review | Merged; private immutable submission files and reviews. |
| Step 3 private lesson images | Merged PR #309; version-bound attachments and authorized delivery. |
| Step 3 original worksheet persistence, original quizzes and Learner Performance | Implemented in [PR #310](https://github.com/Celeritas7/Commonplace/pull/310); merge remains an owner action after applicable checks pass. See the [original-learning acceptance record](EA-5R7-STEP-3-ORIGINAL-LEARNING.md). |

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
2. **Step 4 offline integration.** Work begins against exact PR #310 head
   `71b6d6441529d07e0f561f112dd37981344a43a8` in a stacked draft. The
   [offline inventory review](EA-5R7-STEP-4-OFFLINE-INVENTORY.md) adds a
   signed read-only database inventory of authorized custom workbook and image
   metadata, plus a bounded expiry/material planning contract. This is a
   partial Step 4 implementation, not an issuance or activation candidate.
   Review and qualify it after #310 merges. Remaining in Step 4: signed v2
   manifest and download delivery, private offline rendering and download
   resume, pending original worksheet/quiz capture and exact receipt sync,
   renewed authorization and conflict recovery. Qualify interruptions, updates,
   account changes, expiry, revocation and device storage without erasing packs
   or pending records.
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
