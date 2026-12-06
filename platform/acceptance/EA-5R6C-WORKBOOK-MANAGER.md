# EA-5R6C — Workbook Manager (draft repository candidate)

## Scope
The original seven-section curriculum, existing generated workbook panels and current hosted access are unchanged. This branch provides a **disposable-only** workbook service and a gated Admin Studio workspace. It is not yet a hosted installation candidate.

- Separate workbook UUID and version; independent exercises in one section or lesson are not revisions of each other.
- Draft metadata, separate practice/solution XLSX uploads, review downloads, deterministic template-pair generation from the eight pinned released workbook families, publication, archive and restore.
- Exact professional package version, exact section/lesson, and one pinned version per learner per workbook identity. Publication alone grants no access. Explicit solution release is independent of practice release.
- Fresh server-side learner package, section mask and identity checks on each read; deny revoked/suspended, foreign, unassigned and archived content. File hash/length and fresh permission check before download. Already downloaded external copies cannot be recalled.
- Reuse the existing server XLSX inspection for custom files. Generated files are checked against the existing 80-file reviewed release manifest. Generated chart/pivot workbooks use the pinned reviewed family, not arbitrary formulas.
- Review cap: 2 MiB per file, 40 MiB total and 100 versions; these are conservative candidate choices, not verified hosted capacity. Solution files are separate, but an administrator must still review custom practice content for inadvertent answer leakage.

## Important remaining integration within EA-5R6C
The review repository is serialized copy-on-write **in memory**, not persistent storage. Reusing its instance allows request-handler reconstruction but does not survive process loss. The current U6 private material handler is tied to Supabase Auth JWTs; EA-5R4 uses separately signed restricted Google sessions. Do not connect the current U6 service-role credential to the learner gateway or assume its authorization matches the restricted learners.

Before marking this PR ready:
1. Add a durable private catalog and version-specific immutable object storage adapter using the existing project only. Review current actual bucket configuration, capacity and retention headroom before any hosted activation. Keep catalog and storage operation authorization narrow; no public URLs or broad client role grants.
2. Add a reviewed signed RPC binding for the current learner's member identity, exact package/version and mask, with a data-preserving rollback; recheck inside durable transactional publication/assignment operations. Do not change the original owner identity, existing packages, membership, permissions or sessions unnecessarily.
3. Integrate bounded binary transport into the private Node gateway/package with upload and download limits, deadlines, non-overwriting storage and ambiguous-finalization reconciliation. The existing Node adapter rejects request bodies over 4096 bytes; this branch does not loosen that boundary. The review gateway uses direct Request inputs and is explicitly rejected by hosted construction.
4. Complete browser/mobile CI and durable-backend/role regression evidence. Do not deploy, enable or merge into the production release path until those checks and separate approval.

## Automated repository acceptance
Node regression covers independent exercises, draft generation, custom upload, preview, immutable versions, explicit learner and solution assignment, archival/restoration, stale changes and foreign/revoked sessions through the existing request-core boundary. The browser regression exercises the protected review gateway, mobile/tablet/desktop layout, generation, publication, pinned assignment and denial after suspension. The fixture does not prove hosted persistence or physical-device behavior. Existing CI runs all platform unit and browser tests. No production installation, deployment, capacity query or account changes.
