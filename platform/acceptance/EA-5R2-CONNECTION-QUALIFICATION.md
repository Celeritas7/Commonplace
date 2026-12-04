# EA-5R2 — Private connection qualification

**Continue Route B with a disposable connection proof; production remains
NO-GO.** The candidate is a Node function on the existing Vercel project, using
General_apps through the shared transaction pooler. Learners would receive
application-only opaque sessions, with no General_apps Auth user or JWT. This
decision does not qualify the OIDC/Admin adapter, a hosted login, deployment or
friend enrollment. The existing [EA-5R2–R7 sequence](EA-5R1-SHARED-BACKEND-REVIEW.md#remaining-release-gates)
is unchanged.

## Evidence now available

The read-only C2 observation independently verified General_apps
as `ACTIVE_HEALTHY`, PostgreSQL `17.6.1.063`, in a Free organization. The unchanged
[C2 metadata query](ea-5r2c2-public-acl.sql), SHA-256
`0620b5e86a11d06ed2f52d040e81fa55deee622e4df401a5780936315f8e5fb6`, ran twice in
read-only, repeatable-read transactions with 30-second statement and 2-second
lock timeouts, followed by rollback. Both captures contained the same 2,470 rows.

The aggregate review found 259 schema-accessible routines with PUBLIC EXECUTE,
including 244 in the public schema, and 32 SECURITY DEFINER routines. No proposed
role-name collisions were found. These are review leads, not demonstrated
exploits or safe-login proof. The capture read no hosted routine bodies,
application rows or credentials and exercised no new-role login. Raw evidence
and identifier-level source mapping remain outside Git.

A bounded search of 2,347 tracked source files found named definition candidates
for 15 of the 32 definers. Four matched the captured body MD5 and declared
signature exactly, using literal dollar-quoted bodies without normalization;
28 lacked that coverage. Configuration equality and dependency safety remain
unestablished. Only aggregate source-correlation results are published here.

Read-only dashboard evidence also confirmed the existing Vercel project under
a Hobby team. Its displayed last-30-days function invocations, Fluid active CPU
and Fluid provisioned memory were all zero. This does not reserve capacity or
establish daily deployment headroom, latency or add-on eligibility. General_apps
showed a shared pool size of 15 and a 200-client maximum on Nano. Its **Enforce
SSL on incoming connections switch was off**. That is a concrete transport hold;
no setting was changed and no conclusion about a particular connection's TLS
state is inferred from the switch alone.

## Provider and route decision

| Question | Documented capability and decision |
| --- | --- |
| Can Free use custom database roles? | Supabase documents password LOGIN roles and separate service identities. Its connection guide explicitly supports custom-role usernames through the shared pooler. This establishes provider support, not the safety of this project's effective grants. [Roles](https://supabase.com/docs/guides/database/postgres/roles), [connection guide](https://supabase.com/docs/guides/database/connecting-to-postgres#endpoints-and-ip-versions). |
| Which connection fits Node functions? | The shared transaction pooler is available over IPv4 on Free and is recommended for serverless traffic. Use the actual Connect-panel endpoint, port 6543 and role-specific username; never construct a hostname from a region. Direct Free connections require IPv6; session pooling remains an alternative requiring separate justification. The dedicated pooler and IPv4 add-on are outside this no-new-cost candidate. [Connection guide](https://supabase.com/docs/guides/database/connecting-to-postgres), [pooler availability](https://supabase.com/docs/guides/database/connecting-to-postgres/pooling-and-limits). |
| How is database TLS qualified? | Require certificate and hostname validation from gateway to pooler. Encryption-only `require` is insufficient for peer authentication. Separately establish TLS on pooler-to-Postgres: Supabase documents that SSL enforcement governs both legs, and the observed enforcement switch is off. A local direct TLS connection does not prove either hosted leg. Any proposed setting change needs a separate compatibility review because enforcement closes existing non-TLS connections. [TLS enforcement](https://supabase.com/docs/guides/platform/ssl-enforcement), [verified client TLS](https://supabase.com/docs/guides/database/connecting-to-postgres#ssl). |
| Can the existing Vercel project hold private assets? | Node functions support the required server code; files inside a Build Output `.func` directory are not directly public. Keep private curriculum and server credentials out of static output. Existing raw/static copies and historical deployment URLs still require review. [Node runtime](https://vercel.com/docs/functions/runtimes/node-js), [private function files](https://vercel.com/docs/build-output-api/primitives#functions). |
| Is zero extra hosting cost established? | Hobby has capped included usage and cannot purchase additional usage; exceeding limits can pause service. Documentation lists 100 deployments/day, 1M function invocations, 4 CPU-hours, 360 GB-hours, 100 GB transfer and 10 GB origin transfer. The actual Hobby account and observed function usage are confirmed; eligible use, daily quota, reserved headroom and add-ons remain unresolved. Do not assume an upgrade, paid trial or metered fallback. [Hobby](https://vercel.com/docs/plans/hobby), [pricing FAQ](https://vercel.com/pricing), [limits](https://vercel.com/docs/limits). |

The candidate uses separate admission, delivery and admin capabilities, no
postgres/service-role credential, and no SET ROLE from a broad login. Its owner
remains NOLOGIN. PUBLIC privileges still apply to NOINHERIT roles; unresolved
definer/dependency leads block a hosted principal. C1's synthetic global
revocations are not a live correction.

Transaction-pooler code must disable persistent/named prepared statements and
pipelining, bound connections and timeouts, release clients reliably, and keep
each multi-statement operation within one transaction. It must not retain
authorization in pooled session variables. Durable session authority belongs in
private database state, not a Vercel instance. See [transaction-mode limitations](https://supabase.com/docs/guides/database/connecting-to-postgres#transaction-mode-limitations)
and [Vercel connection lifecycle](https://vercel.com/kb/guide/connection-pooling-with-functions).

## Work being qualified within R2

The [native runner](ea-5r2-connection-local.mjs) creates an owned, disposable
PostgreSQL 17.6 container with three independently authenticated LOGIN
connections over TCP and verified TLS. It checks session/current identities,
capability separation, failed credentials/TLS, transaction isolation,
revocation, bounded reuse/concurrency and incumbent compatibility. It accepts
only `--local-fixture`, rejects target overrides and remote Docker contexts,
and keeps the original C1 fixture, audit, tests and C2 preflight byte-identical.
The additional LOGIN fixture is not a shared-project migration.

The [dedicated workflow](../../.github/workflows/excel-learner-connection.yml)
runs the existing EA-5R2 tests and this native proof on Ubuntu with Node 22,
Docker and OpenSSL. From `platform`, reproduce it with:

```sh
npm ci --ignore-scripts
node --test tests/ea-5r2*.test.mjs
node acceptance/ea-5r2-connection-local.mjs --local-fixture
```

The runner records the resolved Docker image identity, check groups and cleanup
outcome. A successful result qualifies only that disposable direct connection;
Supavisor, hosted roles, Vercel, OIDC and activation flags stay false. It does
not qualify an externally supplied database or serverless connection lifecycle.
Actual execution results belong to the exact reviewed commit's CI run.

The [offline assessor](ea-5r2-catalog-assessment.mjs) accepts two private raw C2
capture arrays and the exact merged SQL hash. It validates bounded input,
preserves duplicate-row multiplicity and detects metadata drift without
printing catalog names or file paths. Exit 2 means internally consistent
evidence with HOLD; exit 1 means invalid input or drift. It never attests
provenance, completeness, connection safety or deployment permission.

The remaining read-only facts are narrowly bounded:

- Resolve the current PUBLIC-definer/dependency leads against exact source
  fingerprints; unavailable or mismatched definitions remain unresolved.
- Confirm the selected hosted pooler endpoint and trust/encryption facts, review
  the compatibility implications of the TLS-enforcement hold, and assess role
  privileges/capacity without retrieving credentials or creating a role.
- Complete the existing Vercel project's eligibility, quota/headroom, runtime
  and private-output review, together with relevant actual
  REST/RPC, Storage, Realtime and Edge exposure and recovery evidence.

Those observations do not authorize changing settings or invoking application
operations. Actual Google configuration, server-side OIDC, independently bound
administrator transport and durable HTTP-session behavior remain unqualified;
the historical EA-2–4 isolated-project guards remain intact. Continue through
the fixed R3–R7 acceptance and release gates only with their required evidence
and authorization.
