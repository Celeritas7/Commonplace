/* O4: saved sign-in with the real gate and real offline pack on a non-localhost
 * test origin. The served gate changes only its allow-list to a synthetic email;
 * the fixture manifest is rehashed. No real account, OAuth or hosted API is used.
 * Callback completion is explicitly simulated and is not physical OAuth proof. */
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { createHash } = require('node:crypto');
const { createRequire } = require('node:module');
const repo = path.resolve(__dirname, '../../..');
const app = path.resolve(__dirname, '..');
const { chromium, expect } = createRequire(path.join(repo, 'platform/package.json'))('@playwright/test');
const appPath = '/Office_work/Excel_study/';
const sessionKey = 'sb-wylxvmkcrexwfpjpbhyy-auth-token';
const markerKey = 'cp:gate:ok';
const allowedEmail = 'excel-o4-allowed@example.test';
const deniedEmail = 'excel-o4-denied@example.test';
const studyKey = 'commonplace_excel_preview_v1';
const studyValue = JSON.stringify({read:['cells'],open:[],tasks:['locate']});
const hash = data => createHash('sha256').update(data).digest('hex');
const pass = label => console.log('PASS ' + label);
const mime = {'.html':'text/html', '.js':'application/javascript', '.css':'text/css', '.json':'application/json', '.png':'image/png'};

// Snapshot every listed asset so edits in a parallel development checkout cannot
// produce a changing release during this test. The runtime gate logic is intact.
const originalInventory = JSON.parse(fs.readFileSync(path.join(app, 'offline-assets.json'), 'utf8'));
const files = new Map();
const inventory = {...originalInventory, files:originalInventory.files.map(file => {
  const filename = path.resolve(app, file.url);
  let data = fs.readFileSync(filename);
  if (file.url === '../../_lib/gate.js') {
    const source = data.toString('utf8');
    const pattern = /var ALLOW = \[[^\n]+\];/g;
    assert.equal([...source.matchAll(pattern)].length, 1, 'exactly one allow-list fixture seam');
    data = Buffer.from(source.replace(pattern, `var ALLOW = ['${hash(allowedEmail)}'];`));
  }
  files.set(new URL(file.url, 'http://fixture' + appPath).pathname, data);
  return {url:file.url, bytes:data.length, sha256:hash(data)};
})};
inventory.bytes = inventory.files.reduce((sum, file) => sum + file.bytes, 0);
inventory.revision = hash(JSON.stringify(inventory.files));
files.set(appPath + 'offline-assets.json', Buffer.from(JSON.stringify(inventory)));
files.set(appPath + 'sw.js', fs.readFileSync(path.join(app, 'sw.js')));
const server = http.createServer((request, response) => {
  let pathname = new URL(request.url, 'http://fixture').pathname;
  if (pathname === appPath) pathname += 'index.html';
  const data = files.get(pathname);
  response.writeHead(data ? 200 : 404, {'Content-Type':mime[path.extname(pathname)] || 'text/plain', 'Cache-Control':'no-store'});
  response.end(data || 'Not found');
});
async function stopServer() {
  if (server.listening) await new Promise(resolve => { server.close(resolve); server.closeAllConnections(); });
}
async function setSession(page, session, marker) {
  await page.evaluate(({sessionKey, markerKey, session, marker}) => {
    if (session === null) localStorage.removeItem(sessionKey); else localStorage.setItem(sessionKey, session);
    if (marker === null) localStorage.removeItem(markerKey); else localStorage.setItem(markerKey, marker);
  }, {sessionKey, markerKey, session, marker});
}
async function unlocked(page) {
  await expect(page.locator('html')).not.toHaveClass(/cp-locked/);
  await expect(page.locator('#cp-gate')).toHaveCount(0);
  await expect(page.locator('#excel-modes')).toBeVisible();
}
async function locked(page, denied = false) {
  await expect(page.locator('html')).toHaveClass(/cp-locked/);
  await expect(page.locator('#cp-gate')).toBeVisible();
  await expect(page.locator('#excel-modes')).not.toBeVisible();
  if (denied) await expect(page.locator('#cp-gate h1')).toHaveText('Not allowed');
  else await expect(page.getByRole('link', {name:'Continue with Google'})).toBeVisible();
}

