# Review 3 — original study-event status binding

**1 December 2026 JST. Bounded preparation; not Review 3 closure or G0 clearance.**

Refreshed Commonplace main `5120242c3608bc747625554fd0f0b654adb50a68`, Roadmap main
`a77246ee1a0911862091d966d35598a436a3a052`, Calendar main
`33643e9d41ef8729dfe64c3916e56c8e83389021` and Sukkiri main
`838d7b9164ec0ac7f1d3695e5f9cb46e56abe3f5`. Commonplace #221,
Calendar #10, Sukkiri #16 and Roadmap #43 are merged. The four protected
reference PR heads and their open/draft states were checked unchanged.
Preserve subsequent unrelated Excel work.

## Finding and correction

C4-R-B checks the original public hub row, then calls sequence-only private
status in a second transaction. Candidate 37 verifies the current row and
receipt; it cannot know what the sender saw in its earlier query. N9 does not
remove all legacy hub-request mutation authority. A different valid payload
can therefore be committed, received and acknowledged between the public
read and private status. The sequence-only response may correctly prove that
different report, but cannot prove the sender's original effect.

Candidate 38 adds only `ga_roadmap_study_status(bigint,jsonb)`.
It pins the candidate-37 dependencies, private catalog, existing authority and
owner/settings; rejects unexpected signatures, bounds the expected JSON and
uses the existing owner, source, pause, confirmed-identity and event-row locks.
Compare the complete seven-field original effect under that lock, then call
the unchanged candidate-37 status path in the same transaction. No new
receipt, sequence, state mutation, grant to service_role, or legacy RPC
replacement. Containment also revokes the new optional signature. The old
sequence-only API remains a historical witness, not the new sender's proof.

[Roadmap #44](https://github.com/Celeritas7/Roadmap_advanced/pull/44)
pins `3803df408d5def0d8aa8e99c8b12a972558b28e9`, `966a6f0c23a88d9f1b1f0e912a4c4f802f158f62` for the revised sender.
The existing public-row precheck, captured bearer, account epoch and exact
journal checks remain; no fallback to sequence-only status is permitted.
An absent or mismatched proof retains original bytes. This is a prepared
caller, not a deployed Japanese-study replacement. The C4-R-B manifest,
modules and prior integration cases remain unchanged; a separate pin serves
only the corrected module for the added actual-caller cases.

## Acceptance scope

Native tests cover changed original evidence, exact pending/delivered proof,
foreign/anonymous and revoked source denial, malformed input, drift and
one-shot installation. The real disposable stack installs 38 after the
historical candidate-37 witnesses, checks unchanged receipts/clocks/routine
authority, retains the old C4-R-B caller groups, then exercises the new exact
sender in isolated Chromium using the real pinned R017 publisher and signed
consumer RPCs. Hold a genuine public response, change its payload, receive
and acknowledge the different report, then release the response: the new
sender must keep the original journal. A second report must pass exact
pending/confirmation, committed lock-wait recheck, revocation and containment.
No fixture authority is reopened and cleanup must pass.

Final exact-head CI is required. The test design is not a recorded pass until
the relevant jobs complete. This is not complete Review 3, a new migration
in G1, or a claim of hosted/physical-device qualification.

## Remaining Review 3 scope

Review the other owner/account and offline transitions, legacy hub and
uncoordinated writer/privileged-wrapper/job boundaries, retained
rejected/pending work and recovery/containment, the rest of the prepared
caller/server integration and remaining capacity/auth/hosted configuration
evidence. No unexpected hosted writer or configuration can be assumed
closed by this change. N10 follows completion of Review 3, with the current
provider/catalog/source/recovery and actual hosted/device requirements
explicitly held. Do not advance to G1-G6, restoration, production caller
cutover or enrollment. Preserve saved data, historical receipts and pins.
Calendar notification and Sukkiri theme/PWA proposals remain separate.
