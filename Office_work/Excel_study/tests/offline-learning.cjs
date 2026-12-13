/* O3: cold offline study and real workbook downloads in the standalone app.
 * No hosted service, identity injection or changes to production study records. */
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { createRequire } = require('node:module');
const repo = path.resolve(__dirname, '../../..');
const app = path.resolve(__dirname, '..');
const { chromium } = createRequire(path.join(repo, 'platform/package.json'))('playwright');
const inventory = JSON.parse(fs.readFileSync(path.join(app, 'offline-assets.json'), 'utf8'));
const lessons = inventory.files.filter(file => /^Section_.*\.html$/.test(file.url));
const selected = process.argv.slice(2);
assert.ok(selected.length === 0 || selected.length === 2 && selected[0] === '--suite' &&
  ['core', 'advanced', 'imports', 'transforms', 'combine', 'queries', 'workbooks'].includes(selected[1]), 'Usage: node offline-learning.cjs [--suite core|advanced|imports|transforms|combine|queries|workbooks]');
const suites = selected.length ? [selected[1]] : ['core', 'advanced', 'imports', 'transforms', 'combine', 'queries', 'workbooks'];
const mime = {'.html':'text/html', '.js':'application/javascript', '.css':'text/css', '.json':'application/json', '.png':'image/png'};
const check = (condition, label) => { assert.ok(condition, label); console.log('PASS ' + label); };
function workbookCoverage(records, mode) {
  assert.equal(records.length, 94, mode + ': workbook download count');
  assert.equal(new Set(records.map(file => file.filename)).size, 90, mode + ': unique workbook releases');
  const entrypoints = [...new Set(records.map(file => file.key.split('/')[0]))].sort();
  const workbookLessons = lessons.filter(file => !['Section_7_Study.html', 'Section_7_Transform.html', 'Section_7_Combine.html', 'Section_7_Refresh.html'].includes(file.url));
  assert.equal(workbookLessons.length, 10, mode + ': preserved workbook lesson count');
  assert.deepEqual(entrypoints, workbookLessons.map(file => file.url).sort(), mode + ': every existing workbook panel is exercised');
}
const server = http.createServer((request, response) => {
  let pathname, filename;
  try {
    pathname = decodeURIComponent(new URL(request.url, 'http://localhost').pathname);
    filename = path.resolve(repo, '.' + pathname);
  } catch (_) { response.writeHead(400).end(); return; }
  if (!filename.startsWith(repo + path.sep)) { response.writeHead(403).end(); return; }
  if (pathname.endsWith('/')) filename = path.join(filename, 'index.html');
  try {
    const bytes = fs.readFileSync(filename);
    response.writeHead(200, {'Content-Type':mime[path.extname(filename)] || 'application/octet-stream', 'Cache-Control':'no-store'});
    response.end(bytes);
  } catch (_) { response.writeHead(404).end(); }
});
async function stopServer() {
  if (!server.listening) return;
  await new Promise(resolve => {
    server.close(resolve);
    server.closeAllConnections();
  });
}

