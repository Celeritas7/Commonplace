# EA-2 — Isolated online learner admission and administration

**Preparation only. Production NO-GO. No hosted project, configuration, account,
migration, permission change, resource provisioning or deployment.**

EA-1 Commonplace #239 merged at `c0860c4fe075e37c9645ebde84d9efdfb338ed16`.
Its final head `b18336cdb52c08329361b839ade3220208bb4df1` passed nine workflow
jobs. This phase implements only the isolated admission/access foundation
described in [EA-1](EA-1-RESTRICTED-EXCEL-RELEASE.md). The existing
General_apps G0/G1–G6 and RM-A3E onward checkpoints remain paused and intact.

## Exact install boundary

[EA-2 isolated candidate](../operations/excel-learner/ea-2-isolated-admission.sql)
is a separate operator-review SQL file, **not** an automatic migration and not
General_apps candidate 04. Apply the six immutable base migrations only in
the fresh disposable fixture, in their original order. The source blobs
reviewed at the EA-1 merge are:

| Base migration | Git blob |
| --- | --- |
| 20261124124049_u1_access_foundation.sql | ab6c93a70b53c95b8cbfeb8697561a74baf4c7f2 |
| 20261124132007_u2_admin_studio.sql | 25787832b78211fc9af41fcc589cae38693f2e00 |
| 20261124133735_u3_learning_profiles.sql | ca2e963355c04474f0d042a9784ae6d1e78091e4 |
| 20261124151240_u6_material_library.sql | ef380d227d5e1ebbe25b881196e4f7bd677b655c |
| 20261124163801_u8_offline_sync.sql | 2eec24183f0e5896874c7e5f595ddf3927ad7642 |
| 20261124235058_u9_explicit_mutation_lock.sql | d42d95259381273502ddf448b2641c1fad46cb61 |

The candidate refuses nonempty Auth, unexpected public tables/views/routines,
existing shared/private signup infrastructure, existing private files and
nonempty platform records. It uses a single transaction and checks effective
table/column and routine ACLs, including service-role grants, before commit.
The guard is defense in depth, **not** permission to connect to or identify a
hosted project. A future operator must separately verify the exact new target,
source hashes, fresh installed definitions, exposed schemas, Auth/provider
configuration and recovery point. It does not discover every possible server
extension or API surface. An unexpected catalog must be reviewed, not bypassed.

The original U1 section/membership model, U2/U9 revision-checked admin save,
audit and sole designated owner are retained. Existing signup UI/API
signatures and state/revision semantics are reused. No General_apps shared
role table, legacy trigger, data, secret or UUID is imported. The U3/U6/U8
schema remains for base compatibility; its browser and service RPC/table
capabilities are not enabled. Storage browser object/bucket access is
restricted; the existing empty private CP bucket remains. No material,
offline lease, progress sync, profile or paid Edge route is deployed by
the pilot. Only the connected `office.excel` leaf and its Office hub appear
in the scoped directory; an attempted other-leaf grant rolls back the
whole existing atomic access save. Older direct setter RPCs are not exposed.

## Google approval and owner bootstrap

