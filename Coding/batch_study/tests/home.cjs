/* The batch home page in a real browser: Today card, foldable parts, Mistake Bank and its links. SHOTS=<folder> saves pictures. */
const { chromium } = require('playwright'), fs = require('fs'), path = require('path'), http = require('http'), assert = require('assert/strict');
const root = path.resolve(__dirname, '../../..'), HOME = '/Coding/batch_study/index.html', MOD = path.join(__dirname, '../The Modules/');
const TYPE = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.json': 'application/json' };
const server = http.createServer((q, r) => { const f = path.join(root, decodeURIComponent(q.url.split('?')[0])); if (!f.startsWith(root) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) return r.writeHead(404).end(); r.setHeader('Content-Type', TYPE[path.extname(f)] || 'application/octet-stream'); fs.createReadStream(f).pipe(r); });
const DAY = 864e5, now = Date.now();
const SAVED = {
  commonplace_bat_m01: { b1: 'read', b2: 'read', step1: 'done', p1: 'got', p2: 'miss', t2: 'got', p6: 'miss' }, commonplace_bat_m01_miss: { p2: now - 3 * DAY, t2: now - 5 * DAY },
  commonplace_bat_m01_mark: { view: 'step', step: 4 }, commonplace_practice_bat01_solved: { B01: true, B02: true },
  commonplace_practice_bat01_attempts: { B01: [{ q: 'dir', ok: false, msg: 'x', t: 1 }, { q: 'dir /b', ok: true, t: 2 }], B03: [{ q: '@echo off\nmd app<b>', ok: false, msg: 'C:\\Work\\app\\src\\ is missing.', t: now - DAY }] },
  commonplace_myscripts_v1: { notes: { '03_git_auto_sync': { 2: 'my own note' } }, shown: { '03_git_auto_sync': { 2: true } }, rated: { '03_git_auto_sync': { 1: 'got', 2: 'miss' } }, ui: { sid: '01_pull', stage: 2 } },
  'cpx.marks': { [HOME]: [{ id: 'm1', kind: 'hl', text: 'Create, concatenate, extract', occ: 0, note: '', ts: 1 }] }
};
function titles(home) {   // the copies in home.js against the pages they come from
  const mod = (f) => all(fs.readFileSync(MOD + f, 'utf8'), /\{ id: "([pt]\d)", t: "([^"]+)"/g), p = fs.readFileSync(MOD + 'Batch Practice.dc.html', 'utf8'), s = fs.readFileSync(MOD + 'My Scripts.dc.html', 'utf8');
  const all = (t, re) => Object.fromEntries([...t.matchAll(re)].map((x) => [x[1], x[2]])), str = (x) => new Function('return ' + x)();
  assert.deepEqual(home.drills, { m01: mod('Module 01 · Foundations - Folders.dc.html'), m02: mod('Module 02 · Variables and Arguments.dc.html'), m03: mod('Module 03 · Decision Making.dc.html') }); assert.deepEqual(home.problems, all(p, /id: "(B\d\d)",.*?title: "([^"]+)"/g));
  const STR = /title: ("(?:[^"\\]|\\.)*")/, U = Object.fromEntries([...s.matchAll(/const (U_\w+) = \{[^\n]*/g)].map((x) => [x[1], str(STR.exec(x[0])[1])])), got = {};
  s.slice(s.indexOf('const SCRIPTS = [')).split(/\n    id: "/).slice(1).forEach((b) => {
    const units = b.slice(b.indexOf('units: ['), b.search(/\n    (parts|changes):/)); got[b.slice(0, b.indexOf('"'))] = [str(STR.exec(b)[1]), ...[...units.matchAll(/(U_\w+)|title: ("(?:[^"\\]|\\.)*")/g)].map((x) => x[1] ? U[x[1]] : str(x[2]))];
  });
  assert.deepEqual(home.scripts, got);
}
async function check(browser, name, opt) {
  const c = await browser.newContext(opt), p = await c.newPage(), errors = [], base = 'http://127.0.0.1:' + server.address().port; c.setDefaultTimeout(8000);
  await c.route(/^https:/, (r) => r.abort()); p.on('pageerror', (e) => errors.push(e.message));
  const home = (h) => p.goto('about:blank').then(() => p.goto(base + HOME + (h || ''))), text = (s) => p.locator(s).innerText(), saved = (k) => p.evaluate((k) => JSON.parse(localStorage.getItem(k)), k);
  const shot = (n) => process.env.SHOTS && p.screenshot({ path: path.join(process.env.SHOTS, 'home-' + name + '-' + n + '.png'), fullPage: true });
  const bank = () => p.locator('.mb-card h3').allInnerTexts(), wide = async () => assert.equal(await p.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
  /* nothing saved yet */
  await home(); titles(await p.evaluate(() => BAT_HOME.titles)); await wide(); await shot('new');
  assert.match(await text('.td-r.lead'), /begin/i); assert.doesNotMatch(await text('#today'), /re-solve/i); assert.ok(await p.locator('#bank-n').isHidden());
  assert.equal(await p.locator('details.part[open]').count(), 1);
  await p.locator('.mode[data-mode=bank]').click(); assert.match(await text('#bank'), /nothing to re-solve/i); await shot('bank-empty'); await p.getByText('Go to Practice').click(); assert.equal(new URL(p.url()).hash, '#practice');
  /* with saved work */
  await p.evaluate((d) => Object.keys(d).forEach((k) => localStorage.setItem(k, JSON.stringify(d[k]))), SAVED); await home();
  assert.match(await text('.td-r.lead'), /resume[\s\S]*script 4 · 15% read/i); assert.match(await text('#today'), /oldest 3 days\s*4[\s\S]*Project skeleton[\s\S]*2 \/ 6 solved[\s\S]*0_pull\.bat\s*step 2 of 4 · rebuild/);
  assert.equal(await text('#m01-brief'), '2 / 12 read'); assert.equal(await text('#m01-sum'), '3 / 20 read');
  /* folding: remembered, opened for a saved highlight, highlights follow */
  assert.ok(await p.locator('#mod-04').evaluate((d) => d.open)); await p.waitForSelector('.cpx-hl', { state: 'attached' }); await shot('learn');
  const gap = () => p.evaluate(() => Math.round(parseFloat(document.querySelector('.cpx-hl').style.top) - (document.querySelector('#mod-04 .sub').getBoundingClientRect().top + scrollY))), before = await gap();
  await p.locator('#mod-01 > summary').click(); await p.locator('#mod-02 > summary').click(); await p.waitForTimeout(500); assert.equal(await gap(), before, 'highlight follows the text');
  await home(); assert.deepEqual(await p.locator('details.part').evaluateAll((l) => l.filter((d) => d.open).map((d) => d.id)), ['mod-02', 'mod-04']);
  /* the bank: oldest first, code shown as text, why on request */
  await p.locator('#today a[href="#bank"]').click(); assert.deepEqual(await bank(), ['Write the script', 'Guard: is this a repo?', 'Wildcards', 'Project skeleton']);
  assert.match(await text('.mb-stats'), /4\s*to re-solve\s*2\s*fixed\s*3d/); assert.match(await text('.mb-card pre'), /md app<b>/); assert.equal(await p.getByText('is missing.').isVisible(), false); await p.getByText('Show why').click(); await p.getByText('is missing.').waitFor(); await wide(); await shot('bank');
  const solve = (t) => p.locator('.mb-card', { hasText: t }).getByText('Re-solve →').click(), back = () => p.getByText('<< MISTAKE BANK').click();
  /* a drill is asked again with no answer showing, and stays put once answered */
  await solve('Wildcards'); const o = p.locator('button[data-q=p2]'); await o.first().waitFor(); assert.equal(await o.evaluateAll((l) => new Set(l.map((b) => b.getAttribute('style'))).size), 1); assert.equal((await saved('commonplace_bat_m01')).p2, 'miss');
  await o.nth(0).click(); assert.equal((await saved('commonplace_bat_m01')).p2, 'miss'); assert.ok((await saved('commonplace_bat_m01_miss')).p2 > now - DAY); await o.nth(2).click(); assert.equal((await saved('commonplace_bat_m01')).p2, 'got'); await shot('drill'); await back(); await p.locator('.mb-card').first().waitFor(); assert.ok(!(await bank()).includes('Wildcards'));
  /* a practice problem opens on that problem; a script part hides my explanation and keeps the note */
  await solve('Project skeleton'); await p.getByText('Project skeleton').first().waitFor(); assert.equal(await saved('commonplace_practice_bat01_active'), 'B03'); await home('#bank');
  await solve('Guard: is this a repo?'); await p.getByText('COMPARE WITH MINE').waitFor(); assert.equal(await p.locator('textarea').first().inputValue(), 'my own note'); await p.getByText('COMPARE WITH MINE').click(); await p.getByText('MISSED', { exact: true }).last().click();
  assert.ok((await saved('commonplace_myscripts_v1')).missAt['03_git_auto_sync|2'] >= now); assert.equal((await saved('commonplace_myscripts_v1')).notes['03_git_auto_sync'][2], 'my own note');
  /* Module 02: a miss in it comes to the bank, and Today leads to the module used last */
  await p.evaluate((t) => { localStorage.setItem('commonplace_bat_m02', '{"b1":"read","t3":"miss"}'); localStorage.setItem('commonplace_bat_m02_miss', JSON.stringify({ t3: t })); localStorage.setItem('commonplace_bat_m02_mark', JSON.stringify({ view: 'brief', brief: 2, at: t + 1e9 })); }, now);
  await home('#bank'); await solve('Text or sum'); await p.locator('button:visible', { hasText: 'REVEAL ANSWER' }).click(); await p.locator('button:visible', { hasText: 'GOT IT' }).click(); assert.equal((await saved('commonplace_bat_m02')).t3, 'got'); assert.equal((await saved('commonplace_bat_m01')).t3, undefined);
  await p.evaluate((t) => localStorage.setItem('commonplace_bat_m02_mark', JSON.stringify({ view: 'brief', brief: 2, at: t + 1e9 })), now); await home('#bank'); assert.ok(!(await bank()).includes('Text or sum'));
  await home(); assert.match(await text('.td-r.lead'), /Variables & Arguments[\s\S]*Module 02 · 01_BRIEFING · card 3 · 5% read/); assert.equal(await text('#m02-sum'), '1 / 22 read'); await shot('m02');
  /* links straight into a folder of the module */
  await home(); if (!(await p.locator('#mod-01').evaluate((d) => d.open))) await p.locator('#mod-01 > summary').click(); await p.locator('#mod-01 a[href$="#open-test"]').click(); await p.locator('#sec-test').waitFor();
  assert.deepEqual((await saved('cpx.marks'))[HOME], SAVED['cpx.marks'][HOME]); assert.deepEqual(errors, []); await c.close(); console.log('PASS home page, ' + name);
}
(async () => {
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined, args: ['--no-sandbox'] });
  try { await Promise.all([check(browser, 'wide', { viewport: { width: 1100, height: 900 } }), check(browser, 'phone', { viewport: { width: 390, height: 844 }, hasTouch: true })]); }
  finally { await browser.close(); server.close(); }
})().catch((e) => { console.error(e); process.exit(1); });
