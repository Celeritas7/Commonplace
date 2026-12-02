# RM-A4D2C2 — Indirect dependency guard prototype

**Disposable only / NO-GO.** C1 (#241) merged; C2 extends its prototype, not the production candidates. No hosted inspection or installation, admissions, pair construction, task cleanup, folder changes or private production identifiers.

## Reviewed paths and coverage

| Surface | Source | C2 prototype |
|---|---|---|
| Comparison items | 09/10/11 | Resolve comparison owner and task, old/new identities |
| Suggestions, answers | 17/26 and Roadmap suggester | Resolve direct target plus native board rm/sub_id, reject mismatched or unknown target |
| Banner | 23/26 roadmap_now/suggestion | Resolve stored suggestion ID and native task reference, preserve old/new |
| Session reports, suggestion answer delivery | 20/22/37/38 | Exact known event direction, task_id/taskId and suggestion_id; old/new event mutations, including acknowledgement |
| Completion requests/aliases/receipts | 19 | Resolve exact task via request, old/new |
| Study, answer, consumer and publication receipts | 17/20/22/26 | Guard reviewed table shapes if present; detect optional absence; not full RPC qualification |
| Native reminders | Roadmap taskReminders and pinned R068–R070 excerpts | rm/task:<UUID> plus exact owner/root for occurrences, rules, conditions, history; independent WF source reminders are not inferred from a hold |

All 19 relations have a row and truncate guard in the expanded synthetic fixture. C1 keeps its original candidate 19/21B admission conditions. C2 moves the target read behind the nonblocking owner lock; indirect resolution denies missing or foreign targets. Operator preservation now checks native suggestion addresses, reminder roots, study event addresses, aliases, optional study/publication receipt references and unexpected incoming FK relation names. All guard routines remain private; no new exposed RPC or admission.

## Verification scope and deliberate limitations

The new PGlite test loads the exact 01/03/09/15/18/19 + 21B fixture and the exact pinned R019 and reminder excerpts. For later private receipt relations it loads only the pinned DDL statements from 17/20/22/26 (RLS and no browser grants), **not** the full checked RPCs. Tests cover old/new denial, foreign/missing targets, source identity conflicts, preservation refusal, row snapshots, ordinary paths and R019 audio enqueue. Existing CI still exercises the existing local Supabase acceptance suites. This is not a real concurrent PostgreSQL test of the C2 extension.

The prototype is intentionally conservative: unknown/stale suggestions and deleted comparison/reminder parents may refuse writes, including ordinary cleanup/cascades. Study or answer publication targeting protected rows is refused rather than queued by this prototype; production policy and pending/retry semantics require explicit qualification. A rejected statement can consume sequence values; row preservation is not sequence rollback. The owner projection remains qualified=false.

**C2 closure is partial until the full installed writer graph is qualified.** Before C3 can be completed:
- Verify exact Akatsuki reminder RPCs, additional table/column/trigger variants, composite FK columns, all privileged writers and grants, including 36/41. The FK check only discovers unexpected inbound *relations*, not changed columns within an expected relation.
- Close alternate JSON and shared state identities (task_tags, source-address-only completion, publication change variants, arbitrary extra payload fields), mirror receipt/replay paths that return without DML, and any missing optional receipt tables. No source guessing or title matching. Preserve genuine WF source ownership and unrelated events.
- Qualify old/new locks under concurrent PostgreSQL sessions including parent cascade, cross-owner references, repeatable-read refusal and complete control/access lock ordering. Validate no write bypass under real roles and stale clients.
- Integrate the exact compatible full candidate chain in a fresh disposable stack (21B replaces 21), verify R019 bindings and unrelated routes, ensure owner-scoped projection is fail-closed/current, and prove all independent admission gates. Do not deploy C1/C2 or modify production.