Provider source review: [Before User Created Hook](https://supabase.com/docs/guides/auth/auth-hooks/before-user-created-hook),
[Identities](https://supabase.com/docs/guides/auth/identities) and
[JWT claims reference](https://supabase.com/docs/guides/auth/jwt-fields)
were inspected via the Supabase documentation connector. The documented
Auth provider metadata and `oauth` AMR/session claims are the expected
server contract. No current hosted configuration or pricing was checked.

Use a private, transactional BEFORE INSERT Auth trigger on the isolated
target, rather than assuming an external hook transaction can atomically
reserve the UUID with Auth creation. The gate trusts only Auth-produced
`raw_app_meta_data`, not editable user metadata. An exact normalized email
reservation, nonanonymous Google provider and active time window are
required. The request row is locked and the deferred FK binds the
reserved UUID to that same insertion transaction. No provider subject
or email is inferred from the displayed account. Actual Google callback
and provider field timing must pass EA-5; a differing provider shape is
a hold, not a reason to weaken the verified checks.

The private issuer is unset at installation. Before any reservation, a
trusted operator must pin the exact reviewed isolated issuer via
`cp_private.ea_configure_issuer`. The two existing project issuers are
refused. The loopback issuer is solely for disposable acceptance. The
browser cannot configure the issuer. Configure only Google in the future
approved target: no email/password, OTP/magic link, phone, anonymous,
manual linking, other OAuth/SAML or unrelated third-party JWT trust.
Verify that real OAuth refresh tokens retain the required OAuth AMR and
that new and expired/sign-out sessions are correctly enforced. No
provider, key, or project setting has been changed.

Operator-only first owner:
1. Prepare one exact mailbox reservation with `cp_private.ea_prepare_owner`
   for at most 24 hours. Learner enrollment stays paused. There is no
   first-user auto-promotion or generic public administrator signup.
2. The approved owner signs in through Google. Inspect the original
   verified Auth UUID, exact mailbox, claimed reservation and revision
   privately. The owner may see unassigned until operator completion.
3. `cp_private.ea_complete_owner` requires that exact UUID, the same
   reservation/revision, confirmed email, actual trusted Auth sign-in
   timestamp, exactly one verified Google identity and no other member.
   It binds the original Google identity ID and provider subject and
   invokes the existing operator bootstrap. Owner renewal requires the
   exact expired reservation and same email/claimed UUID; no account
   replacement or transfer.
4. Verify sole owner and current admin authorization. No browser or
   service role can call these private operator functions.

Admin Studio learner workflow:
- **Signup requests → Prepare 24-hour request** using the exact mailbox.
  It does not open signup. The operator-only `ea_set_signup_window`
  controls an explicitly approved maximum-24-hour window; zero closes it.
  The window expires automatically, and per-email expiry is separate.
- Learner Google account creation is possible only for a matching
  current approved request while that window is open. Concurrent
  claims cannot move the reservation to another UUID.
- Admin verifies the reserved UUID and the exact confirmed original
  Google identity; `cp_admin_complete_signup` binds that identity and
  creates a **suspended** learner without grants. Withdrawal/renewal
  does not transfer an already claimed identity. Generic U2 registration
  refuses with CP001; direct member setters are not callable. The existing
  `cp_admin_save` then explicitly activates the learner and grants the
  single leaf. Revisions and audit are retained.
- Signup can close before registration and access save. Later suspension,
  revocation or removing Excel denies the next protected request. If
  mailbox/provider identity drifts, live authorization fails, and the
  administrator can still revoke the existing record. No account deletion.
- The admin-only directory projects the current Auth
  `last_sign_in_at` and whether the bound identity remains verified,
  separately from registration and membership. This proves the recorded
  Auth sign-in event, **not** opening a lesson or completed learning.

Live authority uses exact issuer, authenticated nonanonymous JWT,
OAuth AMR, live session ID (with expiry), current original Google
identity, active membership and explicit Excel grant. No account/role
parameter supplied by a browser decides access. The minimal
`cp_ea_access()` returns either unassigned or the verified caller UUID,
role and exact connected section. Admin RLS and RPC checks remain
server-side. Member and grant visibility also require valid current
identity/session or verified admin. A new JWT from another signing key
is not a learner credential; the exact issuer is separately checked.
Hosted issuer verification, cookie/session bridge, secure asset delivery
and revocation during request races remain EA-3/EA-4/EA-5 gates.

## Application boundary

Existing Google PKCE callback handling and Admin Studio are reused.
The online config requires a separate HTTPS origin, isolated project
reference and publishable browser key, rejects both existing refs,
offline settings and arbitrary destination overrides, and uses a distinct
storage namespace. A string-format-valid project ref does not attest
actual isolation. Both checked-in activation modules remain null.
No shared auth/token records or legacy localStorage are migrated.
The online login invokes the minimal server access RPC and accepts only
the matching verified UUID and exact Excel leaf. An admin goes to
Admin Studio; an authorized learner's fixed destination is
`/excel/index.html`, **reserved for EA-3, not yet served or deployed**.
No fallback to the legacy public app, assigned-SUM sample, offline lease
or saved-study path. The restricted Admin Studio mode shows People &
access, signup approvals, last Auth sign-in and identity verification;
materials/profiles/prompts are omitted. Those unused server APIs are
denied independently of presentation. Existing staging mode remains
compatible. No source curriculum, PWA, offline pack, or legacy gate change.

## Local acceptance and next gate

- Native PostgreSQL/PGlite regression uses only synthetic Auth table
  shapes, metadata, sessions and identity records. Exercises clean-target
  refusal, paused/expired/withdrawn/non-Google/anonymous/unapproved
  admission, owner binding, duplicate claims, suspended registration,
  exact leaf, stale revision, direct RPC/table denial, wrong issuer,
  missing session, identity drift and revoke.
- Browser regression mounts the actual Admin Studio and login with
  synthetic server responses, checks access-only controls, approval
  status, exact permission save, online-only behavior and fixed landing.
- Fresh real local Supabase job uses the existing six migrations, no
  legacy fixture, no Edge sources or offline signing service, and the
  separate candidate. It invokes actual local Auth creation/signup
  denial, simulates verified Google insertion with local-only SQL,
  exercises concurrent reservation claims, real Auth getUser and
  PostgREST REST/RPC with local signed synthetic OAuth claims and live
  fixture session rows. It tests wrong signing key/issuer/method/session,
  user isolation, disabled APIs/Storage, suspension, identity changes and
  revoked access. **No actual Google sign-in is simulated as a real
  provider result.** Synthetic signed claims and provider rows are
  acceptance fixtures, not hosted provider proof. The local runner
  refuses hosted environment/URLs and cleans its disposable stack.
- Exact final-head CI, including prior suites and the new isolated job,
  is required. No independent manual approval or PASS is inferred
  from the presence of these tests.

**Stop after manual merge.** EA-3 owns the protected session/content
gateway and the actual seven-section Excel build; this candidate must
not be activated merely because EA-2 merges. EA-4 validates complete
end-to-end security and recovery. EA-5 requires separate explicit
approval of target/project resources and price, exact migrations,
provider settings, real tracked accounts, and actual learner activation.
No friend's email is needed now. G0 and the shared deployment remain
NO-GO. Preserve remaining offline, progress, materials and curriculum
work in their original roadmaps.
