# EA-5R7 Step 1A — Simplified learner administration

Repository-only candidate for the installed package-only profile. No hosted action, production deployment or new service is authorized.

## Workflow
- Admin Studio → Add learner → Google email, optional display name, seven-section mask, exact package version, optional expiry (device-local date/time) → Grant access → share the canonical learner login link.
- The next provider-verified Google sign-in binds the exact normalized approved email and subject and atomically activates the selected sections. There is no second approval or global signup window.
- Manage the same member ID through edits, suspension, renewal, revocation and fresh access. Changes invalidate existing delivery sessions. A previously bound identity must use its original subject; an administrator cannot silently change the approved email or transfer an account.
- Indefinite is the default. A custom expiration caps the database delivery session, not merely the UI. Already delivered external files cannot be recalled.
- Existing active rows, section grants, package assignments, sessions and learning records are not rewritten by installation. Old pending approvals are displayed as a separate review-required queue: no automatic promotion.
- First successful sign-in is recorded for newly unbound preauthorizations. Earlier first sign-in dates cannot be reconstructed reliably; existing last recorded sign-in remains visible. Access history shows the latest 100 events, including exact new grant decisions. Earlier events stay retained.

## Security and scope
Existing signed HTTPS capability proof, replay protection, verified Google claims, admin session and per-page context, origin checks, private schemas and database section enforcement remain authoritative. New owner-only helpers are dispatched only after authenticated admin verification in the same RPC transaction. No new public API, credentials, shared schema changes, new service, or managed-role grant. Retired registration/section/package assignment mutations are denied by the upgraded dispatcher. Package publishing remains available. Offline, content, performance and workbooks remain disabled in the Step 1A staging profile.

## Review-only staging and recovery
The migration builder derives the exact three replaced definitions from EA-5R6A and EA-5R6B and guards their source, ownership, security configuration and quiet-table locks. Use the existing clean exact-checkout staging path with `packages preauthorized` only after CI and separate hosted approval. It builds a private candidate; it never installs or deploys. The gateway is backward compatible with the old snapshot mode; stage and verify it first, then apply the guarded database upgrade. A quiet maintenance window and explicit recovery authorization are required. Do not rerun the completed Step 1 installer. Preserve all legitimate subsequent changes.

The prior gateway does not understand the new snapshot mode. A rollback that restores the old admission routine is safe only before any new policy/history row exists; the supplied packet refuses otherwise. Retained tables are not dropped. After any new grant or edit, require a separately reviewed policy-preserving recovery; do not disable expiration by restoring old code. A retained-catalog reactivation packet must also be reviewed.

Step 2's online upgrade currently expects the original package-only dispatcher; its composition must explicitly incorporate the new Step 1A dispatcher before online rollout. Do not use the old packages-to-online packet after Step 1A. Offline leases must honor the account expiry before Step 4 activation. No new numbered development phase is needed.

## Acceptance
- Disposable PostgreSQL tests use the existing signed RPC and verify incumbent rows/sessions/ACLs, exact identity and duplicate denial, grants and professional context, expiry and session invalidation, suspend/restore/regrant, legacy-pending hold, history, stale revisions, and guarded rollback.
- Synthetic browser tests exercise the actual Admin Studio script and mobile-width layout, Add learner, explicit selection, access status and history.
- Production authenticated Step 1 package/admin and physical-device checks remain a separate owner acceptance gate where not already confirmed. Before Step 1A activation, verify exact installed routine definitions, current recovery readiness, device usability and consented learner continuity. Do not change the friend's permissions just to test.
