import test from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {link, mkdtemp, mkdir, open, readFile, readdir, realpath, rm, stat, symlink, writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {dirname, join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {randomUUID} from 'node:crypto';
import {MAX_MANIFEST_BYTES, pilotTemplate} from '../acceptance/rm-a4d2e-pilot-manifest.mjs';
import {pilotUnitFixture} from './rm-a4d2e-manifest-fixture.mjs';

const cli = fileURLToPath(new URL('../operations/general-apps/prepare-roadmap-preservation-pilot.mjs', import.meta.url));
const sourceRoot = fileURLToPath(new URL('../../', import.meta.url));
const secret = 'PRIVATE_TITLE_REVIEW_SOURCE_PATH_SHOULD_NEVER_BE_PRINTED';

function invoke(args) {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [cli, ...args], {stdio: ['ignore', 'pipe', 'pipe'], timeout: 15_000});
    let stdout = '', stderr = '';
    child.stdout.setEncoding('utf8');
    child.stderr.setEncoding('utf8');
    child.stdout.on('data', text => { stdout += text; });
    child.stderr.on('data', text => { stderr += text; });
    child.once('error', reject);
    child.once('close', (code, signal) => resolve({code, signal, stdout, stderr}));
  });
}
async function temporary(run) {
  const path = await mkdtemp(join(await realpath(tmpdir()), 'rm-a4d2e-cli-'));
  try { return await run(path); }
  finally { await rm(path, {recursive: true, force: true}); }
}
function failure(result, code) {
  assert.equal(result.code, 1);
  assert.equal(result.signal, null);
  assert.equal(result.stdout, '');
  assert.match(result.stderr, /^RM_PILOT_CLI_[A-Z_]+\n$/);
  if (code) assert.equal(result.stderr, code + '\n');
  assert.ok(!result.stderr.includes(secret));
}
function unqualified(report) {
  assert.equal(report.phase, 'RM-A4D2E');
  for (const field of ['productionQualified', 'projectionQualified', 'executionAuthorized', 'pilotReady']) assert.equal(report[field], false, field);
}

test('E CLI creates one private, null-input template and never overwrites it', async () => temporary(async directory => {
  const output = join(directory, secret + '.json');
  const created = await invoke(['--template', output]);
  assert.equal(created.code, 0);
  assert.equal(created.stderr, '');
  const report = JSON.parse(created.stdout);
  assert.equal(report.templateCreated, true);
  unqualified(report);
  assert.ok(!created.stdout.includes(secret));
  const bytes = await readFile(output);
  assert.deepEqual(JSON.parse(bytes), pilotTemplate());
  assert.equal((await stat(output)).mode & 0o777, 0o600);
  failure(await invoke(['--template', output]), 'RM_PILOT_CLI_OUTPUT_UNAVAILABLE');
  assert.deepEqual(await readFile(output), bytes);
}));

test('E CLI refuses repository and source-tree output without creating a file', async () => temporary(async directory => {
  const repositoryOutput = join(sourceRoot, 'rm-pilot-private-' + randomUUID() + '.json');
  failure(await invoke(['--template', repositoryOutput]), 'RM_PILOT_CLI_SOURCE_OUTPUT_REFUSED');
  await assert.rejects(stat(repositoryOutput), {code: 'ENOENT'});
  for (const marker of ['.git', 'package.json', 'pyproject.toml']) {
    const project = join(directory, marker.replaceAll('.', '') + '-source');
    await mkdir(project);
    await writeFile(join(project, marker), 'synthetic source marker');
    const output = join(project, secret + '.json');
    failure(await invoke(['--template', output]), 'RM_PILOT_CLI_SOURCE_OUTPUT_REFUSED');
    await assert.rejects(stat(output), {code: 'ENOENT'});
    assert.deepEqual(await readdir(project), [marker]);
  }
}));

test('E CLI refuses symlink outputs and symlink parent components', async () => temporary(async directory => {
  const original = join(directory, 'original.json');
  await writeFile(original, secret, {mode: 0o600});
  const link = join(directory, 'linked.json');
  await symlink(original, link);
  failure(await invoke(['--template', link]), 'RM_PILOT_CLI_OUTPUT_UNAVAILABLE');
  assert.equal(await readFile(original, 'utf8'), secret);
  const absent = join(directory, 'absent.json');
  const dangling = join(directory, 'dangling.json');
  await symlink(absent, dangling);
  failure(await invoke(['--template', dangling]), 'RM_PILOT_CLI_OUTPUT_UNAVAILABLE');
  await assert.rejects(stat(absent), {code: 'ENOENT'});
  const realDirectory = join(directory, 'real');
  await mkdir(realDirectory);
  const directoryLink = join(directory, 'linked-directory');
  await symlink(realDirectory, directoryLink);
  failure(await invoke(['--template', join(directoryLink, 'private.json')]), 'RM_PILOT_CLI_FILE_SAFETY');
  assert.deepEqual(await readdir(realDirectory), []);
}));

