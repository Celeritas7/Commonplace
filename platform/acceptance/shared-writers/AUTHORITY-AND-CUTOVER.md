# G0 — shared writer inventory and authority policy

Prepared 29 November 2026 (Japan), after merged Commonplace #155
(`5a68406230f6854a0abc8cdb61a4bac8bf8ed7fa`) and Roadmap #34
(`5ba21a623ba8a76f5da284459c9d62fe74523d1a`). This phase records source,
read-only catalog evidence and the policy for subsequent preparation. **G0 and
hosted installation/activation remain on hold. Enrollment stays paused and
restoration deferred.** No legacy grant, application caller or SQL body is changed.

## Evidence and coverage

[inventory.json](inventory.json) pins 86 reference-bearing files in seven
repositories, including line numbers, full-file SHA-256 hashes and explicit
test/tool exclusions. Organization code search discovered candidates; checkouts
at these commits supplied the evidence. Search results were older than main in
some repositories and were not accepted as current source evidence.

| Repository | Inspected main commit | Matching files |
| --- | --- | ---: |
| Commonplace | `76b9ee401b55f1c06411a435020c502dc752e036` | 1 |
| Roadmap_advanced | `5ba21a623ba8a76f5da284459c9d62fe74523d1a` | 19 |
| Akatsuki | `902a6670676db8ae1cad282cb81f1ad83373038c` | 46 |
| Weekly_focus | `14448692faead786d09dd0f4710998780238219a` | 5 |
| Cost_management | `f0c03e7e1095b06fd2910ac8145f069214c91172` | 3 |
| Calender_app | `bdfd80e296adc45e995422ebabedb22317b32012` | 6 |
| Sukkiri | `1f4ec8c8cf215dbc3210ed0374eb31d319a2de85` | 6 |

“Active source caller” below means wired in the inspected source. It does not
prove the deployed build or an installed offline device has adopted that code.
SQL files include historical definitions and seeds; their presence does not
establish installation order. SDK methods, copied adapters and archived bundles
are distinguished from calls made by current UI source.

[catalog-2026-11-29.json](catalog-2026-11-29.json) records the result of the
[read-only collector](../../operations/general-apps/24_shared_writer_catalog.sql)
at 02:52 UTC / 11:52 JST. It contains catalog metadata only: three tables,
their effective grants/policies, 34 routine references, three trigger bindings
and seven view references. It does not contain application rows, account IDs,
coordinates, credentials or project locators. No mutation or RPC invocation was
performed on the hosted database.

The collector follows lexical and catalog routine dependencies, so its results
include readers, helpers and comments as well as writers. Dynamic SQL, external
jobs/scripts, other repositories and installed clients are not exhaustively
discoverable this way. A matching source hash or an empty search never clears
those unknowns. Final activation needs a refreshed catalog and deployed-caller
reconciliation, including privileged jobs and earlier G0 API/read-access work.

## Writer map

Paths in this table are relative to the pinned repository above. Exact hashes
and matching lines are in the manifest. The target names are workflow scopes;
they are not proof of sender identity.

