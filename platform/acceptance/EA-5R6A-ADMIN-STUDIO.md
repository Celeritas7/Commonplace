# EA-5R6A — Protected Excel Admin Studio redesign

Repository-only candidate based on f8faf3e0d9f7df208617844106152e4bf375f9cd. No hosted rollout is authorized.

## Delivered
- Responsive Commonplace-style Overview, Learners, Registration & settings workspaces.
- Learner status totals, email search, status filtering, collapsible account details, bulk section selection and explicit save.
- Future Learning Packages, Workbooks, Lessons, Assessments, Performance and Offline Packages cards are explicitly marked planned. No simulated management actions or unrelated application access.
- Existing authenticated snapshot, revision-checked mutation, readback and fail-closed visibility/offline controls retained.
- Legacy signup-window workflow remains functional against the existing hosted schema. The new individual-email workflow is shown only when the authenticated server snapshot explicitly reports registration_mode=email-approval.

## Individual-email policy candidate
- Existing 24-hour individual approval, withdrawal/renewal, verified Google identity, administrator registration and separate section activation remain required.
- Approved learners can sign in within their individual approval period without a global signup window.
- Revocation still invalidates access. A fresh approval is an explicit revision-checked action on a revoked row, preserves its original subject and audit history, resets approval verification and last sign-in, clears any remaining sessions and section grants, and requires another verified sign-in and explicit activation. It is not restoration of previous access.
- Existing active learners and other applications are not changed.

## Review and rollout boundary
The review-only builder in platform/acceptance/ea-5r6a-registration-upgrade.mjs derives forward and rollback packets from the existing byte-pinned fixture definitions. It changes only four functions in the existing private schema and closes the retired global window. The original sealed installer, routing, public bridge, role grants, curriculum, and owner application remain unchanged. The candidate checks expected routine bodies and ownership before replacing them and refuses concurrent private table activity. It does not execute SQL or connect to a database.

Browser tests use synthetic responses. Database acceptance uses an owned disposable PGlite database and the actual restricted boundary. CI must pass before considering rollout. A separately authorized hosted review must verify exact installed definitions, owner/ACL preservation and recovery readiness. If approved, release the backward-compatible gateway first, confirm its existing-mode behavior, and only then apply the approved migration during a quiet registration/admin window. Verify new-mode readback and approved lifecycle using consented accounts. No hosted operations are implied by merging this PR.

Rollback restores the previous registration routine bodies with the global window closed. It preserves account identities, current permissions, audit events and legitimate lifecycle changes made after upgrade; it does not silently undo an administrator-approved registration or activation. Do not roll back the gateway to an old snapshot validator while the upgraded database reports the new policy.

## Remaining roadmap
EA-5R6B professional packages; EA-5R6C workbook manager; EA-5R6D content editor; EA-5R6E persistent records/performance; EA-5R6F offline learning; EA-5R7 handover. Existing friend access can continue independently of this development branch. No additional project or paid service.
