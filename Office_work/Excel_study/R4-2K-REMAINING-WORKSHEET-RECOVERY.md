# R4-2K — Complete the remaining worksheet recovery paths

Continues merged #283 on `2a490b818981106d6a7fa8346b86c19b13890820`, including the separate EA-5R2 merge #284. This change combines F3 tables, Section 1, and the shared F6D/F6E query workspace into one repository-only qualification phase. All currently supported personal lesson families now have an explicit worksheet save/resume path in the disposable local candidate. This does not activate the candidate in the standalone release.

## What is recoverable

| Workspace | Saved state | Check before changing the live editor |
| --- | --- | --- |
| F3 tables | Native worksheet, applied operation sequence, exact row order, retained filter selection, blank values, pending controls, expanded tool panels, unsubmitted quiz choice | Replay every applied operation from the exact lesson/context/mode starting data and compare the entire worksheet; check every control can represent its saved value |
| Section 1 | Cell values and formatting, selected cell and Ribbon tab, pending formula and cell edit text, internal copy/cut clipboard, accepted guide prefix, active assessment identity/start time, unsubmitted quiz choices | Reconstruct the native guide and assessment definition, verify the native SUM result, and check text/selection representability before replacing any state |
| F6D/F6E | Current source and recipe controls, original and last successful results, refresh failures and counts, comparison/output answers, partial quiz choices | Replay the native Create query/Refresh sequence, rebuild ordered recipes, and compare the full reconstructed snapshot, operation history, and observed failure evidence |

Table filters and sort order remain stale after later edits until the learner explicitly reapplies them. Query results can similarly remain stale while current source text or pending settings differ. Restoration does not substitute a freshly recalculated result for the saved state.

Section 1 retains an unsubmitted assessment's UUID and start time. Before loading, the bridge checks that identity in the journal. If it was already submitted, the worksheet still loads but the assessment stays inactive; an explicit new start is required. Confirmation and the current editor signature are rechecked after the asynchronous read. Submitted grades are not restored as new work. Replaying a guide never emits a completion; a new accepted finishing action is required for an unfinished guide.

Query export eligibility is cleared on recovery. A previous workbook request does not establish that the restored session offered a file; the learner must make a new explicit export request. Saved learning events and their recorded outcomes remain immutable.

## Storage and refusal behavior

The existing atomic worksheet/resume transaction, revision/digest comparison, retry, separate recovery-copy flow, installation scope, and backup format remain in use. Old generic version-1 envelopes are still readable as inert records; only the newly reviewed exact shapes are eligible for live recovery.

The complete checkpoint and stored envelope retain the existing 32 KiB limit. Table recovery accepts at most 256 applied operations and query recovery at most 128 operations; a successful Create query begins a new query transcript. Oversized or inconsistent recovery state is refused without replacing the previous saved record or stopping practice. No history is silently trimmed to fit. Table native negative zero is encoded only at reviewed numeric positions and decoded before native replay, preserving its display and raw typed text without changing the general canonical JSON contract. The pre-existing canonical-event restriction on submitting an assessment containing native negative zero remains; draft recovery does not reinterpret historical evidence.

Browser number inputs can hold invalid partial text such as `-` while exposing an empty string to JavaScript. Section 1 refuses a save while such a numeric input remains invalid, retaining the current editor and asking the learner to complete or clear it. A genuine blank cell is supported. Table evidence now accepts native null numeric cells, so a blank quantity can be recorded as an ordinary failed assessment rather than being rejected as malformed evidence.

## Qualification

New unit coverage exercises every table lesson across five contexts and both modes, every Section 1 guide prefix across all contexts, and query reconstruction across all contexts/modes. Tests include pending controls, stale output, failed Create query calls, altered transcripts/results, size bounds, lossless negative zero, original assessment identity, and no learning-event allocation during replay.

New Chromium tests install the candidate's service worker, clear the HTTP cache, disable the browser network, stop the server, navigate away, and reopen from the service worker. They verify table and query continuation, guide completion after resume, clipboard and assessment identity, repeated loading after a submission without duplicate credit, a new explicit export request, invalid numeric input refusal, and rejection of a checksummed but irreproducible SUM result before changing current inputs. Existing curriculum, checkpoint, backup, upgrade/rollback, and exact-release checks remain required. CI on the final PR commit is required before manual merge.

The approved v6 inventory, all original curriculum/controller/workbook bytes, restricted delivery pins, hosted database/configuration, accounts, and access grants are unchanged. Remaining work is standalone release integration and qualification of the combined persistent-study experience, with any physical/native Excel acceptance still explicitly deferred. This phase is not a production release, cloud-sync activation, or enrollment.
