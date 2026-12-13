# UX-5B — Session progress visualization

UX-5A PR #184 merged. Baseline: `bce4a447ffc7eb736a19f1f3567f371cc1ad9536`.

Section 2 only. Derive a five-skill independent completion bar and explicit
skill states from the existing context/version-specific passed set. Distinguish
guided and independent submissions and their session-wide total. Repeated
passes add a submission but cannot inflate the unique skill count. A previous
full independent pass remains passed, even after a later review score.

Concept status mirrors only the existing current quiz feedback: pending,
correct or review. It clears when feedback clears, is not an attempt, and is
not accumulated. The recent assessment list keeps the latest ten records,
newest first, with the total and actual sequence number; all existing records
remain in memory up to the 100-record limit. No change to record shape,
rubric, evaluator, passed-set key, reset, quiz answers or submission protocol.
Presentation is hidden in focus mode as previously.

Four browser cases exercise context separation, guided/independent and preview
distinctions, duplicate passes, quiz feedback transitions, offline navigation,
the 100-record cap, history order, reload and five viewport sizes. Preserve
all existing UX-R2A/R2B and UX-5A tests and all 90 release pins. No persistent
records, account, database, permission, generator, offline pack or production
configuration changes. Physical-device and hosted visual acceptance remain
separate. UX-6A follows after verified merge.
