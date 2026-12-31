/* Lesson 0.3 counter experiment: the link lands on it, run twice gives 55 then 110, saved edits in other cells stay.
   Run: node Coding/Python/tests/counter-exercise.cjs */
const { chromium, devices } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path'), assert = require('assert/strict');
const ROOT = path.resolve(__dirname, '../../..');
const TYPE = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.wasm': 'application/wasm', '.woff2': 'font/woff2' };
const server = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0])); fs.readFile(f, (e, b) => { r.writeHead(e ? 404 : 200, { 'content-type': TYPE[path.extname(f)] || 'application/octet-stream' }); r.end(e ? '' : b); }); });

(async () => {
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const BASE = 'http://127.0.0.1:' + server.address().port + '/Coding/Python/', browser = await chromium.launch({ headless: true });
  const c = await browser.newContext({ ...devices['Pixel 7'], serviceWorkers: 'block' });
  await c.route(u => !u.href.startsWith('http://127.0.0.1'), r => r.abort());
  await c.addInitScript(() => localStorage.setItem('pynb_02_for_loops_code_9', 'print("my saved edit")'));
  const p = await c.newPage(), errors = []; p.on('pageerror', e => errors.push(e.message));
  await p.goto(BASE + 'lessons/Py_Lesson_0_3.html');
  assert.equal(await p.locator('a[href="../fundamentals/02_for_loops.html#np-u12"]').count(), 2);
  await p.locator('a.nb-link[href$="#np-u12"]').click();
  await p.waitForFunction(() => { const h = document.getElementById('np-u12'); return h && Math.abs(h.getBoundingClientRect().top) < innerHeight / 2; });
  assert.match(await p.locator('#np-u12').innerText(), /Counter experiment/);
  assert.match(await p.locator('#np-c10').innerText(), /my saved edit/);
  const run = async (n, want) => {
    await p.locator(`#np-c${n}`).getByRole('button', { name: /run/i }).first().click();
    await p.waitForFunction(([n, want]) => { const e = document.getElementById('np-c' + n); return e.classList.contains('ran') && new RegExp('(^|\\n)' + want + '(\\n|$)').test(e.innerText); }, [n, want], { timeout: 60000 });
  };
  await run(11, '0'); await run(12, '55'); await run(12, '110');
  assert.deepEqual(errors, []);
  console.log('PASS lesson 0.3 counter experiment: 55 then 110, saved edits kept');
  await browser.close(); server.close();
})().catch(e => { console.error(e); process.exit(1); });
