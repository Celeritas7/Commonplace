// Runs the actual Mechanisms page with fictional Auth/REST; every external URL is intercepted.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { chromium } = require('playwright');
const root = path.resolve(__dirname, '../../..');
const A = '10000000-0000-0000-0000-000000000001';
const B = '10000000-0000-0000-0000-000000000002';
const fixtureSDK = `
  (() => {
    let current = { user: { id: '${A}', email_confirmed_at: '2026-01-01', is_anonymous: false }, access_token: 'fixture-token-a' };
    const callbacks = [];
    window.fixtureSwitch = id => {
      current = id ? { user: { id, email_confirmed_at: '2026-01-01', is_anonymous: false }, access_token: 'fixture-token-' + id } : null;
      callbacks.forEach(callback => callback(id ? 'SIGNED_IN' : 'SIGNED_OUT', current));
    };
    window.supabase = { createClient: (origin, key, options) => {
      if (origin !== 'https://ulgrfumbwjovbjzjiems.supabase.co' || options.auth.storageKey !== 'sb-ulgrfumbwjovbjzjiems-auth-token') throw Error('Wrong project');
      return { auth: {
        getSession: async () => ({ data: { session: current } }),
        getUser: async () => ({ data: { user: current?.user } }),
        onAuthStateChange: callback => { callbacks.push(callback); return { data: { subscription: { unsubscribe() {} } } }; }
      } };
    } };
  })();`;