| ID / workflow owner | Entry and path to the mutation | Target / behavior | Classification and required replacement |
| --- | --- | --- | --- |
| W-RM-TAG / Roadmap | `src/features/home/NowStrip.tsx` → `src/lib/rmHub.ts:correctTag` → `public/akatsuki/rm-adapter.js:tag` → SDK `put` | `task_tags/rm/<opaque address>`; full value upsert from cached fields | Active source caller. Capture the exact reviewed row before editing; preserve draft, full target and expected revision through retries/conflicts. Never fetch a new revision at save time to bless old cached fields. |
| W-RM-GUESS / Roadmap | `rmHub.ts:refreshTags/boot` → `writeGuesses` → `tag` | Same target, automatic completion of missing tag fields | Active source caller; disabled in prepared staging. Keep disabled until a separate generation policy handles concurrent manual correction and derives fields from a versioned input. `guessed:false` alone is not concurrency protection. |
| W-RM-NOW / Roadmap | `src/lib/suggester.ts` → `rm-adapter.js:suggest/clearSuggestion` → SDK `put/remove` | `roadmap_now/suggestion/''`; coupled to a separate `roadmap_suggestions` insert/answer | Active source caller; disabled in prepared staging. Needs an explicit operation linking local suggestion state to shared publication/clear. Candidate 23 alone does not make those two writes atomic. |
| W-RM-PLACE / Roadmap | `src/features/settings/usePlacesDraft.ts:load/save/add` → SDK `addPlace/editPlace/retirePlace` | Shared place metadata; multiple independent operations and unconditional clearing of edits after the loop | Active source caller. Next client preparation should bind each draft to its loaded row revision, persist each intent, retain failed operations and display partial success. Creation needs a stable explicit ID. No implicit revival or all-or-nothing batch claim. |
| W-WF-PLAN / Weekly Focus | `js/weekly-focus-app.js` shop drop → `js/wf-purchase-adapter.js:planShop/clearPlan` → SDK | `purchase_plan/shop/<sender:id>`; blind put/remove | Active source caller. Candidate 23 does not permit this document. Requires its own owner gate, reviewed revision, exact request receipt and conflict recovery; preserve the source purchase identity and closed-request semantics. |
| W-CAL / Calendar | `js/sukkiri.js:saveSukkiri` → `js/cal-adapter.js:syncSukkiri` → SDK | `calapp_sukkiri`: scalar `away/done/overrides/block/show/wm`; per-item digital `cycles` | Active source caller. Hash caches prevent duplicate sends, not stale writes. Prepare versioned per-target saves/deletes and owner-bound cache/queue migration before retiring direct table access. |
| W-SK / Sukkiri | `Sukkiri.dc.html:syncCal` → `js/adapters/sukkiri-adapter.js:syncCycles/syncGarbage` → SDK | `calapp_sukkiri`: home cycles and per-item garbage; forced push bypasses dirty cache | Active source caller. Preserve original owner, keys, cycle kinds, explicit deletions and unsent changes; no forced stale overwrite. Reconcile historical scalar garbage versus current per-item representation. |
| W-SHRED / Akatsuki + Calendar/Sukkiri | A write to `calendar_app_sukkiri` → enabled `akatsuki_sukkiri_shred` trigger; definitions R009 then R026 | Indirect `calapp_sukkiri` upserts based on `akatsuki_actor()` | Installed trigger binding confirmed. Header/session actor is a claim. Include old clients and Sukkiri `_ds/.../_ds_bundle.js` whole-payload upsert in retirement review. Do not revoke table DML without handling legitimate trigger callers and pending work. |
| W-PLACE-RPC / Akatsuki | R023 `akatsuki_place_add/edit/retire`; snapshot `akatsuki_place_restore` | Blind metadata/retirement writes; old add can revive a retired ID | Installed routine definitions/grants observed. New metadata path must preserve coordinates, aliases and tombstones; legacy call paths must be gated/retired together after consumer readiness. Restore has no current UI caller found in the inspected seven repos; it remains an exposed writer to account for. |
| W-PLACE-HERE / Akatsuki | `index.html` visit naming → `akatsuki_place_here` → optional `place_add`, place coordinates and visit changes | Shared place coordinates/radius plus recent visits | Active source caller and installed routine. Candidate 23 intentionally does not cover moving coordinates or visit updates. Needs its own reviewed versions, owner check, explicit move/restore decision and atomic result. Keep outside metadata-only cutover. |
| W-RESTORE / recovery operator | R025 `akatsuki_restore_state(user,day,doc,path)` | Privileged snapshot restore into shared state | Installed service-role/operator path; no anon/authenticated execute observed. Definition/hash and trigger compatibility require separate recovery reconciliation. No restore invoked or certified. |
| W-DIRECT / every legacy SDK and privileged caller | `akatsuki_state` direct DML in the six copied SDKs; arbitrary clients can present the same owner JWT | Generic document/path writes, including paths beyond Roadmap | The named UI inventory does not remove this capability. Audit effective table/column grants, views, wrappers, default privileges, SQL jobs and privileged credentials before closing legacy writes. |

