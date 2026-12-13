# EA-5R6B — Professional learning packages

Repository-only candidate following merged EA-5R6A. Existing hosted signup policy, account lifecycle, original owner app, personal learning records, offline packs and sealed curriculum source stay intact.

## Administrator workflow

Learning packages is an actual workspace when the gated package feature is enabled. Create a name and description, choose one of the five reviewed fictional professional contexts for each of the seven sections, and publish a version. Bulk context selection is optional; individual section overrides remain available. A new version never overwrites the earlier version or changes existing assignments. Assign a specific published version to an active or suspended registered learner in Learners. Section masks remain independently administered; assignment alone grants no access, and changing an assignment invalidates the existing learner session. Unassigned active learners receive the seeded General office v1 package only when the new feature is enabled.

The learner sees their package name and version. The server projects the selected scenario catalog and startup defaults on each authorized section response, hides the professional and workbook-context controls, preserves lesson skill selectors and recomputes inline-script CSP hashes. Section permissions are still enforced for every asset. Existing reviewed scenario identities/versions remain unchanged. Other fictional reference datasets may still exist in shared lesson-engine source; professional personalization is not a confidentiality boundary for those non-personal examples.

This phase composes the five existing reviewed templates. Custom uploaded workbooks, multiple exercise files, and solutions are EA-5R6C; arbitrary new lesson/example data, guided practice and quiz authoring are EA-5R6D. Learner records and cross-device sync are EA-5R6E. Offline is EA-5R6F.

## Hosted boundary

The default deployment does not activate packages. New routes and projected delivery are enabled only with CP_EXCEL_PACKAGES_ENABLED=true on the dedicated gateway, and only after the approved database upgrade. Missing or invalid enabled-mode package access fails closed rather than silently falling back to another package. No new projects, external storage, subscription or paid API. The catalog is bounded at 200 immutable versions.

The review-only migration builder `platform/acceptance/ea-5r6b-package-upgrade.mjs` prepares additive private tables and four narrowly scoped routines, and updates only the existing private signed RPC dispatcher after verifying its exact prior definition and owner. The public RPC entry, signing keys, existing roles and original installation scripts are unchanged. It can coexist with either EA-5R6A enrollment policy. Hosted installation and activation require separate owner approval after regression acceptance, exact target verification, recovery readiness and review of current Free/Hobby headroom.

Rollback first disables the feature flag, then restores the prior private dispatcher, preserving catalog and assignment rows for later recovery. It intentionally does not drop user-created data. No production SQL, hosted deployment or account changes were performed to prepare this branch.

## Tests

Browser regression: all fourteen lesson pages, hidden scenario controls, assigned startup context, mobile package creation/assignment and forbidden section delivery. Disposable HTTPS database: authenticated publication, immutable versions, stale revision handling, assignment without section-mask changes, invalidated learner sessions, unauthorized catalog denial, private-table access controls, preserved incumbent data and rollback. Static projection: five reviewed contexts across all seven sections and inline CSP hashes.

CI must be green before review/merge. Hosted deployment is independently gated.