(async () => {
  const server = http.createServer((req, res) => {
    const file = path.resolve(root, '.' + decodeURIComponent(new URL(req.url, 'http://localhost').pathname));
    if (!file.startsWith(root + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) { res.writeHead(404).end(); return; }
    const type = file.endsWith('.html') ? 'text/html' : /\.[mc]?js$/.test(file) ? 'text/javascript' : 'text/plain';
    res.writeHead(200, { 'Content-Type': type }); res.end(fs.readFileSync(file));
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const browser = await chromium.launch({ headless: true, executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH || undefined })
    .catch(error => { server.close(); throw error; });
  const context = await browser.newContext();
  let remote = { movement_id: 1, archived: false, bookmarked: false, notes: 'Original', legacy_owner: 'unchanged' };
  let writeMode = 'reject', writes = 0;
  const unexpected = [], errors = [];
  const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': 'GET,POST,OPTIONS' };
  await context.route('**/*', async route => {
    const url = new URL(route.request().url());
    if (url.hostname === '127.0.0.1') {
      if (url.pathname === '/_lib/supabase.js') return route.fulfill({ contentType: 'text/javascript', body: fixtureSDK });
      if (url.pathname === '/_lib/progress-backup.js') return route.fulfill({ contentType: 'text/javascript', body: '' });
      return route.continue();
    }
    if (url.origin === 'https://ulgrfumbwjovbjzjiems.supabase.co') {
      if (url.pathname.startsWith('/storage/')) return route.fulfill({ contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg"/>' });
      if (url.pathname.startsWith('/rest/v1/')) {
        if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors, body: '' });
        assert.match(route.request().headers().authorization, /^Bearer fixture-token-/);
        const table = url.pathname.split('/').pop();
        if (route.request().method() === 'POST') {
          writes++;
          if (writeMode === 'reject') return route.fulfill({ status: 403, headers: cors, body: '' });
          remote = route.request().postDataJSON();
          if (writeMode === 'lost') return route.abort('failed');
          return route.fulfill({ contentType: 'application/json', headers: cors, body: JSON.stringify([remote]) });
        }
        const data = table === 'mechanisms_book_user_state' ? [remote] :
          table === 'mechanisms_book_categories' ? [{ id: 1, name: 'Fixture', sort_order: 1 }] :
          table === 'mechanisms_book_movement_categories' ? [{ movement_id: 1, category_id: 1 }] :
          [{ id: 1, number_label: '1', title: 'Fixture movement', description: 'Fictional mechanics', image_path: 'fixture.svg' }];
        return route.fulfill({ contentType: 'application/json', headers: cors, body: JSON.stringify(data) });
      }
    }
    unexpected.push(url.origin + url.pathname); return route.abort();
  });
  try {
    const page = await context.newPage(); page.on('pageerror', error => errors.push(error.message));
    await page.goto(`http://127.0.0.1:${server.address().port}/Mechanical/Brown_507_Movements/index.html`);
    await page.waitForFunction(() => document.getElementById('subtitle').textContent.includes('1 loaded'));
    await page.locator('[data-act="notes"]').click();
    await page.locator('textarea[data-id="1"]').fill('Retain before debounce');
    await page.evaluate(id => window.fixtureSwitch(id), B);
    assert.equal(await page.locator('.card').count(), 0);
    const drafts = await page.evaluate(id => Object.keys(localStorage)
      .filter(key => key.startsWith('mb:technical-drafts:v2:' + id + ':'))
      .map(key => JSON.parse(localStorage.getItem(key)))
      .filter(entry => entry.kind === 'draft').map(entry => entry.draft), A);
    assert.ok(drafts.some(draft => draft.desired.notes === 'Retain before debounce'));
    await page.locator('#reload').click();
    await page.waitForFunction(() => document.getElementById('subtitle').textContent.includes('1 loaded'));
    assert.equal(await page.locator('textarea[data-id="1"]').inputValue(), 'Original');
    assert.equal(writes, 0);
    await page.evaluate(id => window.fixtureSwitch(id), A);
    await page.locator('#reload').click();
    await page.waitForFunction(() => document.getElementById('subtitle').textContent.includes('1 loaded'));
    assert.equal(await page.locator('textarea[data-id="1"]').inputValue(), 'Retain before debounce');
    await page.locator('#retry').click();
    await page.waitForFunction(() => document.getElementById('sync-status').textContent.includes('Unable to confirm'));
    assert.equal(remote.notes, 'Original');
    assert.equal(await page.locator('#saved-1').textContent(), 'Not confirmed — draft retained');
    writeMode = 'ok'; await page.locator('#retry').click();
    await page.waitForFunction(() => document.getElementById('saved-1').textContent === 'Saved');
    assert.equal(remote.notes, 'Retain before debounce'); assert.equal(remote.legacy_owner, 'unchanged');
    await page.locator('[data-act="notes"]').click();
    writeMode = 'lost'; await page.locator('textarea[data-id="1"]').fill('Lost response note');
    await page.waitForFunction(() => document.getElementById('sync-status').textContent.includes('Save is unconfirmed'));
    const before = writes;
    await page.locator('#reconcile').click();
    await page.waitForFunction(() => document.getElementById('sync-status').textContent.includes('Changes are confirmed'));
    assert.equal(writes, before); assert.equal(remote.notes, 'Lost response note');
    // Two actual pages share recovery storage. Their competing notes remain
    // reviewable without either auto-save dispatch replacing the other version.
    const other = await context.newPage(); other.on('pageerror', error => errors.push(error.message));
    await other.goto(page.url());
    await other.waitForFunction(() => document.getElementById('subtitle').textContent.includes('1 loaded'));
    await page.locator('[data-act="notes"]').click();
    await other.locator('[data-act="notes"]').click();
    await Promise.all([
      page.locator('textarea[data-id="1"]').fill('First tab version'),
      other.locator('textarea[data-id="1"]').fill('Second tab version')
    ]);
    await page.waitForFunction(() => document.getElementById('sync-status').textContent.includes('different local drafts'));
    await other.waitForFunction(() => document.getElementById('sync-status').textContent.includes('different local drafts'));
    assert.equal(writes, before);
    for (const tab of [page, other]) {
      assert.match(await tab.locator('#variants-1').textContent(), /First tab version/);
      assert.match(await tab.locator('#variants-1').textContent(), /Second tab version/);
    }
    await other.close();
    await page.evaluate(() => window.fixtureSwitch(null));
    assert.equal(await page.locator('.card').count(), 0);
    assert.deepEqual(unexpected, []); assert.deepEqual(errors, []);
    console.log('OL3C_MECHANISMS_BROWSER_PASS');
  } finally {
    await browser.close(); await new Promise(resolve => server.close(resolve));
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
