// Offline RM-A4D2E planning only. This command has no database or network client.
import {constants} from 'node:fs';
import {lstat, open, realpath, unlink} from 'node:fs/promises';
import {dirname, isAbsolute, join, parse, relative, resolve, sep} from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {
  MAX_MANIFEST_BYTES,
  parsePilotJson,
  pilotTemplate,
  summarizePilotManifest,
} from '../../acceptance/rm-a4d2e-pilot-manifest.mjs';

const repository = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
const sourceMarkers = ['.git', 'package.json', 'pyproject.toml', 'Cargo.toml', 'go.mod', 'pom.xml', 'build.gradle', 'build.gradle.kts'];
const permanentBlockers = [
  'FRESH_HOSTED_EVIDENCE_REQUIRES_SEPARATE_APPROVAL',
  'PRIVATE_BEFORE_IMAGES_REQUIRE_CONTROLLED_RETENTION',
  'DEVICE_PENDING_REJECTED_OFFLINE_WORK_NOT_CAPTURED',
  'INDIVIDUAL_PRESERVATION_DISPOSITION_REQUIRED',
  'EXACT_OPERATOR_AND_INVERSE_REVIEW_REQUIRED',
  'PRODUCTION_EXECUTION_NOT_AUTHORIZED',
];
const cliCodes = new Set([
  'RM_PILOT_CLI_ARGUMENTS', 'RM_PILOT_CLI_INPUT_UNAVAILABLE',
  'RM_PILOT_CLI_INPUT_LIMIT', 'RM_PILOT_CLI_INPUT_CHANGED',
  'RM_PILOT_CLI_INPUT_JSON', 'RM_PILOT_CLI_SOURCE_OUTPUT_REFUSED',
  'RM_PILOT_CLI_OUTPUT_UNAVAILABLE', 'RM_PILOT_CLI_FILE_SAFETY',
  'RM_PILOT_CLI_FAILED',
]);
class CliError extends Error {}
function fail(code) { throw new CliError(code); }
function within(path, root) {
  const tail = relative(root, path);
  return tail === '' || (!isAbsolute(tail) && tail !== '..' && !tail.startsWith('..' + sep));
}
async function exists(path) {
  try { await lstat(path); return true; }
  catch (error) { if (error.code === 'ENOENT') return false; throw error; }
}
async function plainDirectories(directory) {
  const root = parse(directory).root;
  let current = root;
  for (const part of relative(root, directory).split(sep).filter(Boolean)) {
    current = join(current, part);
    const entry = await lstat(current);
    if (!entry.isDirectory() || entry.isSymbolicLink()) fail('RM_PILOT_CLI_FILE_SAFETY');
  }
}
async function outputParent(path) {
  const parent = dirname(path);
  await plainDirectories(parent);
  if (await realpath(parent) !== parent || within(path, repository)) fail('RM_PILOT_CLI_SOURCE_OUTPUT_REFUSED');
  for (let current = parent; ; current = dirname(current)) {
    for (const marker of sourceMarkers) {
      if (await exists(join(current, marker))) fail('RM_PILOT_CLI_SOURCE_OUTPUT_REFUSED');
    }
    if (current === dirname(current)) break;
  }
  return lstat(parent);
}
function sameFile(a, b) { return a.dev === b.dev && a.ino === b.ino; }

async function writePrivate(pathValue, contents) {
  const path = resolve(pathValue);
  let handle, created;
  try {
    const parent = await outputParent(path);
    handle = await open(path, constants.O_WRONLY | constants.O_CREAT | constants.O_EXCL | (constants.O_NOFOLLOW ?? 0), 0o600);
    created = await handle.stat();
    if (!created.isFile() || created.nlink !== 1 || !sameFile(parent, await outputParent(path))) fail('RM_PILOT_CLI_FILE_SAFETY');
    await handle.chmod(0o600);
    await handle.writeFile(contents, 'utf8');
    await handle.sync();
    const entry = await lstat(path);
    if (entry.isSymbolicLink() || !sameFile(created, entry) || entry.nlink !== 1 || (entry.mode & 0o777) !== 0o600 ||
        !sameFile(parent, await outputParent(path))) fail('RM_PILOT_CLI_FILE_SAFETY');
  } catch (error) {
    // Only remove the file created by this call; never remove a replacement or
    // an existing destination after a failed exclusive open.
    if (created) {
      try { if (sameFile(created, await lstat(path))) await unlink(path); } catch {}
    }
    if (error instanceof CliError) throw error;
    fail('RM_PILOT_CLI_OUTPUT_UNAVAILABLE');
  } finally {
    await handle?.close();
  }
}

