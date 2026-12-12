import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {automaticMainPublicationAllowed} from '../acceptance/ea-5r7-deployment-guard.mjs';

const root = new URL('../../', import.meta.url);
const read = path => readFileSync(new URL(path, root), 'utf8');
const actual = JSON.parse(read('vercel.json'));

test('EA-5R7: review branch and production main explicitly disable Git deployments', () => {
  assert.deepEqual(actual.git.deploymentEnabled, {
    main: false, 'ea-5r7-step3-original-learning': false,
    'ea-5r7-step4-offline-inventory': false,
    'ea-5r7-step4-signed-download': false,
    'ea-5r7-step4-browser-download': false,
    'ea-5r7-step4-supplemental-sync': false,
    'ea-5r7-step4-original-sync': false,
    'claude/project-thread-23f9je': false,
  });
  assert.equal(automaticMainPublicationAllowed(actual), false);
});

test('EA-5R7: BAT publishing permission fails closed and needs explicit approval', () => {
  for (const value of [undefined, null, false, 'true', [], {}, {'*': true}, {main: 'true'}, {main: false, '*': true}]) {
    assert.equal(automaticMainPublicationAllowed({git: {deploymentEnabled: value}}), false);
  }
  assert.equal(automaticMainPublicationAllowed(undefined), false);
  assert.equal(automaticMainPublicationAllowed({git: {deploymentEnabled: {main: true}}}), true);
  assert.equal(automaticMainPublicationAllowed({git: {deploymentEnabled: true}}), true);
});

test('EA-5R7: actual workflow output denies BAT publication; both side effects are gated', () => {
  const script = fileURLToPath(new URL('platform/acceptance/ea-5r7-deployment-guard.mjs', root));
  assert.equal(execFileSync(process.execPath, [script], {encoding: 'utf8'}).trim(), 'allowed=false');
  const workflow = read('.github/workflows/bat-offline-manifest.yml');
  assert.ok(workflow.includes('id: release\n        run: node platform/acceptance/ea-5r7-deployment-guard.mjs >> "$GITHUB_OUTPUT"'));
  for (const name of ['Commit only the generated BAT list', 'Request Pages rebuild for generated commit']) {
    assert.ok(workflow.includes("      - name: " + name + "\n        if: github.event_name != 'pull_request' && steps.release.outputs.allowed == 'true'"), name);
  }
  assert.ok(workflow.indexOf('Verify downloads and browser lifecycle') < workflow.indexOf('id: release'));
});
