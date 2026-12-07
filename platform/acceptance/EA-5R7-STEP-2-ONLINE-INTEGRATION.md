# EA-5R7 Step 2 — Online management on simplified learner access

Repository-only release candidate. Production remains at the existing authorized deployment until the owner approves an exact staged package. Step 1A must be installed and authenticated acceptance completed before this Step 2 path is used. No additional service, subscription, direct database exposure, or hosted write is authorized.

## Reviewed upgrade
- Use the existing staging command with `preauthorized online`. The exact Step 1A admission and administrator snapshot definitions, authority and dispatcher predecessor must match. The builder composes the reviewed content, performance and durable workbook SQL in one transaction. Existing package-only/legacy fixture paths remain available for historical qualification; do not use them on an installed Step 1A profile.
- Keep package, content, performance and workbook permissions on the existing signed private gateway. Step 1A email grants, identity, expiration, history and retired-route denial remain intact. Installation does not rewrite existing members, grants, assignments, sessions or personal records.
- Workbook assignment now supports a preauthorized learner before first sign-in and a suspended learner with an explicit retained section mask. The selected package/version and section must match in the same authorized transaction. Expired or revoked learners, legacy unapproved pending accounts and legacy suspended accounts with no retained grant cannot receive a new assignment. Existing assignments remain retained; an administrator can remove them, and delivery always checks current authorization.
- Existing learning content and authored quiz grading remain package/section scoped. Admin history includes previously bound learners even while reauthorization awaits sign-in. Authored material, immutable published workbook versions and records are not deleted when permission changes.
- Offline issuance and sync routines are NOT installed by the new Step 2 path. The offline feature flag remains false. Step 4 must compose its dispatcher from this Step 2 profile, cap any offline lease at the approved account expiry, and qualify pending-record synchronization before activation.

## Capacity and approval boundary
Retain the previous **provisional**, unapproved limits: 2 MiB/file, 16 MiB total retained XLSX bytes, 100 retained workbook versions, 500 current assignments. Content and performance retain their existing bounded catalogs and event limits. The staged manifest records the workbook limits and `offlineInstalled:false`. Do not set the hosted workbook capacity approval flag until the owner expressly approves these limits and current Free/Hobby headroom has been checked. Generated workbook templates reuse the existing 80 reviewed files. No change to file size or retention limits, no automatic pruning, no new external API or storage resource.

## Acceptance
The disposable integration test applies the exact Step 1A migration and Step 2 upgrade through the existing private schemas, uses the signed HTTPS bridge and real workbook runtime with synthetic users, and verifies existing member/grant/session preservation, automatic sign-in, pre-sign-in assignment, wrong-section/package/identity refusal, private quiz keys, server-graded results, exact file integrity, solution release, suspension, restoration, expiration, ACLs and preservation after rollback. The browser test checks combined Admin Studio navigation and correct assignment/performance learner selection. Existing independent content, workbook, performance, authentication and offline suites remain required. These are source-level/disposable tests, not production acceptance.

## Recovery
After installation, disable online-management gateway flags before applying the guarded rollback. It restores the exact Step 1A dispatcher, **not** the old 24-hour email approval policy, and retains all online catalogs, workbook bytes, assignments and learner records. It does not roll back any Step 1A access changes. Re-enabling retained catalogs requires an independently reviewed retained-catalog path; do not rerun the CREATE packet over retained tables.

## Pending gates
- Step 1A production activation and authenticated acceptance.
- Explicit workbook capacity approval, current free-tier headroom, exact hosted definition and authority checks, targeted recovery evidence, reviewed staged package, separate production authorization.
- Physical Windows/Android/iPad acceptance of all enabled workspaces and learner access. Step 3 submissions, images and original assessment/worksheet persistence remain pending; Step 4 offline remains disabled.
