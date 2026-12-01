/* O2: actual homepage controls, saved-file verification and interrupted downloads. */
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { createRequire } = require('node:module');
const repo = path.resolve(__dirname, '../../..');
const { chromium } = createRequire(path.join(repo, 'platform/package.json'))('playwright');
const appPath = '/Office_work/Excel_study/';
const inventory = JSON.parse(fs.readFileSync(path.join(__dirname, '../offline-assets.json'), 'utf8'));
const controls = { hold: null, fail: null, held: 0, requests: new Map() };
const pending = new Set();
const types = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png' };
const server = http.createServer((request, response) => {
  const pathname = new URL(request.url, 'http://localhost').pathname;
  controls.requests.set(pathname, (controls.requests.get(pathname) || 0) + 1);
  if (pathname === controls.hold) {
    controls.held++;
    pending.add(response);
    response.on('close', () => pending.delete(response));
    return;
  }
  if (pathname === controls.fail) {
    response.writeHead(503, { 'Content-Type': 'text/plain' }).end('Temporary test interruption');
    return;
  }
  let filename;
  try { filename = path.resolve(repo, '.' + decodeURIComponent(pathname)); }
  catch (_) { response.writeHead(400).end(); return; }
  if (!filename.startsWith(repo + path.sep)) { response.writeHead(403).end(); return; }
  if (pathname.endsWith('/')) filename = path.join(filename, 'index.html');
  try {
    const bytes = fs.readFileSync(filename);
    response.writeHead(200, { 'Content-Type': types[path.extname(filename)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
    response.end(bytes);
  } catch (_) { response.writeHead(404).end(); }
});
const pass = label => console.log('PASS ' + label);
const selector = name => '#excel-offline-' + name;
async function waitState(page, state) {
  await page.waitForFunction(expected => document.getElementById('excel-offline')?.dataset.state === expected, state);
}
async function waitIdle(page) {
  await page.waitForFunction(() => {
    const panel = document.getElementById('excel-offline');
    return panel && !['checking', 'downloading', 'pausing'].includes(panel.dataset.state);
  });
}
async function savedKeys(page) {
  return page.evaluate(async () => (await (await caches.open('cp-excel-study-downloads-v1')).keys()).map(request => request.url));
}
async function until(condition, label) {
  const deadline = Date.now() + 15000;
  while (!condition() && Date.now() < deadline) await new Promise(resolve => setTimeout(resolve, 25));
  assert.ok(condition(), label);
}
async function noReady(page) {
  assert.notEqual((await page.locator(selector('status')).innerText()).trim(), 'Ready offline');
  assert.notEqual(await page.locator('#excel-offline').getAttribute('data-state'), 'ready');
}
async function realControls(browser, root) {
  const context = await browser.newContext({ viewport: { width: 820, height: 1180 } });
  const errors = [];
  const watch = page => { page.setDefaultTimeout(15000); page.on('pageerror', error => errors.push(error.message)); };
  let page = await context.newPage();
  watch(page);
  try {
    await page.goto(root);
    await waitState(page, 'available');
    await noReady(page);
    assert.equal((await savedKeys(page)).length, 0);
    assert.match(await page.locator(selector('metrics')).innerText(), /MB|KB|bytes/i);
    assert.equal(await page.locator(selector('download')).isEnabled(), true);
    assert.equal(await page.locator('#excel-modes [role="tab"]').count(), 4);
    assert.deepEqual(await page.locator('#excel-modes [role="tab"]').allTextContents(), ['Learn', 'Practice', 'Workbooks', 'Roadmap']);
    pass('first visit shows pack size and download controls without downloading or claiming readiness');

    await page.evaluate(async () => {
      localStorage.setItem('cp-excel-o2-test-record', 'keep');
      const cache = await caches.open('cp-excel-o2-unrelated');
      await cache.put(new URL('o2-sentinel', location.href), new Response('keep'));
    });
    controls.hold = appPath + 'Section_1_Study.html';
    await page.locator(selector('download')).click();
    await waitState(page, 'downloading');
    await page.waitForFunction(async () => (await (await caches.open('cp-excel-study-downloads-v1')).keys()).length >= 2);
    await until(() => controls.held > 0, 'the real worker reached the held file');
    await page.locator(selector('pause')).focus();
    await page.keyboard.press('Enter');
    await waitState(page, 'paused');
    assert.equal(await page.evaluate(() => document.activeElement.id), 'excel-offline-download', 'keyboard focus returns to Resume after Pause settles');
    const pausedKeys = await savedKeys(page);
    assert.ok(pausedKeys.length > 0 && pausedKeys.length < inventory.files.length);
    assert.match(await page.locator(selector('download')).innerText(), /resume/i);
    await noReady(page);
    pass('Pause stops the real download and keeps completed files available for Resume');

    await page.reload();
    await waitState(page, 'incomplete');
    assert.deepEqual(await savedKeys(page), pausedKeys);
    assert.match(await page.locator(selector('download')).innerText(), /resume/i);
    await noReady(page);
    const sharedRequests = controls.requests.get('/_lib/supabase.js');
    pass('reopening a partially downloaded page rediscovers saved files and offers Resume');

    controls.hold = null;
    for (const response of pending) response.destroy();
    controls.fail = appPath + 'Section_3_Study.html';
    await page.locator(selector('download')).click();
    await page.waitForFunction(() => {
      const state = document.getElementById('excel-offline')?.dataset.state;
      return ['error', 'paused', 'incomplete'].includes(state) && !document.getElementById('excel-offline-download').disabled;
    });
    const interruptedKeys = await savedKeys(page);
    assert.ok(interruptedKeys.length > pausedKeys.length);
    assert.ok(pausedKeys.every(key => interruptedKeys.includes(key)));
    await noReady(page);
    assert.match(await page.locator(selector('download')).innerText(), /resume|retry|repair/i);
    pass('an unavailable file leaves an actionable incomplete download and retains previous progress');

    controls.fail = null;
    await page.locator(selector('download')).click();
    await waitState(page, 'ready');
    assert.equal((await page.locator(selector('status')).innerText()).trim(), 'Ready offline');
    assert.equal((await savedKeys(page)).length, inventory.files.length);
    assert.equal(controls.requests.get('/_lib/supabase.js'), sharedRequests, 'verified files are not fetched again when resuming');
    assert.equal(await page.locator(selector('pause')).isVisible(), false);
    pass('Resume fetches only missing files and reports Ready offline after complete verification');

    await page.evaluate(async () => {
      const cache = await caches.open('cp-excel-study-downloads-v1');
      const key = (await cache.keys()).find(request => new URL(request.url).pathname.endsWith('/Section_6_Charts.html'));
      if (!key) throw Error('Expected saved chart lesson');
      await cache.put(key, new Response('damaged', { headers: { 'Content-Type': 'text/html' } }));
    });
    await page.locator(selector('check')).click();
    await waitIdle(page);
    await noReady(page);
    assert.equal(await page.locator(selector('download')).isEnabled(), true);
    await page.locator(selector('download')).click();
    await waitState(page, 'ready');
    pass('Check saved files withdraws readiness for damaged bytes, and repair restores it');

    const cdp = await context.newCDPSession(page);
    await cdp.send('Network.enable');
    await cdp.send('Network.clearBrowserCache');
    await context.setOffline(true);
    await page.close();
    page = await context.newPage();
    watch(page);
    const response = await page.goto(root);
    assert.ok(response.ok() && response.fromServiceWorker());
    await waitState(page, 'ready');
    assert.equal((await page.locator(selector('status')).innerText()).trim(), 'Ready offline');
    assert.equal(await page.locator(selector('check')).isEnabled(), true);
    await page.locator(selector('check')).click();
    await waitState(page, 'ready');
    pass('cold reopen with HTTP cache cleared and network off shows a freshly verified saved pack');

    for (const viewport of [{ width: 320, height: 780 }, { width: 820, height: 1180 }]) {
      await page.setViewportSize(viewport);
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, 'no horizontal overflow at ' + viewport.width);
      const panelBounds = await page.locator('#excel-offline').boundingBox();
      assert.ok(panelBounds.width <= viewport.width && panelBounds.x >= 0);
      const checkBounds = await page.locator(selector('check')).boundingBox();
      assert.ok(checkBounds.height >= 44 && checkBounds.width >= 44, 'check control remains touch sized');
    }
    await page.locator('#mode-practice').click();
    assert.equal(await page.locator('#practice').isVisible(), true);
    assert.equal(await page.locator('#learn').isVisible(), false);
    assert.equal(await page.locator('#excel-offline').isVisible(), true);
    assert.equal(await page.evaluate(async () => localStorage.getItem('cp-excel-o2-test-record') === 'keep' &&
      await (await (await caches.open('cp-excel-o2-unrelated')).match(new URL('o2-sentinel', location.href))).text() === 'keep'), true);
    assert.deepEqual(errors, []);
    pass('phone/tablet layout, four study tabs, existing records and unrelated caches remain intact');
  } finally {
    controls.hold = null; controls.fail = null;
    for (const response of pending) response.destroy();
    await context.close();
  }
}

function installMock(initial, statusError) {
  const test = window.__offlineTest = { state: initial, statusError, downloads: 0, pauses: 0 };
  window.ExcelOffline = Object.freeze({
    status: async () => {
      if (test.statusError) throw new Error(test.statusError);
      return test.state;
    },
    download: progress => {
      test.downloads++;
      test.progress = progress;
      return new Promise((resolve, reject) => { test.resolve = resolve; test.reject = reject; });
    },
    pause: async () => { test.pauses++; return { paused: true }; }
  });
}
function status(overrides = {}) {
  return { ready: false, done: 0, total: inventory.files.length, bytes: inventory.bytes, remainingBytes: inventory.bytes,
    revision: inventory.revision, completeReady: false, completeRevision: null, previousReady: false,
    updatePending: false, reloadRecommended: false, pageRevision: null, ...overrides };
}
async function mockPage(browser, root, initial, statusError) {
  const context = await browser.newContext({ viewport: { width: 820, height: 1180 }, serviceWorkers: 'block' });
  await context.route('**/offline-entry.js', route => route.fulfill({ contentType: 'application/javascript',
    body: '(' + installMock.toString() + ')(' + JSON.stringify(initial) + ',' + JSON.stringify(statusError || null) + ');' }));
  const page = await context.newPage();
  page.setDefaultTimeout(15000);
  await page.goto(root);
  await waitIdle(page);
  return { context, page };
}
async function contractStates(browser, root) {
  let fixture = await mockPage(browser, root, status());
  try {
    const { page } = fixture;
    await page.locator(selector('download')).click();
    const knownMetrics = await page.locator(selector('metrics')).innerText();
    await page.evaluate(() => window.__offlineTest.progress({ progress: true, ready: false, file: '' }));
    assert.equal(await page.locator(selector('metrics')).innerText(), knownMetrics);
    await noReady(page);
    await page.evaluate(state => window.__offlineTest.progress({ ...state, progress: true, ready: false }), status({ done: inventory.files.length, remainingBytes: 0 }));
    await noReady(page);
    const completedMetrics = await page.locator(selector('metrics')).innerText();
    const recheck = status({ done: 4, remainingBytes: inventory.bytes - 100 });
    for (const checking of [true, false, true]) {
      await page.evaluate(({ state, checking }) => window.__offlineTest.progress({ ...state, progress: true, ready: false, ...(checking ? { checking: true } : {}) }), { state: recheck, checking });
      assert.equal(await page.locator(selector('metrics')).innerText(), completedMetrics);
      assert.equal(await page.locator(selector('progress')).evaluate(element => element.value), 100);
      assert.match(await page.locator(selector('status')).innerText(), /verif/i);
      await noReady(page);
    }
    await page.locator(selector('pause')).click();
    await page.waitForFunction(() => window.__offlineTest.pauses === 1);
    await waitState(page, 'pausing');
    assert.ok(!await page.locator(selector('download')).isVisible() || !await page.locator(selector('download')).isEnabled());
    assert.ok(!await page.locator(selector('check')).isVisible() || !await page.locator(selector('check')).isEnabled());
    await page.evaluate(state => window.__offlineTest.progress({ ...state, progress: true, ready: false }), status({ done: 4, remainingBytes: inventory.bytes - 100 }));
    await waitState(page, 'pausing');
    const partialMetrics = await page.locator(selector('metrics')).innerText();
    await page.evaluate(() => window.__offlineTest.progress({ progress: true, ready: false }));
    await waitState(page, 'pausing');
    await page.locator('#mode-practice').focus();
    await page.evaluate(() => window.__offlineTest.resolve({ ready: false, paused: true }));
    await waitState(page, 'paused');
    assert.equal(await page.evaluate(() => document.activeElement.id), 'mode-practice', 'settling download does not steal focus from study controls');
    assert.equal(await page.locator(selector('metrics')).innerText(), partialMetrics);
    assert.match(await page.locator(selector('download')).innerText(), /resume/i);
    pass('final verification cannot rewind 100% progress, heartbeat fields can be absent, and Pause settles without stealing focus');

    await page.locator(selector('download')).click();
    await page.evaluate(state => window.__offlineTest.resolve(state), status({ ready: true, done: inventory.files.length, remainingBytes: 0, completeReady: false }));
    await waitIdle(page);
    await noReady(page);
    pass('terminal file counts alone cannot claim readiness without verified complete storage');
  } finally { await fixture.context.close(); }

  const previous = 'a'.repeat(64);
  const update = status({ done: 5, remainingBytes: inventory.bytes - 100, completeRevision: previous, completeReady: true,
    previousReady: true, updatePending: true, pageRevision: previous });
  fixture = await mockPage(browser, root, update);
  try {
    const { page } = fixture;
    await noReady(page);
    assert.match(await page.locator(selector('download')).innerText(), /update|resume/i);
    assert.match(await page.locator('#excel-offline').innerText(), /previous|earlier|existing|saved (?:version|pack)/i);
    await page.locator(selector('download')).click();
    await page.evaluate(state => window.__offlineTest.resolve(state), status({ ready: true, completeReady: true,
      completeRevision: inventory.revision, done: inventory.files.length, remainingBytes: 0, reloadRecommended: true, pageRevision: previous }));
    await waitState(page, 'ready');
    assert.equal(await page.locator(selector('reload')).isVisible(), true);
    assert.equal(await page.locator(selector('reload')).isEnabled(), true);
    pass('an available older pack is distinguished from an incomplete update, with an explicit reload after completion');
  } finally { await fixture.context.close(); }

  fixture = await mockPage(browser, root, status());
  try {
    const { page } = fixture;
    const originalURL = page.url();
    await page.evaluate(() => dispatchEvent(new CustomEvent('excel-offline-worker-update', {detail:{waiting:true}})));
    assert.equal(await page.locator(selector('worker-update')).isVisible(), true);
    assert.match(await page.locator(selector('worker-update')).innerText(), /close all Excel Study windows/);
    await noReady(page);
    assert.equal(await page.evaluate(() => window.__offlineTest.downloads), 0);
    assert.equal(page.url(), originalURL, 'waiting worker does not navigate or reload the page');
    await page.evaluate(() => dispatchEvent(new CustomEvent('excel-offline-worker-update', {detail:{waiting:false}})));
    assert.equal(await page.locator(selector('worker-update')).isVisible(), false);
    await page.locator('#excel-offline-ipad-help summary').click();
    assert.match(await page.locator('#excel-offline-ipad-help').innerText(), /separate sign-ins and downloads/);
    await page.locator(selector('download')).click();
    await page.evaluate(state => window.__offlineTest.resolve(state), status({ready:true, completeReady:true,
      completeRevision:inventory.revision, done:inventory.files.length, remainingBytes:0, reloadRecommended:true}));
    await waitState(page, 'ready');
    assert.equal(await page.locator(selector('reload')).innerText(), 'Reload saved lessons');
    assert.match(await page.locator(selector('message')).innerText(), /open this page from the saved pack/);
    assert.equal(page.url(), originalURL, 'first saved pack waits for a deliberate reload');
    pass('waiting app updates stay separate from pack readiness, and a first saved pack offers a deliberate reload');
  } finally { await fixture.context.close(); }

  fixture = await mockPage(browser, root, status(), 'Offline storage did not respond. Completed files are kept. Retry.');
  try {
    const { page } = fixture;
    await noReady(page);
    assert.match(await page.locator('#excel-offline').innerText(), /storage|respond/i);
    assert.equal(await page.locator(selector('check')).isEnabled(), true);
    await page.evaluate(state => { window.__offlineTest.statusError = null; window.__offlineTest.state = state; }, status());
    await page.locator(selector('check')).click();
    await waitState(page, 'available');
    pass('storage failure is actionable and a subsequent check recovers without clearing data');
  } finally { await fixture.context.close(); }

  for (const unavailable of ['serviceWorker', 'api']) {
    const context = await browser.newContext();
    try {
      if (unavailable === 'serviceWorker') {
        await context.addInitScript(() => Object.defineProperty(navigator, 'serviceWorker', { value: undefined, configurable: true }));
      } else {
        await context.route('**/offline-entry.js', route => route.fulfill({ contentType: 'application/javascript', body: '/* Simulate unavailable offline API. */' }));
      }
      const page = await context.newPage();
      page.setDefaultTimeout(15000);
      const errors = [];
      page.on('pageerror', error => errors.push(error.message));
      await page.goto(root);
      await waitState(page, 'unsupported');
      await noReady(page);
      assert.equal(await page.locator(selector('download')).isEnabled(), false);
      assert.equal(await page.locator(selector('check')).isEnabled(), false);
      assert.equal(await page.locator('#excel-modes [role="tab"]').count(), 4);
      assert.deepEqual(errors, []);
    } finally { await context.close(); }
  }
  pass('unsupported browsers and unavailable offline API leave lessons usable with honest disabled controls');
}

(async () => {
  let browser;
  try {
    await new Promise((resolve, reject) => { server.once('error', reject); server.listen(0, '127.0.0.1', resolve); });
    const root = 'http://127.0.0.1:' + server.address().port + appPath;
    browser = await chromium.launch({ headless: true, ...(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH } : {}) });
    await realControls(browser, root);
    await contractStates(browser, root);
  } finally {
    if (browser) await browser.close();
    for (const response of pending) response.destroy();
    server.closeAllConnections();
    await new Promise(resolve => server.close(resolve));
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