(async () => {
  let browser;
  try {
    await new Promise((resolve, reject) => { server.once('error', reject); server.listen(0, '127.0.0.1', resolve); });
    const origin = `http://excel-o4-signin.localhost:${server.address().port}`;
    const root = origin + appPath;
    browser = await chromium.launch({headless:true,
      ...(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH ? {executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH} : {}),
      args:[`--host-resolver-rules=MAP excel-o4-signin.localhost 127.0.0.1`,
        `--unsafely-treat-insecure-origin-as-secure=${origin}`, '--no-proxy-server']});
    const context = await browser.newContext({viewport:{width:820,height:1180}});
    const external = [], errors = [];
    // Browser traffic outside the local fixture is rejected before transmission.
    // The unchanged worker can fetch only its same-origin static pack resources.
    await context.route('**/*', route => {
      const url = new URL(route.request().url());
      if (url.origin === origin) return route.continue();
      external.push(url.origin + url.pathname);
      return route.abort();
    });
    const newPage = async () => {
      const page = await context.newPage();
      page.setDefaultTimeout(15000);
      page.on('pageerror', error => errors.push(error.message));
      return page;
    };
    let page = await newPage();
    await page.goto(root);
    assert.deepEqual(await page.evaluate(() => [location.hostname, isSecureContext, !!window.__cpGate]),
      ['excel-o4-signin.localhost', true, true]);
    await locked(page);
    pass('non-localhost test origin executes the actual sign-in gate and locks an empty session');

    const allowedSession = JSON.stringify({user:{email:allowedEmail}});
    await setSession(page, allowedSession, null);
    await page.reload();
    await unlocked(page);
    assert.equal(await page.evaluate(key => localStorage.getItem(key), markerKey), allowedEmail);
    await page.waitForFunction(() => document.getElementById('excel-offline')?.dataset.state === 'available');
    await page.evaluate(({studyKey, studyValue}) => {
      localStorage.setItem(studyKey, studyValue);
      localStorage.setItem('cp-o4-unrelated-note', 'retain this unrelated note');
    }, {studyKey, studyValue});
    await page.locator('#excel-offline-download').click();
    await page.waitForFunction(() => document.getElementById('excel-offline')?.dataset.state === 'ready');
    pass('allow-listed saved session is verified without an OK marker, then the real pack downloads');

    const cdp = await context.newCDPSession(page);
    await cdp.send('Network.enable');
    await cdp.send('Network.clearBrowserCache');
    await page.close();
    await context.setOffline(true);
    await stopServer();
    page = await newPage();
    const response = await page.goto(root + 'index.html#workbooks');
    assert.ok(response?.ok() && response.fromServiceWorker());
    assert.equal(await page.evaluate(() => navigator.onLine), false);
    await unlocked(page);
    await expect(page.locator('#workbooks')).toBeVisible();
    pass('saved sign-in survives a cold offline reopen with the HTTP cache cleared and server stopped');

    // Expiry is not server authorization here: this is the existing saved-email
    // static-site curtain, with no token refresh or account grant during study.
    for (const marker of [null, deniedEmail]) {
      await setSession(page, JSON.stringify({currentSession:{user:{email:allowedEmail.toUpperCase()}}}), marker);
      await page.reload();
      await unlocked(page);
      assert.equal(await page.evaluate(key => localStorage.getItem(key), markerKey), allowedEmail);
    }
    pass('offline allow-list verification repairs missing or mismatched markers and reads legacy session shape');

    for (const session of [null, '{broken JSON', JSON.stringify({user:{}})]) {
      await setSession(page, session, allowedEmail);
      await page.reload();
      await locked(page);
    }
    await setSession(page, JSON.stringify({user:{email:deniedEmail}}), allowedEmail);
    await page.reload();
    await locked(page, true);
    assert.equal(await page.evaluate(key => localStorage.getItem(key), markerKey), null);
    pass('missing, malformed and disallowed saved identities cannot use a stale approval marker');

    await setSession(page, null, null);
    await page.reload();
    await locked(page);
    await page.getByRole('link', {name:'Continue with Google'}).click();
    await expect(page.locator('#cp-gate .g-msg')).toContainText('You are offline');
    assert.equal(new URL(page.url()).origin, origin);
    await page.getByLabel('Email', {exact:true}).fill(allowedEmail);
    await page.getByRole('button', {name:'Email me a sign-in link'}).click();
    await expect(page.locator('#cp-gate .g-msg')).toContainText('Reconnect');
    pass('offline Google and email actions explain the connection requirement without navigation or API calls');

    await setSession(page, allowedSession, allowedEmail);
    await page.reload();
    await unlocked(page);
    const other = await newPage();
    await other.goto(root);
    await unlocked(other);
    const reloaded = page.waitForEvent('load');
    await other.evaluate(key => localStorage.removeItem(key), sessionKey);
    await reloaded;
    await locked(page);
    await other.close();
    pass('removing the saved session in another tab locks the open page while offline');

    const resumer = await newPage();
    await resumer.goto(root);
    await locked(resumer);
    await setSession(resumer, allowedSession, null);
    await unlocked(page);
    await resumer.close();
    pass('ordinary signed-out pages still resume after an allowed saved session arrives in another tab');

    await page.close();
    page = await newPage();
    // These callback results are synthetic. They prove branch selection in the
    // real gate, not provider exchange, real credentials or Home Screen OAuth.
    await page.addInitScript(email => {
      window.__o4CallbackCalls = 0;
      window.supabase = {createClient:() => ({auth:{getSession:async () => {
        window.__o4CallbackCalls++;
        const valid = new URL(location.href).searchParams.get('code') === 'o4-fixture-valid';
        return {data:{session:valid ? {user:{email}} : null}, error:null};
      }}})};
    }, allowedEmail);
    await page.goto(root + 'index.html?code=o4-fixture-valid');
    await unlocked(page);
    assert.equal(await page.evaluate(() => window.__o4CallbackCalls), 1);
    pass('a successful callback result still opens the page through getSession and the allow-list');

    for (const suffix of ['?code=o4-fixture-code', '#access_token=o4-fixture-access&refresh_token=o4-fixture-refresh']) {
      await page.goto(root + 'index.html' + suffix);
      await locked(page);
      await expect(page.locator('#cp-gate .g-msg')).toContainText('Sign-in could not finish');
      await expect(page.getByRole('button', {name:'Retry sign-in return'})).toBeVisible();
      assert.equal(await page.evaluate(() => window.__o4CallbackCalls), 1);
      assert.ok(page.url().endsWith(suffix), 'failed callback stays available for explicit retry');
    }
    pass('query and fragment OAuth returns cannot bypass callback completion using a saved approval marker');

    await page.goto(root + 'index.html?from=home&error=access_denied&error_description=o4-fixture-denial#workbooks');
    await locked(page);
    await expect(page.locator('#cp-gate .g-msg')).toContainText('o4-fixture-denial');
    assert.equal(page.url(), root + 'index.html?from=home');
    const googleURL = new URL(await page.getByRole('link', {name:'Continue with Google'}).getAttribute('href'));
    assert.equal(googleURL.searchParams.get('redirect_to'), root + 'index.html?from=home');
    assert.equal(await page.evaluate(() => window.__o4CallbackCalls), 0);
    pass('failed OAuth return removes callback parameters and keeps a clean same-app retry destination');

    const retained = await page.evaluate(async ({studyKey, studyValue}) => {
      const cacheNames = ['cp-excel-study-downloads-v1', 'cp-excel-study-offline-v1'];
      const evidence = [];
      for (const name of cacheNames) {
        const cache = await caches.open(name);
        for (const request of await cache.keys()) {
          evidence.push(request.url);
          if (name === 'cp-excel-study-offline-v1') evidence.push(await (await cache.match(request)).text());
        }
      }
      return {
        study:localStorage.getItem(studyKey) === studyValue,
        note:localStorage.getItem('cp-o4-unrelated-note') === 'retain this unrelated note',
        credentialFree:!evidence.some(text => /o4-fixture-/.test(text))
      };
    }, {studyKey, studyValue});
    assert.deepEqual(retained, {study:true, note:true, credentialFree:true});
    const lesson = await page.goto(root + 'Section_1_Study.html');
    assert.ok(lesson?.ok() && lesson.fromServiceWorker());
    await expect(page.locator('html')).not.toHaveClass(/cp-locked/);
    await expect(page.locator('[data-track="cells"]')).toHaveClass(/done/);
    await expect(page.locator('[data-task="locate"]')).toBeChecked();
    assert.deepEqual(external, [], 'no hosted request was attempted');
    assert.deepEqual(errors, [], 'no uncaught page errors');
    pass('sign-in checks retain study data and keep OAuth fixture values out of offline cache keys and metadata');
    await context.close();
  } finally {
    if (browser) await browser.close();
    await stopServer();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
