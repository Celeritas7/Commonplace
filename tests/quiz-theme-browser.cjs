/* The quiz window follows the page's theme, not the device's, in every subject that has one.
   Every text must have a contrast of at least 4:1 in dark (3.5:1 in light), in each kind of question, answered
   right and wrong, on the results and on the settings screen.
   Run: node tests/quiz-theme-browser.cjs   (QC_SHOTS=dir saves screenshots) */
const { chromium, devices } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path'), assert = require('assert/strict');
const ROOT = path.resolve(__dirname, '..');
const TYPE = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json' };
const server = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0])); fs.readFile(f, (e, b) => { r.writeHead(e ? 404 : 200, { 'content-type': TYPE[path.extname(f)] || 'application/octet-stream' }); r.end(e ? '' : b); }); });

/* in the page: is the window dark, and which texts are hard to read? */
function scan() {
  const rgb = c => { const m = c.match(/[\d.]+/g).map(Number); return [m[0], m[1], m[2], m[3] === undefined ? 1 : m[3]]; };
  const lum = c => { const f = c.slice(0, 3).map(v => (v /= 255) <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4); return .2126 * f[0] + .7152 * f[1] + .0722 * f[2]; };
  const over = (a, b) => [0, 1, 2].map(i => a[i] * a[3] + b[i] * (1 - a[3]));
  const back = e => { const s = []; for (; e; e = e.parentElement) { const c = rgb(getComputedStyle(e).backgroundColor); if (c[3]) s.push(c); if (c[3] === 1) break; } return s.reverse().reduce((b, c) => over(c, b), [255, 255, 255]); };
  const card = document.getElementById('cpq-card'), dark = lum(rgb(getComputedStyle(card).backgroundColor)) < .2, bad = [];
  card.querySelectorAll('*').forEach(e => {
    if (!e.getClientRects().length || e.closest('.cpq-tag,.cpq-done')) return;
    if (e.tagName !== 'INPUT' && ![...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim())) return;
    const b = back(e), x = lum(over(rgb(getComputedStyle(e).color), b)), y = lum(b), r = (Math.max(x, y) + .05) / (Math.min(x, y) + .05);
    if (r < (dark ? 4 : 3.5)) bad.push(r.toFixed(1) + ' ' + e.tagName + '.' + e.className + ' "' + e.textContent.slice(0, 24) + '"');
  });
  return { dark, bad: [...new Set(bad)] };
}
const PY = 'Coding/Python/lessons/Py_Lesson_8_2.html', py = t => ['cp-py-theme', t];
const CASES = [
  /* name, page, saved theme, device setting, dark?, whole quiz? */
  ['python-dark-on-light-device', PY, py('dark'), 'light', true, true],
  ['python-light-on-dark-device', PY, py('light'), 'dark', false, true],
  ['python-auto-dark', PY, py('system'), 'dark', true], ['python-auto-light', PY, py('system'), 'light', false],
  ['sql-dark', 'Coding/sql/The Modules/module-02.html', ['cp_theme', 'dark'], 'light', true, true],
  ['sql-light', 'Coding/sql/The Modules/module-02.html', ['cp_theme', 'light'], 'dark', false],
  ['maths-night', 'Maths/Algebra_Trigonometry/A1-exponents-powers.html', ['cp-maths:theme', 'night'], 'light', true, true],
  ['cpp-no-theme-dark-device', 'Coding/c_and_cpp_study/lessons/Cpp_Book_Lesson_2_2.html', null, 'dark', true],
  ['cpp-midnight', 'Coding/c_and_cpp_study/lessons/Cpp_Book_Lesson_2_2.html', 'midnight', 'light', true, true]
];