async function readPrivate(pathValue) {
  const path = resolve(pathValue);
  let handle;
  try {
    await plainDirectories(dirname(path));
    const entry = await lstat(path);
    if (!entry.isFile() || entry.isSymbolicLink() || entry.nlink !== 1) fail('RM_PILOT_CLI_FILE_SAFETY');
    handle = await open(path, constants.O_RDONLY | (constants.O_NOFOLLOW ?? 0) | (constants.O_NONBLOCK ?? 0));
    const before = await handle.stat({bigint: true});
    if (!before.isFile() || before.nlink !== 1n || BigInt(entry.dev) !== before.dev || BigInt(entry.ino) !== before.ino) fail('RM_PILOT_CLI_FILE_SAFETY');
    if (before.size > BigInt(MAX_MANIFEST_BYTES)) fail('RM_PILOT_CLI_INPUT_LIMIT');
    const chunks = [];
    const buffer = Buffer.alloc(64 * 1024);
    let bytes = 0;
    for (;;) {
      const {bytesRead} = await handle.read(buffer, 0, buffer.length, null);
      if (bytesRead === 0) break;
      bytes += bytesRead;
      if (bytes > MAX_MANIFEST_BYTES) fail('RM_PILOT_CLI_INPUT_LIMIT');
      chunks.push(Buffer.from(buffer.subarray(0, bytesRead)));
    }
    const after = await handle.stat({bigint: true});
    if (after.nlink !== 1n) fail('RM_PILOT_CLI_FILE_SAFETY');
    if (before.size !== after.size || before.mtimeNs !== after.mtimeNs || before.ctimeNs !== after.ctimeNs || after.size !== BigInt(bytes)) {
      fail('RM_PILOT_CLI_INPUT_CHANGED');
    }
    try {
      return parsePilotJson(new TextDecoder('utf-8', {fatal: true}).decode(Buffer.concat(chunks)));
    } catch { fail('RM_PILOT_CLI_INPUT_JSON'); }
  } catch (error) {
    if (error instanceof CliError) throw error;
    fail('RM_PILOT_CLI_INPUT_UNAVAILABLE');
  } finally {
    await handle?.close();
  }
}

function summaryOnly(result) {
  // Explicitly select fields. No IDs, paths, source addresses, review references,
  // raw before-images, digests or exception text can enter the CLI report.
  const consistent = result?.manifestConsistent === true &&
    ['private-review', 'disposable'].includes(result.scope) && ['preserve', 'release'].includes(result.action);
  return {
    phase: 'RM-A4D2E', manifestConsistent: consistent,
    scope: consistent ? result.scope : null,
    action: consistent ? result.action : null,
    evidenceStatus: consistent ? 'internally-consistent-unverified' : 'incomplete-or-invalid',
    productionQualified: false, projectionQualified: false, executionAuthorized: false, pilotReady: false,
    blockers: [...(consistent ? [] : ['MANIFEST_INCOMPLETE_OR_INVALID']), ...permanentBlockers],
  };
}

function argumentsFor(args) {
  if (args.length === 1 && args[0] === '--help') return {help: true};
  const result = {};
  const names = {'--template': 'template', '--review': 'review', '--output': 'output'};
  for (let i = 0; i < args.length; i += 2) {
    const name = Object.hasOwn(names, args[i]) ? names[args[i]] : null, value = args[i + 1];
    if (!name || Object.hasOwn(result, name) || !value || value.startsWith('--') || value.includes('\0')) fail('RM_PILOT_CLI_ARGUMENTS');
    result[name] = value;
  }
  if (!!result.template === !!result.review || (result.output && !result.review)) fail('RM_PILOT_CLI_ARGUMENTS');
  return result;
}

async function main(args) {
  const options = argumentsFor(args);
  if (options.help) {
    process.stdout.write('Offline RM-A4D2E private planning only. No database or network access.\n' +
      'Usage: node prepare-roadmap-preservation-pilot.mjs --template OUT\n' +
      '       node prepare-roadmap-preservation-pilot.mjs --review INPUT [--output OUT]\n' +
      'Outputs must be new files outside source repositories, in an existing directory without symlinks.\n' +
      'Input limit: 32 MiB UTF-8 JSON. Output files are created with mode 0600.\n' +
      'Exit 0: template created or internally consistent review; 2: inconsistent review; 1: input or file error.\n' +
      'Every review remains unqualified, not pilot-ready, and unauthorized for execution.\n');
    return 0;
  }
  if (options.template) {
    await writePrivate(options.template, JSON.stringify(pilotTemplate(), null, 2) + '\n');
    process.stdout.write(JSON.stringify({phase: 'RM-A4D2E', templateCreated: true,
      productionQualified: false, projectionQualified: false, executionAuthorized: false, pilotReady: false}, null, 2) + '\n');
    return 0;
  }
  const summary = summaryOnly(summarizePilotManifest(await readPrivate(options.review)));
  const report = JSON.stringify(summary, null, 2) + '\n';
  if (options.output) await writePrivate(options.output, report);
  process.stdout.write(report);
  return summary.manifestConsistent ? 0 : 2;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  main(process.argv.slice(2)).then(code => { process.exitCode = code; }).catch(error => {
    const code = error instanceof CliError && cliCodes.has(error.message) ? error.message : 'RM_PILOT_CLI_FAILED';
    process.stderr.write(code + '\n');
    process.exitCode = 1;
  });
}
