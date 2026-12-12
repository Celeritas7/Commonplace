# EA-5R7 Step 3 — original worksheets, quizzes and performance

Repository candidate after merged PR #309, main
`39d72df75b1f9b6ac44591b39f44aa8736ee8631`. This is an implementation and
automated acceptance candidate. Hosted installation, deployment, activation,
new projects and additional expenditure are not authorized.

## Reused implementation

The merged personal-study R4 series, including PR #288, already supplies
source-checked controller overlays and native worksheet reconstruction for all
14 lesson pages and 15 controller families. This candidate reuses those
transforms and pure checkpoint validators. It keeps the original lesson files,
interface, practice grading, worksheet controls and session history intact.

Open PRs #289 and #291 were inspected for central journal, conflict and retry
patterns. They target the older assigned-workspace identity and transport and
are not merged into this candidate. The EA-5R6E restricted performance boundary
from PR #303 remains the authority for existing authored-content records. The
EA-5R6F offline store from PR #304 is retained independently.

The generated learner controllers load an authenticated bridge only when the
original-learning feature is explicitly enabled. They do not activate the
personal device identity, personal companion journal or personal-package UI.
Section permissions continue to control the original asset routes. Embedded
checkpoint metadata is restricted to the current page and assigned scenario;
private grading keys are not added to the browser module.

## Learner behavior

- Use the original worksheets, practice buttons and quiz controls.
- Save a worksheet and its current place explicitly. Reloading does not
  automatically replace editor inputs. Loading a saved worksheet requires an
  explicit choice and checks that the live editor has not changed during the
  read. The native controller reconstructs the saved state before applying it.
- A newer worksheet revision in another tab causes a conflict. The current
  inputs and frozen pending save remain available for recovery; no record is
  silently overwritten.
- The original quiz check/submit action records an immutable attempt against
  the exact lesson, source revision, package version, scenario and mode. Merely
  opening a lesson, choosing an answer or restoring a worksheet creates no
  attempt. Native form requirements remain intact. The Query quiz retains its
  existing treatment of unanswered items as incorrect.
- Pending requests are durably frozen before transmission in a new account and
  package scoped IndexedDB store. Retry uses the original operation ID and
  exact payload. A lost response cannot create a second receipt. A different
  account or package cannot adopt the old pending work. Existing personal and
  restricted offline stores are never cleared or migrated.

The new device journal retains at most 100 pending or archived recovery entries
across its account/package scopes. Reaching that limit refuses another freeze
without deleting earlier entries. A confirmed active pending entry is removed
only after its exact receipt is verified; archived recovery entries are not
automatically pruned.

This candidate saves the original lesson quizzes and worksheet state. Native
practice task grades and guided completions retain their existing behavior;
they are not mislabeled as new server-graded quiz attempts.

## Records and Learner Performance

Two new private tables hold the reviewed original target catalog and immutable
worksheet/quiz receipts. Identity comes from the existing bound learner session
inside the signed database operation. The expected learner/package scope in a
frozen request must match that identity. Current section and assigned scenario
checks apply to every load, save and new attempt.

Worksheet saves append a revision with an expected-current-revision check.
Exact operation retries return the original receipt; a changed payload with
the same operation ID is rejected. Quizzes are graded in PostgreSQL against
the reviewed original question keys. The browser cannot supply scores.

The existing Learner Performance workspace adds original worksheet and quiz
history with separate counts and latest quiz results. Learners see their
current authorized package/sections; administrators can review the selected
learner's retained package history. The original-record export includes full
worksheet snapshots and quiz receipts, read through bounded pages and exact
receipt requests. Existing authored-content exports and backup comparison
retain their v1 contract. The original export is a separate read-only recovery
format; this candidate adds no import or automatic restore path. Imports cannot
create grades.

## Review-only upgrade and rollback

The exact successor profile is `images -> original-learning`. It verifies the
preceding private dispatcher definition and authority, installs the private
catalog and ledger, and adds narrow signed operations. It does not rewrite
accounts, permissions, packages, existing authored records, submissions,
images, original source files or offline work.

Activation requires the complete reviewed image profile (packages, content,
performance, workbooks, submissions and images, including their capacity
approvals), plus
`CP_EXCEL_ORIGINAL_LEARNING_ENABLED=true` and
`CP_EXCEL_ORIGINAL_CAPACITY_APPROVED=true`, and a private package built with the
matching original-learning source overlay. Both flags remain absent/false by
default. Combining this candidate with offline issuance is refused until the
separate Step 4 integration is reviewed.

Provisional additional limits are the reused 32 KiB canonical checkpoint
bound, a 300 KiB maximum transport envelope on the exact worksheet route,
2,000 original receipts per learner, 10,000 total original receipts and 16 MiB
retained command/checkpoint bytes. This is logical accounting of the stored
command and duplicated worksheet checkpoint JSON, not a bound on physical
PostgreSQL storage. Catalog, indexes, receipt columns and database overhead
require additional headroom. The broader database checkpoint ceiling is
defense in depth; it does not widen the 32 KiB native validation contract.
Limits reject new writes without pruning or truncating previous work. Current
Free/Hobby headroom and explicit capacity approval remain production gates.

Rollback first disables the new feature and restores the prior compatible
gateway, then restores the exact image-profile dispatcher. Both new tables,
all snapshots and all attempts remain retained. Re-enabling a retained catalog
needs a reviewed reactivation candidate; do not rerun initial CREATE blindly.

The root Vercel configuration explicitly disables Git-triggered deployments
for both `main` and the exact review branch. Unrelated branch behavior remains
at the provider default. The BAT manifest workflow still generates and tests
the manifest, but both its commit/push and explicit Pages rebuild request are
blocked during the hold. The acceptance test checks the actual root config,
the shared fail-closed predicate and both publishing-step conditions.
This follows the [Vercel Git configuration](https://vercel.com/docs/project-configuration/git-configuration).

**Separate GitHub Pages merge hold:** the repository has Pages enabled, and
the #309 main merge triggered both a dynamic Pages deployment and the BAT
workflow's additional Pages rebuild. The repository-level Vercel setting does
not control the built-in branch-based Pages publisher. The BAT fix removes the
explicit rebuild path for this candidate, but cannot stop GitHub's independent
publisher. Do not merge under the no-deployment instruction until the owner
has an independently verified Pages publishing hold that preserves the current
site. No change to provider settings, live aliases or current deployments is
authorized by this candidate. The C++ and Web Studio manifest publishing
workflows are path-filtered and not triggered by this candidate; any future
changes to their paths need the same release-boundary review.

Future explicit production release requires a separately approved candidate;
manual deployment is not authorized by this configuration. Do not restore
automatic main publication without separate approval.

## Acceptance and remaining work

Require source/pin and contract acceptance, signed disposable PostgreSQL
acceptance, actual generated lesson browser workflows, private package loading,
request limits and all applicable repository checks. Passing these is not a
claim of physical-device or hosted acceptance.

The maintained continuation list is [EA-5R7 pending work](EA-5R7-PENDING-WORK.md).
Custom workbook/image offline inclusion and pending-record-safe material
updates remain Step 3/4 integration work. Hosted recovery, exact production
candidate review, activation approval and physical Windows/Android/iPad
acceptance remain outstanding.