Six inspected SDK copies are in Akatsuki, Roadmap, Weekly Focus, Cost,
Calendar and Sukkiri. The Cost SDK contains generic `put/remove`, but no active
document writer call was found in its inspected app source. Weekly Focus's
current place editor saves its own `meta.places`; it is **not** evidence that its
copied shared-place SDK methods are used. Akatsuki's reference adapters and
Roadmap's `handoff/` copies are templates/archive evidence, not extra deployments.
Source presence must not be confused with live adoption.

Read dependencies include `akatsuki_docs`, `akatsuki_purchases`, task-tag and
location views, weather in `supabase/functions/akatsuki-sources/index.ts`, and
visit/broadcast/condition functions. They need compatibility testing when grants
change, but a reference to a place does not make every such function a place
writer. View discovery here does not certify their RLS or grants.

## Authority decision for subsequent preparation

Use **explicit account-owner authorization** for the interactive shared document
and place contracts. The principal is the verified, nonanonymous Auth UUID and
its current server-held capability for the declared document/path or place kind.
The operation must still validate the complete target and version. All gates start empty. This is a
policy for future implementation, not a new grant or an activation decision.

| Evidence / actor | Policy |
| --- | --- |
| Verified owner A with enabled server-held capability for the reviewed resource scope | May request that contract's allowed operation on A's data, after complete-target, pause/revocation and version checks. The capability identifies an owner and resource scope, not the calling website. |
| The same A session used by a different app | Has the same granted owner authority. Do not describe a successful write as cryptographic proof that Roadmap, Calendar or Weekly Focus sent it. |
| Owner B, unsigned session, anonymous Auth user, disabled capability, changed account or paused shared service | Deny. Recheck on read, write and receipt replay, including after lock waits. Preserve A's work without exposing or adopting it under B. |
| `from_app`, `owner_app`, `updated_by`, `p_app`, `x-akatsuki-app`, Origin, user metadata, editable app cards/routes | Routing, audit or validation input only. None grants authority. Ownership invariants can constrain a row without authenticating a separate app. |
| Unknown document/path/operation or unreviewed caller | Deny in a new contract. No wildcard enrollment from repository names or legacy rows. |
| Background service or operator | Separate reviewed server permission and custody. A broad service-role credential is not evidence of per-sender scope. Never ship it to a browser. |
| A future requirement to isolate apps even for the same owner | Requires a separate trusted broker/credential design with server-bound owner, sender, audience, action/resource, expiry, revocation and replay protection. Do not simulate it with app strings or an API key common to all browsers. |

Candidate 23 fits the first policy within its narrow document/place targets.
Its `rm` name/owner checks do not provide independent sender attestation. Existing
stream acknowledgement candidates likewise prove an exact owned event/receipt,
not that a browser's `from_app` label is authentic. They keep their current gates.
No new policy broadens their allowed kinds, targets or callers in this phase.

## Catalog findings and bounded next phases

The captured grants establish concrete work; they are not a successful exploit
or proof that every SQL operation is exposed by the HTTP API.

| Finding | Observed evidence and consequence |
| --- | --- |
| Excess whole-table privileges | `authenticated` has effective `TRUNCATE`, `TRIGGER`, `REFERENCES` and `MAINTAIN` on all three inspected tables. `anon` has them on `calendar_app_sukkiri`. RLS does not govern `TRUNCATE`/`REFERENCES`; a disposable regression demonstrates this without touching hosted rows. Remove unnecessary whole-table powers in a separately reviewed candidate. |
| Direct state DML | `akatsuki_state` has owner `ALL` policy and authenticated DML grants. Its app-name guard does not replace sender authorization or compare-and-save. Closure must cover every document caller. |
| Place table versus place RPC | `akatsuki_places` has only an owner SELECT policy despite authenticated DML grants. Those grants alone do not establish successful direct row writes. The legacy definer RPCs are a separate mutation path. |
| Effective PUBLIC execution | Legacy place add/edit/retire have effective anon EXECUTE even though R023 revokes anon directly. Their owner checks still matter; this is not a claim that unsigned calls can mutate another owner's rows. Future ACL closure must account for PUBLIC/inherited rights, every overload and callable wrapper. |
| Indirect and privileged paths | Enabled shred/state guards, place-here, restore, read views and service jobs survive a client SDK change. Fingerprints and bindings are recorded; source/live equivalence, job deployment and recovery correctness are not certified here. |

