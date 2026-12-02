# Historical offline packs

## O4: complete six-section snapshot

`o4-six-section-release.json.gz.b64` contains the exact Excel Study O4 worker,
manifest and all 58 manifest-listed file bodies from commit
`865da4b6a996395842ef9777468d7d36a576655a`. Its manifest revision is
`938bfa0a51004952cd88c74828d1635930a2d907703793e2033b4acc8b6d304b`:
six sections, ten lesson pages, 1,078,459 saved bytes.

The fixture is UTF-8 JSON compressed with gzip and then base64 encoded at 76
columns so it can be committed through text-only repository APIs. Text file
bodies retain their original UTF-8 bytes; the two PNG bodies use base64. The
JSON stores `sourceCommit`, `manifest`, `worker` and a `bodies` object keyed by
manifest URL. Each body has exactly one `text` or `base64` field.

- Compressed payload SHA-256:
  `c21b68acca9d8c076bee03a98cd8551f409ffbbff30f45492e597e47ade5a20f`
- Original worker SHA-256:
  `e81e7cc5b124e50c53ffc6d857782a31096501030faf6b418a71351989742750`
- Compressed bytes: 252,755; uncompressed JSON bytes: 1,157,334.

## F6A: exact seven-section delta

`f6a-seven-section-release-delta.json.gz.b64` contains the exact F6A worker,
manifest and eight changed or added file bodies from merge commit
`afbe5db3b10a979dbb9dcde0a67d733f3f7e710d`. It uses the same JSON, gzip and
base64 conventions as the O4 snapshot. Unchanged bodies come from the verified
O4 snapshot rather than duplicating them.

The F6A manifest revision is
`c650902527884960b5fdcfc0afedc149f0af7485d4f23be9039c308fedac3773`:
manifest version 2, seven sections, eleven lesson pages, 62 files and 1,139,084
saved bytes. Its `baseSourceCommit` and `baseRevision` bind it to the exact O4
snapshot above. The delta contains `Section_6_Charts.html`, `Section_7_Study.html`,
`excel-curriculum.js`, the three import assets, `excel-offline.js` and `index.html`.

- Compressed payload SHA-256:
  `39bc89e5e082c4820e4f41cfb59f446ec013a16be2db6fead2bfc62218463d39`
- Original F6A worker SHA-256:
  `0a4ee8984366020a01a5d0bcc50ea305c01b9ad67189fd16187be9a40fe70516`
- Compressed bytes: 73,456; uncompressed JSON bytes: 285,290.

## F6B: exact transformation-release delta

`f6b-seven-section-release-delta.json.gz.b64` contains the exact F6B worker,
manifest and seven changed or added file bodies from merge commit
`79ac41d0466b0d6713a334b54ca1b73387ddbd9a`. Its verified base is the F6A
delta above, reconstructed from the unchanged O4 snapshot. It uses the same
JSON, gzip and base64 conventions. Its `baseSourceCommit` and `baseRevision`
bind that chain to F6A commit `afbe5db3b10a979dbb9dcde0a67d733f3f7e710d` and
the exact F6A manifest revision.

The F6B manifest revision is
`f88fbe5c1a8fee28564e5925062977ff36efe3dece14962aaf5ced386441d300`:
manifest version 3, seven sections, twelve lesson pages, 66 files and 1,215,105
saved bytes. The delta contains `Section_7_Study.html`, `Section_7_Transform.html`,
`excel-curriculum.js`, the three transformation assets and `index.html`.

- Compressed payload SHA-256:
  `3cf5db76f449c504e656484435409c1edf54c71b5cf515040bbe62cf20b78f72`
- Original F6B worker SHA-256:
  `c1e49f960ea291e3b93f8f6f0fa8a4ff38e5cdf44cb88455980fa8921ba68ce1`
- Compressed bytes: 72,651; uncompressed JSON bytes: 287,240.

## Regression use

`offline-updates.cjs` checks all three release identities and every reconstructed
file's byte count and SHA-256 before serving a fixture. Each regression
starts with the unchanged historical worker and pack, discovers the replacement
through the real home control, closes the browser and reopens the old pack
offline under the F6C worker. Paused and corrupt updates retain that exact
complete pack. A successful update preserves old document pins and file bodies,
then cold-opens the new Combine lesson with the source server stopped.
The historical replays are distinct from the separately retained synthetic
A/B/C update cases.

All fixtures were captured using `git show <source-commit>:<path>` and verified
against their original manifests during capture. Test execution uses these
local fixtures only; it needs neither git history nor a network connection to
GitHub. Do not regenerate them from a newer release.

## F6C seven-section release (manifest v4)

`f6c-seven-section-release-delta.json` is an exact text-only delta from the verified F6B fixture, captured at main `c0860c4fe075e37c9645ebde84d9efdfb338ed16`. The unchanged F6C inventory contains 70 files / 1,296,920 bytes, revision `69e4a3622fc42a2b15d33d513a3bc4a15997f7c718c99c3219207b61acbd9c49`. The delta contains only the eight changed or new text assets; the replacement-worker tests reconstruct each original file using its byte length and SHA-256. Fixture SHA-256: `5938160b9f15c31a0f876d14637bd5ffa0c5c506cde28f9efb385f8efde1dca6`. F6C worker SHA-256: `ad67a46672abd0b501f5a48e8d1bfd5e4e5dc07775f7503b9fd841d8834d1728`. No hosted or learner data.

## F6D seven-section release (manifest v5)

`f6d-seven-section-release-delta.json` is the exact text-only delta against the verified F6C fixture, captured at F6D merge `4f50d53827cd44031b857b6e92d0076f47dba8a3`. The original inventory contains 74 files / 1,328,930 bytes, revision `2971a72d0d35c2f05bd148f87d45a1856d4e37340a15d0f1452d1dae2b9ae340`. The 6 changed/new assets match their original sizes and SHA-256. Fixture SHA-256: `8f14a59a690e7ab7b2c481ca9983752f41c42895086641c78820387c92233c3e`; F6D worker SHA-256: `eafd1a553083f9fd0efa4d9ac23c58c4cb17d93afd4db8978f65bdb309589f72`. Historical reconstruction verifies every retained asset. No learner data or hosted state.

## F6E exact release (manifest v6)

`f6e-seven-section-release-delta.json` captures the exact six changed/new UTF-8 assets and original worker of merged F6E `8f428cf00a3b532b9cb2d333a2c24c9ffe78ff12` against the verified F6D fixture. Every changed source byte matches the original manifest. Original v6 revision `f7d205ba90c6026176e22ded905f1a293c3565b7465892f8be6caafaab7a4b34`, 75 files, 1,341,962 bytes. Fixture SHA-256: `35b7fbf9f7b429e160186d06eedb84066d30f4c8d229b53dc2103ea8015efb1a`; worker SHA-256: `2dc45553aee016ced652c895fcdcc8c11ee0f2b151cc146386a56d668df548c3`. The integrated review keeps manifest format v6 and changes only three guidance pages. The new same-version upgrade test distinguishes byte revision changes from a worker version upgrade and preserves prior complete files and document pins.
