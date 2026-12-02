/* O1: exercise the real standalone worker, manifest and pages, not G0. */
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { spawn } = require('node:child_process');
const { createRequire } = require('node:module');
const repo = path.resolve(__dirname, '../../..');
const { chromium } = createRequire(path.join(repo, 'platform/package.json'))('playwright');
const inventory = JSON.parse(fs.readFileSync(path.join(__dirname, '../offline-assets.json'), 'utf8'));
const origin = 'http://127.0.0.1:4179';
const root = origin + '/Office_work/Excel_study/';
const server = spawn('python3', ['-m','http.server','4179','--bind','127.0.0.1','--directory',repo], {stdio:'ignore'});
const lessons = inventory.files.filter(f => /^Section_.*\.html$/.test(f.url));
const check = (condition, label) => { assert.ok(condition, label); console.log('PASS ' + label); };
(async () => {
  let browser;
  try {
    for (let i = 0; i < 100; i++) {
      try { if ((await fetch(root)).ok) break; } catch (_) {}
      if (i === 99) throw Error('Test HTTP server unavailable');
      await new Promise(r => setTimeout(r, 100));
    }
    browser = await chromium.launch({headless:true,
      ...(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH ? {executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH} : {})});
    const context = await browser.newContext({viewport:{width:820,height:1180}});
    let page = await context.newPage();
    await page.goto(root);
    await page.locator('#excel-modes').waitFor();
    check(await page.locator('link[rel="manifest"]').getAttribute('href') === 'pwa/manifest.json', 'actual home has Excel installation identity');
    check(inventory.version === 5 && lessons.length === 14 &&
      ['Section_7_Study.html', 'Section_7_Transform.html', 'Section_7_Combine.html', 'Section_7_Refresh.html'].every(name => lessons.some(f => f.url === name)) &&
      inventory.files.every(f => !/VBA_macros|platform\//.test(f.url)), 'seven-section inventory includes 14 lesson pages and excludes VBA and G0');
    const initial = await page.evaluate(() => ExcelOffline.status());
    check(!initial.ready && initial.done === 0 && initial.bytes === inventory.bytes, 'fresh install has no false readiness');
    check(await page.evaluate(async () => {
      const registration = await navigator.serviceWorker.getRegistration(location.href);
      return registration.scope === new URL('./', location.href).href &&
        !await navigator.serviceWorker.getRegistration(new URL('../VBA_macros/', location.href));
    }), 'worker scope is Excel only');
    await page.evaluate(async () => {
      localStorage.setItem('cp-excel-o1-test-record', 'keep');
      const cache = await caches.open('cp-excel-o1-test-unrelated');
      await cache.put(new URL('sentinel', location.href), new Response('keep'));
    });
    const downloaded = await page.evaluate(() => ExcelOffline.download());
    check(downloaded.ready && downloaded.completeReady && downloaded.done === inventory.files.length && downloaded.remainingBytes === 0 && downloaded.revision === inventory.revision, 'every saved file verified before complete promotion');
    await page.evaluate(async () => {
      const cache = await caches.open('cp-excel-study-downloads-v1');
      const key = (await cache.keys()).find(r => new URL(r.url).pathname.endsWith('/Section_6_Charts.html'));
      if (!key) throw Error('Expected saved chart page');
      await cache.put(key, new Response('corrupted', {headers:{'Content-Type':'text/html'}}));
    });
    const damaged = await page.evaluate(() => ExcelOffline.status());
    check(!damaged.ready && !damaged.completeReady && damaged.remainingBytes > 0, 'corrupted saved bytes withdraw readiness');
    const repaired = await page.evaluate(() => ExcelOffline.download());
    check(repaired.ready && repaired.completeReady, 'verified resume restores complete pack');
    const cdp = await context.newCDPSession(page);
    await cdp.send('Network.enable');
    await cdp.send('Network.clearBrowserCache');
    await context.setOffline(true);
    await page.close();
    page = await context.newPage();
    const errors = [];
    let workerScripts = new Set();
    page.on('pageerror', e => errors.push(e.message));
    page.on('response', r => {
      if (r.fromServiceWorker() && r.ok()) workerScripts.add(new URL(r.url()).pathname);
    });
    let response = await page.goto(root);
    check(response.ok() && response.fromServiceWorker(), 'cold home navigation served by worker with network off');
    await page.locator('#excel-modes').waitFor();
    const cold = await page.evaluate(() => ExcelOffline.status());
    check(cold.ready && cold.completeReady && cold.revision === inventory.revision, 'offline status re-hashes complete pack');
    for (const f of lessons) {
      workerScripts = new Set();
      response = await page.goto(root + f.url);
      check(response.ok() && response.fromServiceWorker() && /Excel Study/.test(await page.title()), 'cold offline lesson ' + f.url);
      check(workerScripts.has(new URL('excel-curriculum.js', root).pathname), 'curriculum script served by worker for ' + f.url);
    }
    check(errors.length === 0, 'no uncaught page errors across offline lessons: ' + errors.join('; '));
    check(await page.evaluate(async () => localStorage.getItem('cp-excel-o1-test-record') === 'keep' &&
      await (await (await caches.open('cp-excel-o1-test-unrelated')).match(new URL('sentinel',location.href))).text() === 'keep'), 'existing storage and unrelated cache retained');
    await context.close();
  } finally { if (browser) await browser.close(); server.kill(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