Proceed as bounded reviews, with installed behavior unchanged until separately
approved installation and coordinated release:

1. **Shared table privilege containment preparation (next).** Prepare a drift-
   guarded candidate for unnecessary `TRUNCATE/TRIGGER/REFERENCES/MAINTAIN` on these three
   tables, effective PUBLIC/inherited/column/default-ACL evidence, and narrow
   privilege acceptance. Preserve needed SELECT/DML/RPC behavior in this step;
   do not bundle direct-write retirement or restore. Test real owner A/B and
   legacy positive controls in a disposable stack before a separate hosted decision.
2. **Roadmap explicit UI callers.** Start with place settings and manual tags in
   the isolated copied app, using candidate 23 and retained drafts. Automatic
   tags and suggestion publication stay paused; handle their multi-row effects
   in a separate bounded follow-up. Pair per-operation success with real UI
   rendering, exact retries, partial failures, two tabs and A–B–A transitions.
3. **Calendar/Sukkiri and Weekly Focus contracts.** Prepare their target-specific
   versions/recovery separately, including shred-trigger and archived-client
   dependencies. Preserve all owner-bound pending work; no silent local cache
   adoption. Cost's generic SDK copy must be retired or constrained even if idle.
4. **Location, privileged restore and global legacy closure.** Reconcile the
   coordinate/visit writer, all overloads/wrappers, service jobs, restoration and
   deployed/offline copies. Only after callers are ready, prepare atomic grant/
   routine retirement with positive read controls, stale-client refusal and
   recoverable rollback. Rollback must not reopen blind writes or discard receipts.
5. **Remaining G0 acceptance.** Physical iPad/Android, provider/configuration,
   recovery and final current catalog/source review remain required. Merging
   these preparations does not authorize G1, installation or learner sharing.

## Reproduction and limits

Create a JSON object mapping each manifest repository name to a separate checkout
at its exact commit, then run from `platform/`:

```sh
node tools/shared-writer-inventory.mjs acceptance/shared-writers/inventory.json /path/to/checkout-map.json
node --test tests/shared-writer-inventory.test.mjs
```

The verifier reads tracked UTF-8 JS/TS/HTML/SQL. It fails for missing checkouts,
changed commits/bytes, new/removed references, unreadable files and symlinked
files. It does not run source files or contact a database. Comments and archives
remain lexical references for human classification. It is not a compiler or a
complete call graph, and its successful result explicitly grants no authority.

Run the catalog SELECT inside a read-only transaction using an authorized
operator connection. Keep actual row tests in a disposable environment. Its
metadata snapshot is a dated observation, not a migration or approved baseline
for automatically replacing definitions. An unrecognized result keeps the hold.

Regression coverage includes inherited TRUNCATE under deny-all RLS, PUBLIC
function execution, column-only UPDATE grants, multi-hop wrappers, external
trigger bindings, views, dynamic-SQL hints, missing objects and unchanged rows.
The existing foundation and isolated integration suites remain the broader
regression checks. Record their actual results on the final PR head.

References: PostgreSQL 17 [row security](https://www.postgresql.org/docs/17/ddl-rowsecurity.html)
and [effective privilege functions](https://www.postgresql.org/docs/17/functions-info.html),
and Supabase [RLS guidance](https://supabase.com/docs/guides/database/postgres/row-level-security).

### N6A preparation

[Candidate 32](../WF-PURCHASE-PLAN-READINESS.md) prepares the separate owner-gated exact Weekly Focus purchase-plan contract. N6B actual caller adoption, Cost shop catalog verification, legacy writer closure and later hosted qualification remain pending.
