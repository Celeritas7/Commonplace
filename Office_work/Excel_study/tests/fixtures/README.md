# Historical six-section offline pack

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

`offline-updates.cjs` checks these identities and every file's byte count and
SHA-256 before serving the fixture. The regression starts with the unchanged
O4 worker and pack, discovers the replacement through the real home control,
closes the browser, reopens the old pack offline under the new worker, then
downloads the seven-section pack while old documents remain pinned. This is
a replay of the historical source, distinct from the separately retained
synthetic A/B/C update cases.

The fixture was captured using `git show <source-commit>:<path>` and verified
against the original manifest during capture. Test execution uses this local
fixture only; it needs neither git history nor a network connection to GitHub.
Do not regenerate it from a newer release.
