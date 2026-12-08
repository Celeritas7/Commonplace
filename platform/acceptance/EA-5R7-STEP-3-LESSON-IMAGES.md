# EA-5R7 Step 3 — private lesson images

Repository-only candidate after the reviewed submissions profile. No live writes, deployment, activation, public file bucket, paid API, or new resource is authorized.

## Workflow
- Save a content draft in Learning Content Editor, open its library card, choose a PNG/JPEG file and enter accessible alt text plus an optional caption. Attach, preview or remove an image while the version is a draft. Removal retains the file and metadata but excludes it from delivery.
- Publish that exact version to show its attached images within the existing supplemental content card. Shared and professional-package-specific materials follow their existing audience rules. All visible attachments are learner-facing; private quiz answers must remain in the protected answer fields.
- Images in published or archived versions cannot be changed. A new revision starts with no attachments; the administrator explicitly selects its images. Archive hides delivery; restore reuses the exact retained version and images.
- The gateway uses the existing raster attachment inspector and fixed MIME allowlist. SVG, HTML, PDF, arbitrary external URLs and script are not accepted. Stored bytes have a SHA-256 integrity check; responses use private no-store, raster content type, nosniff, restrictive CSP and same-origin resource policy. The learner receives only authorized image metadata and protected routes. Every byte request checks a current bound session, mask, package version and current publication in the database transaction.
- Existing content, submissions, workbooks, learner records, identities and grants are unchanged at installation. Original owner Excel Study and offline packs are not modified.

## Review-only upgrade and provisional limits
Use the existing exact clean staging path with `submissions images` after the preceding profile has been separately installed and accepted. A guarded packet adds the private image table and owner-only routines to the exact signed dispatcher. The bounded Node and signed transport exceptions are restricted to the exact image upload operation; normal JSON limits remain unchanged. `CP_EXCEL_IMAGES_ENABLED=true` requires the content/submissions profile and `CP_EXCEL_IMAGE_CAPACITY_APPROVED=true`. Keep both absent/false until explicit approval. No automatic deletion.

Provisional additional image limits: 1 MiB per raster image, 8 MiB retained bytes including removed images, 100 retained image rows, six visible images per content version. These are application limits, not provider entitlements. Require owner approval and current Free/Hobby headroom before activation. The new profile is online only and refuses combined offline issuance until Step 4 adds exact authorized image inclusion and lease enforcement.

Rollback: disable the image flag first, restore the exact prior submissions dispatcher, retain image rows and content versions/revisions. No DROP or data rewrite; retained-catalog reactivation requires its own review. Uploaded bytes delivered before revocation cannot be remotely recalled.

## Acceptance and remaining Step 3 work
Require disposable signed-RPC and browser acceptance plus all existing regression tests. No physical-device or production acceptance is asserted by this candidate. The [original-learning review candidate](EA-5R7-STEP-3-ORIGINAL-LEARNING.md) adds persistent original worksheet state, original lesson quizzes and their performance integration. Custom material integration into offline packs with pending-record preservation remains outstanding. See the maintained [pending-work list](EA-5R7-PENDING-WORK.md) for the current sequence and approval boundaries.