test('E CLI does not provision parent directories', async () => temporary(async directory => {
  const parent = join(directory, secret);
  failure(await invoke(['--template', join(parent, 'template.json')]), 'RM_PILOT_CLI_OUTPUT_UNAVAILABLE');
  await assert.rejects(stat(parent), {code: 'ENOENT'});
}));

test('E CLI reviews an incomplete private manifest with only a fixed redacted report', async () => temporary(async directory => {
  const input = join(directory, secret + '.json');
  const value = pilotTemplate();
  value.action.reviewRef = secret;
  value.selection.sourceAddress = {board_id: secret, item_key: 'hidden-item', sub_id: 'hidden-sub'};
  value.evidence.canonicalText = JSON.stringify({title: secret, id: '11111111-1111-4111-8111-111111111111'});
  value.evidence.sha256 = 'a'.repeat(64);
  await writeFile(input, JSON.stringify(value), {mode: 0o600});
  const before = await readFile(input);
  const reviewed = await invoke(['--review', input]);
  assert.equal(reviewed.code, 2);
  assert.equal(reviewed.stderr, '');
  const report = JSON.parse(reviewed.stdout);
  assert.deepEqual(Object.keys(report).sort(), ['phase', 'manifestConsistent', 'scope', 'action', 'evidenceStatus', 'productionQualified', 'projectionQualified', 'executionAuthorized', 'pilotReady', 'blockers'].sort());
  assert.equal(report.manifestConsistent, false);
  assert.equal(report.scope, null);
  assert.equal(report.action, null);
  assert.equal(report.evidenceStatus, 'incomplete-or-invalid');
  assert.ok(report.blockers.includes('MANIFEST_INCOMPLETE_OR_INVALID'));
  assert.ok(report.blockers.includes('PRODUCTION_EXECUTION_NOT_AUTHORIZED'));
  unqualified(report);
  for (const witness of [secret, 'hidden-item', 'hidden-sub', '11111111-1111-4111-8111-111111111111', 'a'.repeat(64)]) assert.ok(!reviewed.stdout.includes(witness));
  assert.deepEqual(await readFile(input), before);
}));

test('E CLI optionally saves the same redacted review exclusively with mode 0600', async () => temporary(async directory => {
  const input = join(directory, 'private-input.json'), output = join(directory, 'private-summary.json');
  await writeFile(input, JSON.stringify(pilotTemplate()), {mode: 0o600});
  const review = await invoke(['--review', input, '--output', output]);
  assert.equal(review.code, 2);
  assert.equal(review.stderr, '');
  assert.equal(await readFile(output, 'utf8'), review.stdout);
  assert.equal((await stat(output)).mode & 0o777, 0o600);
  const before = await readFile(output);
  failure(await invoke(['--review', input, '--output', output]), 'RM_PILOT_CLI_OUTPUT_UNAVAILABLE');
  assert.deepEqual(await readFile(output), before);
  const original = await readFile(input);
  failure(await invoke(['--review', input, '--output', input]), 'RM_PILOT_CLI_OUTPUT_UNAVAILABLE');
  assert.deepEqual(await readFile(input), original);
  const repositoryOutput = join(sourceRoot, 'rm-pilot-summary-' + randomUUID() + '.json');
  failure(await invoke(['--review', input, '--output', repositoryOutput]), 'RM_PILOT_CLI_SOURCE_OUTPUT_REFUSED');
  await assert.rejects(stat(repositoryOutput), {code: 'ENOENT'});
}));

