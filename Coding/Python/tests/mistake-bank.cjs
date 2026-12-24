/* Run: node Coding/Python/tests/mistake-bank.cjs (Playwright + Chromium required).
   The account is faked; no real Supabase call is made. */
const { chromium } = require('playwright');
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const root = path.resolve(__dirname, '../../..');
const types = {'.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css','.json':'application/json','.wasm':'application/wasm'};
const server = http.createServer((req, res) => {
  let f = path.join(root, decodeURIComponent(new URL(req.url, 'http://x').pathname));
  if (!f.startsWith(root) || !fs.existsSync(f)) { res.writeHead(404).end(); return; }
  if (fs.statSync(f).isDirectory()) f += '/index.html';
  res.setHeader('Content-Type', types[path.extname(f)] || 'application/octet-stream');
  fs.createReadStream(f).pipe(res);
});
/* stands in for _lib/supabase.js: one signed-in user, one open account mistake */
const FAKE = `window.supabase={createClient:function(){
  var rows={commonplace_mistakes:[{id:'m1',reason:'Off by one.',created_at:'2026-01-05T00:00:00Z',exercise_id:'e1',resolved:false,
    commonplace_exercises:{id:'e1',title:'Account problem',tags:[]},commonplace_attempts:{code:'print(1)'}}]};
  function q(t){var o={then:function(a,b){return Promise.resolve({data:rows[t]||[],error:null}).then(a,b)}};
    ['select','eq','order','in','contains','limit','single','insert','update','upsert','delete'].forEach(function(m){o[m]=function(){return o}});return o}
  var session={user:{id:'u1',email:'me@example.com'}};
  return {from:q,auth:{getSession:function(){return Promise.resolve({data:{session:session}})},
    onAuthStateChange:function(f){setTimeout(function(){f('SIGNED_IN',session)},0)},signOut:function(){},signInWithOtp:function(){return Promise.resolve({})}}};
}};`;

(async () => {
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}/Coding/Python/`;
  const browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});
  const errors = [];
  async function open(signedIn) {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
    await context.route(/^https:/, r => r.abort());
    if (signedIn) await context.route(/_lib\/supabase\.js/, r => r.fulfill({ contentType: 'text/javascript', body: FAKE }));
    const page = await context.newPage();
    page.on('pageerror', e => errors.push(e.message));
    return { context, page };
  }
  try {
    const { context, page } = await open(true);
    await page.goto(base + 'index.html');
    const saved = await page.evaluate(() => {
      const ex = window.PY_PRACTICE_EX[0], t = Date.parse('2026-02-01');
      const data = {
        'lsd:bank': [1, 2].map(n => ({ id: '1_2:/ vs //:d1', lesson: '1_2', name: '/ vs //', code: '6 / 3 → {{1}}', why: 'Use <code>//</code>.', at: t + n })),
        commonplace_pypractice_bank: { k1: { key: 'k1', exId: ex.id, title: ex.title, reason: 'wrong output', resolved: false, t: t + 10 },
                                       k0: { key: 'k0', exId: ex.id, title: 'done before', resolved: true, t: 1 } },
        commonplace_practice_set_demo_set_bank: { k2: { key: 'k2', exId: 'p7', title: '<img src=x onerror="window.pwned=1">', reason: 'x', resolved: false, t: t + 20, q: 'print(2)' } }
      };
      const out = {};
      for (const k in data) { out[k] = JSON.stringify(data[k]); localStorage.setItem(k, out[k]); }
      return { out, sol: ex.sol };
    });
    await page.goto(base + 'index.html#bank');
    await page.reload();
    const cards = page.locator('#mb-list .mbt-card');
    await page.waitForFunction(() => document.querySelectorAll('#mb-list .mbt-card').length === 4);
    assert.equal(await page.locator('#bank-total').textContent(), '4');
    assert.equal(await page.evaluate(() => window.pwned), undefined, 'saved text must be escaped');
    assert.equal(await page.locator('#mb-list .mbt-card a[href="practice/set.html?s=demo_set#p-p7"]').count(), 1);
    assert.equal(await page.locator('#mb-list .mbt-card a[href="fundamentals/mistake-drill.html#m=m1"]').count(), 1);
    console.log('PASS: one list from lesson drills, practice, practice sets and the account');

    await cards.filter({ hasText: '/ vs //' }).getByText('Re-solve').click();
    await page.locator('#mb-q .fd-b').first().waitFor();
    const answers = await page.evaluate(() => window.LESSON_DRILL_DATA.find(f => f.name === '/ vs //').d1.blanks.map(b => b.a));
    for (let i = 0; i < answers.length; i++) {
      await page.locator(`#mb-q .fd-b[data-b="${i}"]`).click();
      await page.locator(`#mb-q .fd-chip[data-t="${answers[i]}"]`).click();
    }
    await page.locator('#mb-q [data-a="check"]').click();
    await page.getByRole('button', { name: 'Finish ✓' }).click();
    assert.equal(await cards.count(), 3);
    console.log('PASS: lesson drill re-solved inside the tab');

    await cards.filter({ hasText: 'Warm-ups' }).getByText('Re-solve').click();
    await page.locator('#mb-solve textarea').first().fill(saved.sol);
    await page.locator('#mb-solve textarea').first().press('Control+Enter');
    await page.locator('#mb-solve').getByRole('button', { name: /Finish/ }).click({ timeout: 90000 });
    assert.equal(await cards.count(), 2);
    console.log('PASS: practice problem re-solved inside the tab');

    const after = await page.evaluate(() => ({ drills: localStorage.getItem('lsd:bank'), panel: JSON.parse(localStorage.getItem('commonplace_pypractice_bank')), set: localStorage.getItem('commonplace_practice_set_demo_set_bank') }));
    assert.equal(after.drills, saved.out['lsd:bank']);
    assert.equal(after.set, saved.out.commonplace_practice_set_demo_set_bank);
    assert.deepEqual(Object.keys(after.panel).sort(), ['k0', 'k1']);
    assert.equal(after.panel.k1.resolved, true);
    console.log('PASS: saved entries are kept; only the normal resolved flag changes');

    await page.locator('.mode[data-mode="learn"]').click();
    await page.waitForFunction(() => /Mistakes waiting/.test(document.getElementById('today-root').textContent));
    console.log('PASS: Today card shows waiting mistakes');

    await page.goto(base + 'fundamentals/mistake-drill.html#m=m1');
    await page.locator('#editor').waitFor();
    console.log('PASS: account mistake opens straight into its drill');
    await context.close();

    const out = await open(false);
    await out.page.goto(base + 'index.html#bank');
    await out.page.locator('#mb-list .mbt-empty').waitFor();
    console.log('PASS: empty bank when nothing is saved');
    await out.context.close();
    assert.deepEqual(errors, []);
    console.log('ALL MISTAKE BANK CHECKS PASSED');
  } finally { await browser.close(); server.close(); }
})().catch(e => { console.error(e); process.exit(1); });