// Verify each page's declared script and stylesheet dependencies, not just its
// HTML. The inventory builder separately rejects missing/external references.
function dependencies(filename, root) {
  const html = fs.readFileSync(path.join(app, filename), 'utf8');
  const result = new Set();
  for (const match of html.matchAll(/<(script|link)\b([^>]*?)>/gi)) {
    const attrs = Object.fromEntries([...match[2].matchAll(/([\w-]+)\s*=\s*(["'])(.*?)\2/g)].map(m => [m[1].toLowerCase(), m[3]]));
    const relative = match[1].toLowerCase() === 'script' ? attrs.src :
      (attrs.rel || '').split(/\s+/).includes('stylesheet') ? attrs.href : null;
    if (relative) result.add(new URL(relative, new URL(filename, root)).href);
  }
  return result;
}

(async () => {
  let browser;
  const errors = [], offlineFailures = [], visited = new Set();
  try {
    await new Promise((resolve, reject) => { server.once('error', reject); server.listen(0, '127.0.0.1', resolve); });
    const root = `http://127.0.0.1:${server.address().port}/Office_work/Excel_study/`;
    const knownURLs = new Set(inventory.files.map(f => new URL(f.url, root).href));
    browser = await chromium.launch({headless:true,
      ...(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH ? {executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH} : {})});

    let baseline;
    if (suites.includes('workbooks')) {
      // A separate context prevents the reference run from warming the offline
      // learner's page, HTTP cache or application state.
      const online = await browser.newContext({viewport:{width:820,height:1180}, serviceWorkers:'block', acceptDownloads:true});
      try {
        const page = await online.newPage();
        page.setDefaultTimeout(15000);
        page.on('pageerror', error => errors.push('online: ' + error.message));
        const navigate = async file => {
          await page.goto('about:blank');
          const response = await page.goto(root + file);
          assert.ok(response?.ok() && !response.fromServiceWorker(), 'online reference page ' + file);
        };
        baseline = await require('./offline-workbooks.cjs')({page, root, navigate, check, offline:false});
        workbookCoverage(baseline, 'online');
        check(true, 'online reference covers 90 released workbooks and all 10 workbook lesson entry points');
      } finally { await online.close(); }
    }

    const context = await browser.newContext({viewport:{width:820,height:1180}, acceptDownloads:true});
    let page = await context.newPage();
    page.setDefaultTimeout(15000);
    page.on('pageerror', error => errors.push('prepare: ' + error.message));
    await page.goto(root);
    await page.waitForFunction(() => document.getElementById('excel-offline')?.dataset.state === 'available');
    await page.evaluate(async () => {
      localStorage.setItem('cp-excel-o3-existing-record', 'keep');
      const unrelated = await caches.open('cp-excel-o3-unrelated');
      await unrelated.put(new URL('o3-sentinel', location.href), new Response('keep'));
    });
    await page.locator('#excel-offline-download').click();
    await page.waitForFunction(() => document.getElementById('excel-offline')?.dataset.state === 'ready');
    check(await page.locator('#excel-offline-status').textContent() === 'Ready offline', 'real homepage download completes before offline study');
    const cdp = await context.newCDPSession(page);
    await cdp.send('Network.enable');
    await cdp.send('Network.clearBrowserCache');
    await page.close();
    await context.setOffline(true);
    await stopServer();
    check(!server.listening, 'network is disabled and the source server is stopped before reopening');

    page = await context.newPage();
    page.setDefaultTimeout(15000);
    page.on('pageerror', error => errors.push('offline: ' + error.message));
    page.on('requestfailed', request => {
      const url = new URL(request.url()); url.search = ''; url.hash = '';
      if (knownURLs.has(url.href)) offlineFailures.push(url.href + ': ' + request.failure()?.errorText);
    });
    let served = new Set();
    page.on('response', response => {
      const url = new URL(response.url()); url.search = ''; url.hash = '';
      if (response.ok() && response.fromServiceWorker()) served.add(url.href);
      else if (knownURLs.has(url.href)) offlineFailures.push(url.href + ': HTTP ' + response.status() + ', worker=' + response.fromServiceWorker());
    });
    const navigate = async file => {
      // A different hash on the current document is not a cold navigation.
      // Unload it first so even a return to the launcher exercises the worker.
      await page.goto('about:blank');
      served = new Set();
      const response = await page.goto(root + file);
      const filename = new URL(file || 'index.html', root).pathname.split('/').pop() || 'index.html';
      assert.ok(response?.ok() && response.fromServiceWorker(), 'cold offline navigation ' + filename);
      for (const url of dependencies(filename, root))
        assert.ok(served.has(url), 'offline dependency served by worker: ' + new URL(url).pathname);
      assert.equal(await page.evaluate(() => navigator.onLine), false);
      visited.add(filename);
    };
    await navigate('index.html');
    await page.waitForFunction(() => document.getElementById('excel-offline')?.dataset.state === 'ready');
    check(await page.evaluate(() => fetch('/__excel_o3_uncached_probe', {cache:'no-store'}).then(() => false, () => true)),
      'an uncached request fails while the verified homepage opens offline');

    if (suites.includes('core')) await require('./offline-core.cjs')({page, root, navigate, check});
    if (suites.includes('advanced')) await require('./offline-advanced.cjs')({page, root, navigate, check});
    if (suites.includes('imports')) await require('./offline-import.cjs')({page, root, navigate, check});
    if (suites.includes('transforms')) await require('./offline-transform.cjs')({page, root, navigate, check});
    if (suites.includes('combine')) await require('./offline-combine.cjs')({page, root, navigate, check});
    if (suites.includes('queries')) await require('./offline-query.cjs')({page, root, navigate, check});
    if (['core', 'advanced', 'imports', 'transforms', 'combine', 'queries'].every(suite => suites.includes(suite))) {
      // Workbook navigation must not fill a gap in interactive coverage.
      check(lessons.length === 14 && lessons.every(file => visited.has(file.url)), 'all 14 interactive lesson pages exercised after a cold offline reopen');
    }
    if (suites.includes('workbooks')) {
      const offline = await require('./offline-workbooks.cjs')({page, root, navigate, check, offline:true});
      workbookCoverage(offline, 'offline');
      assert.deepEqual(offline, baseline, 'every offline download must match the online filename, size and SHA-256');
      check(true, '94 real offline downloads exactly match the online reference and published release pins');
    }
    await navigate('index.html#workbooks');
    await page.waitForFunction(() => document.getElementById('excel-offline')?.dataset.state === 'ready');
    check(await page.locator('#workbooks').isVisible(), 'offline return links reach the unchanged workbook launcher');
    check(await page.evaluate(async () => localStorage.getItem('cp-excel-o3-existing-record') === 'keep' &&
      await (await (await caches.open('cp-excel-o3-unrelated')).match(new URL('o3-sentinel', location.href))).text() === 'keep'),
      'offline lesson and workbook use retain existing records and unrelated cache data');
    assert.deepEqual(errors, [], 'no uncaught script errors');
    assert.deepEqual(offlineFailures, [], 'all requested pack assets remain available from the worker');
    check(true, 'no uncaught script errors or failed pack-asset requests');
    await context.close();
  } finally {
    if (browser) await browser.close();
    await stopServer();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