test('E CLI accepts consistent synthetic preserve/release reviews without exposing private data or readiness', async () => temporary(async directory => {
  for (const scope of ['private-review', 'disposable']) for (const action of ['preserve', 'release']) {
    const {manifest, snapshot} = pilotUnitFixture({scope, action});
    const input = join(directory, scope + '-' + action + '.json');
    const output = join(directory, scope + '-' + action + '-summary.json');
    const bytes = JSON.stringify(manifest, null, 2);
    await writeFile(input, bytes, {mode: 0o600});
    const reviewed = await invoke(['--review', input, '--output', output]);
    assert.equal(reviewed.code, 0);
    assert.equal(reviewed.stderr, '');
    const report = JSON.parse(reviewed.stdout);
    assert.equal(report.manifestConsistent, true);
    assert.equal(report.scope, scope);
    assert.equal(report.action, action);
    assert.equal(report.evidenceStatus, 'internally-consistent-unverified');
    unqualified(report);
    assert.ok(report.blockers.includes('DEVICE_PENDING_REJECTED_OFFLINE_WORK_NOT_CAPTURED'));
    assert.ok(report.blockers.includes('PRODUCTION_EXECUTION_NOT_AUTHORIZED'));
    for (const witness of [manifest.selection.ownerId, manifest.selection.candidateId, manifest.selection.anchorTaskId,
      manifest.selection.linkId, manifest.selection.eventSequence, manifest.selection.sourceAddress.board_id,
      manifest.selection.sourceAddress.item_key, manifest.action.decisionId, manifest.action.reviewRef,
      manifest.evidence.sha256, manifest.seal, snapshot.candidate.row.title, snapshot.anchor.task.title,
      snapshot.anchor.event.idempotency_key, snapshot.candidate.digest, manifest.capturedAt]) {
      assert.ok(!reviewed.stdout.includes(witness), 'The redacted result exposed a synthetic private value');
    }
    assert.equal(await readFile(output, 'utf8'), reviewed.stdout);
    assert.equal((await stat(output)).mode & 0o777, 0o600);
    assert.equal(await readFile(input, 'utf8'), bytes);
  }
}));

test('E CLI refuses ambiguous JSON, unsafe numbers, malformed UTF-8 and excessive input without leaking bytes', async () => temporary(async directory => {
  const input = join(directory, secret + '.json');
  for (const text of [
    '{"private":"' + secret + '",',
    '{"ownerId":"' + secret + '","ownerId":null}',
    '{"ownerId":"' + secret + '","owner\\u0049d":null}',
    '{"private":"' + secret + '","sequence":9007199254740992}',
    '{"private":"' + secret + '","unicode":"\\ud800"}',
    Buffer.from([0xc3, 0x28]),
  ]) {
    await writeFile(input, text, {mode: 0o600});
    failure(await invoke(['--review', input]), 'RM_PILOT_CLI_INPUT_JSON');
  }
  const handle = await open(input, 'w', 0o600);
  try { await handle.truncate(MAX_MANIFEST_BYTES + 1); }
  finally { await handle.close(); }
  failure(await invoke(['--review', input]), 'RM_PILOT_CLI_INPUT_LIMIT');
}));

test('E CLI refuses nonregular or symlink input with generic errors', async () => temporary(async directory => {
  failure(await invoke(['--review', directory]), 'RM_PILOT_CLI_FILE_SAFETY');
  failure(await invoke(['--review', join(directory, secret)]), 'RM_PILOT_CLI_INPUT_UNAVAILABLE');
  const input = join(directory, 'input.json'), link = join(directory, secret + '.json');
  await writeFile(input, JSON.stringify(pilotTemplate()));
  await symlink(input, link);
  failure(await invoke(['--review', link]), 'RM_PILOT_CLI_FILE_SAFETY');
  const linkedParent = join(directory, 'parent-link');
  await symlink(dirname(input), linkedParent);
  failure(await invoke(['--review', join(linkedParent, 'input.json')]), 'RM_PILOT_CLI_FILE_SAFETY');
}));

test('E CLI refuses hard-linked input without changing either link', async () => temporary(async directory => {
  const input = join(directory, 'input.json'), alias = join(directory, secret + '.json');
  const bytes = JSON.stringify(pilotTemplate());
  await writeFile(input, bytes, {mode: 0o600});
  await link(input, alias);
  failure(await invoke(['--review', input]), 'RM_PILOT_CLI_FILE_SAFETY');
  failure(await invoke(['--review', alias]), 'RM_PILOT_CLI_FILE_SAFETY');
  assert.equal(await readFile(input, 'utf8'), bytes);
  assert.equal(await readFile(alias, 'utf8'), bytes);
}));

test('E CLI rejects malformed argument combinations without echoing paths or options', async () => {
  for (const args of [[], ['--review'], ['--template', secret, '--review', secret], ['--template', secret, '--output', secret],
    ['--review', secret, '--review', secret], ['--output', secret], ['--help', secret], ['--unknown-' + secret, secret],
    ['constructor', secret], ['__proto__', secret]]) failure(await invoke(args), 'RM_PILOT_CLI_ARGUMENTS');
});

test('E CLI help is offline and describes the non-authorizing exit status', async () => {
  const result = await invoke(['--help']);
  assert.equal(result.code, 0);
  assert.equal(result.stderr, '');
  assert.match(result.stdout, /No database or network access/);
  assert.match(result.stdout, /Exit 0: template created or internally consistent review/);
  assert.match(result.stdout, /unauthorized for execution/);
});