(async () => {
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const BASE = 'http://127.0.0.1:' + server.address().port + '/', browser = await chromium.launch({ headless: true }), queue = CASES.slice();
  async function one([name, url, saved, device, dark, full]) {
    const c = await browser.newContext({ ...devices['Pixel 7'], colorScheme: device, serviceWorkers: 'block' });
    await c.route(u => !u.href.startsWith('http://127.0.0.1'), r => r.abort());
    if (Array.isArray(saved)) await c.addInitScript(([k, v]) => localStorage.setItem(k, v), saved);
    const p = await c.newPage(); await p.goto(BASE + url, { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.CPQuiz, null, { timeout: 15000 });
    if (typeof saved === 'string') await p.evaluate(t => document.documentElement.setAttribute('data-theme', t), saved);
    const seen = new Set(), look = async what => { await p.evaluate(() => document.getAnimations().forEach(a => { try { a.finish(); } catch (e) { /* an endless one */ } })); const s = await p.evaluate(scan); assert.equal(s.dark, dark, `${name}: ${what} should be ${dark ? 'dark' : 'light'}`); assert.deepEqual(s.bad, [], `${name}: ${what}`); seen.add(what); };
    const shot = async n => { if (process.env.QC_SHOTS) await p.screenshot({ path: path.join(process.env.QC_SHOTS, `quiz-${name}-${n}.png`) }); };
    /* sample questions in the bank's own shape, with code inside the text; only the drawing is tested */
    await p.evaluate(() => {
      const mcq = i => ({ type: 'mcq', html: true, q: `What does <code>__init__</code> return? (${i})`, options: ['<code>None</code>', 'self', 'a tuple'], answer: 0, why: 'It returns <code>None</code>.' });
      const sample = [mcq(1), mcq(2), { type: 'fill', q: 'Fill it', parts: ['x = ', { blank: 0 }], blanks: [{ a: '1' }], why: 'One.' }, { type: 'fill', q: 'Fill it in', prose: true, parts: ['A class is a ', { blank: 0 }], blanks: [{ a: 'plan' }], why: 'A plan.' },
        { type: 'match', q: 'Match', codeLeft: true, pairs: [['a', 'one'], ['b', 'two'], ['c', 'three']], why: 'Done.' }];
      Object.defineProperty(window, 'CP_QUIZ_BANK', { configurable: true, get: () => sample, set() {} });
      Object.defineProperty(window, 'CP_QUIZ_VARY', { configurable: true, get: () => null, set() {} });   // and its changing questions: only the samples here
        // the page's own bank may still be loading
    });
    await p.evaluate(() => { const lc = window.CPLessonCheck; window.CPLessonCheck = null; CPQuiz.open(); window.CPLessonCheck = lc; });
    await p.locator('.cpq-setup').waitFor(); await look('settings'); await p.locator('.cpq-stress').click(); await look('stress mode on'); await p.locator('.cpq-stress').click();
    if (full) {
      await p.evaluate(() => { CPQuiz.close(); CPQuiz.check({ count: 5, pass: 4 }); });
      const count = {};
      for (let n = 0; n < 5; n++) {
        await p.locator('.cpq-ask').waitFor(); const kind = await p.evaluate(() => document.querySelector('.cpq-opt') ? 'mcq' : document.querySelector('.cpq-in') ? 'fill' : 'match');
        await look(kind); if (kind === 'mcq' && n < 2) await shot('question');
        const wrong = (count[kind] = (count[kind] || 0) + 1) === 1;   // the first of each kind wrong, the next right
        if (kind === 'mcq') await p.locator(wrong ? '.cpq-opt:not([data-o="0"])' : '.cpq-opt[data-o="0"]').first().click();
        else if (kind === 'fill') { for (const i of await p.locator('.cpq-in').all()) await i.fill(wrong ? 'zz' : await p.evaluate(() => document.querySelector('.cpq-prose') ? 'plan' : '1')); await look('fill, typed'); await p.keyboard.press('Enter'); }
        else await p.evaluate(() => { const L = [...document.querySelectorAll('[data-l]')]; L.forEach(l => { l.click(); document.querySelector(`[data-r="${l.dataset.l}"]`).click(); }); });
        await p.locator('.cpq-why').waitFor(); await look(kind + (kind === 'match' ? ' done' : wrong ? ' wrong' : ' right')); if (kind === 'mcq' && wrong) await shot('answer');
        await p.locator('#cpq-card [data-a=next]').click();
      }
      await p.locator('.cpq-score').waitFor(); await look('results'); await shot('results');
    }
    await c.close(); console.log(`PASS ${name}: ${dark ? 'dark' : 'light'} — ${[...seen].join(', ')}`);
  }
  await Promise.all([0, 1, 2].map(async () => { while (queue.length) await one(queue.shift()); }));
  await browser.close(); server.close();
})().catch(e => { console.error(e); process.exit(1); });
