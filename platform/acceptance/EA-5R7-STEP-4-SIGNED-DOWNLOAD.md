# EA-5R7 Step 4 — signed manifest and private offline download review

Dependent draft based on PR #311, exact commit
`65bca69ec7e35afe72b336cfe0fb93c5a44874ec` (20/20 prior checks passed).
Not a production candidate or new numbered phase. Keep the dependent PRs
unmerged until preceding merge and deployment protection gates are met;
retarget and requalify in order.

## Scope and trust boundary

Reuse the existing complete self-contained lesson packet builder and the
authorized inventory of private workbooks, released solutions and raster
attachments. The plan binds exact lesson hashes, owner/package/version,
content and material revisions, byte counts and the earlier of configured
duration and approval expiry. Sign the manifest and compact lease with a
separate P-256 review key; each item proof binds key, byte count and SHA-256
to the exact lease ID and plan digest. Include safe workbook instructions
and descriptions, not private authored answer keys or file bytes. Retain
2 MiB/item and 24 MiB/pack limits; use a provisional 512 KiB signed manifest
payload ceiling. Compact proofs fit the existing 4096-byte request limit.

Only the explicitly configured synthetic review request core and
.example.invalid origin may issue or deliver v2. POST
/learner/offline/v2/manifest and POST /learner/offline/v2/item require current
bound learner/browser cookies, exact session context, origin and Fetch
Metadata checks. No query-string proof, range request, public file path,
automatic fallback, hosted registration or private key in the response.
The v1 path and existing storage remain unchanged; the two review runtimes
cannot be configured together.

Before delivery, verify signatures, expiry, item membership, origin and
fresh inventory. Rebuild the exact lesson or reuse signed permission-checked
private workbook/image reads. Validate binary metadata and bytes with the
existing file policy and digests; reread inventory and expiry before returning
a complete private no-store octet stream. Refuse changes rather than substitute
a different version. Authorization is assessed at current server reads;
already delivered files and changes after the last server check cannot be
recalled. This is not DRM. No production SQL, secrets, flags, data, application
UI or browser-storage changes.

## Acceptance and remaining work

Review tests cover all fourteen lesson packets, signed proof/lease tampering,
current session scope, private solution release, binary verification, expiry,
intervening inventory changes, retry and denial. Extend the existing signed
disposable database fixture to exercise actual private material delivery.

The dependent [browser download review](EA-5R7-STEP-4-BROWSER-DOWNLOAD.md)
adds browser verification, durable hash-pinned resume and sandbox rendering.
Next: offline original worksheet/quiz capture, idempotent receipt sync,
conflict recovery and browser/device acceptance. Production capacity,
operational recovery and separate owner approval remain outstanding. No
additional expenditure or hosted deployment is authorized.
