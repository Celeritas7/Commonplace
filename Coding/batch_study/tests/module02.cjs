/* Module 02: every script does what the page says it does, then the page itself in a real browser. SHOTS=<folder> saves pictures. */
const { chromium } = require('playwright'), fs = require('fs'), path = require('path'), http = require('http'), assert = require('assert/strict');
const root = path.resolve(__dirname, '../../..'), DIR = '/Coding/batch_study/The Modules/', PAGE = DIR + 'Module 02 · Variables and Arguments.dc.html';
const html = fs.readFileSync(root + PAGE, 'utf8'); require(root + DIR + 'bat-sim.js');
const { BRIEF, STEPS, CARDS, PRAC, TEST } = new Function(html.slice(html.indexOf('const BRIEF = ['), html.indexOf('const MC = {}')) + 'return { BRIEF, STEPS, CARDS, PRAC, TEST };')();
function play(src, file, opt, answer) {
  const sim = BAT_SIM.start(src, Object.assign({ path: 'C:\\Work\\' + file }, opt)); let v = sim.run(), n = 0;
  while (!v.ended && n++ < 9) { v = sim.answer(answer || ''); v = sim.run(); }
  assert.ok(v.ended, file); return { v, out: v.out.map((o) => o.t).join('\n').trimEnd(), files: v.drive.map((f) => f.path) };
}
const SHOWS = {   // what each walkthrough script leaves in the window
  'greet.bat': 'I live in Pune\nNow I live in Mumbai\nCity is []', 'spaces.bat': 'Wrong: []\nRight: [Asha]', 'ask.bat': 'Your name: \nHello friend',
  'sum.bat': '2+3 is text, 5 is a sum\n17 shared by 5: 3 each, 2 left\nTotal is now 6', 'args.bat': 'First:  Asha\nSecond: "Navi Mumbai"\nClean:  Navi Mumbai\nThird:  []\nAll:    Asha "Navi Mumbai"',
  'queue.bat': '[red]\n[green]\n[]\nECHO is off.', 'whereami.bat': 'I am whereami.bat\nNow in C:\\\nBack in C:\\Users\\You\\Projects',
  'envinfo.bat': 'Hello You on MY-PC\nMade a folder on your desktop\nUSERNAME=You\nUSERPROFILE=C:\\Users\\You', 'private.bat': 'Inside:  test 123\nOutside: normal []',
  'backup.bat': '        1 file(s) copied.\nSaved notes.txt as backup\\notes-copy.txt'
};
assert.deepEqual([BRIEF.length, STEPS.length, CARDS.length, PRAC.length, TEST.length], [12, 10, 12, 9, 5]);
STEPS.forEach((s, i) => { assert.equal(s.n, i + 1); const r = play(s.src, s.file, s.sim); assert.equal(r.out, SHOWS[s.file], s.file); if (s.file === 'backup.bat') assert.ok(r.files.includes('C:\\Work\\backup\\notes-copy.txt')); if (s.file === 'envinfo.bat') assert.ok(r.files.includes('C:\\Users\\You\\Desktop\\notes')); });
assert.match(play(STEPS[2].src, 'ask.bat', null, 'Asha').out, /Hello Asha$/); BRIEF.forEach((b) => assert.ok(STEPS.some((s) => s.file === b.src), b.src));
let checked = 0;
PRAC.concat(TEST).forEach((q) => {
  if (q.opts) { assert.equal(q.opts.length, 4); assert.ok(q.ok >= 0 && q.ok < 4); }
  const src = q.src ? q[q.src] : q.code; if (!src) return;
  const want = q.src || q.opts ? q.prints : q.ans, out = play(src, q.file || 'script.bat', q.sim).out;
  if (want) { assert.ok(out.startsWith(want.trimEnd()), q.id + ' prints ' + JSON.stringify(out)); if (q.opts) assert.equal(q.opts[q.ok], want); checked++; }
});
assert.equal(play(PRAC[3].ans, 'x.bat', null, '').out, 'Which city? \nGoing to Pune'); assert.match(play(PRAC[3].ans, 'x.bat', null, 'Goa').out, /Going to Goa$/);
assert.doesNotMatch(play(PRAC[7].code, 'keep.bat', PRAC[7].sim).out, /1 file/);   // the buggy one really fails
console.log('PASS 10 scripts and ' + (checked + 1) + ' question scripts do what the page says');

const TYPE = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.json': 'application/json' };
const server = http.createServer((q, r) => { const f = path.join(root, decodeURIComponent(q.url.split('?')[0])); if (!f.startsWith(root) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) return r.writeHead(404).end(); r.setHeader('Content-Type', TYPE[path.extname(f)] || 'application/octet-stream'); fs.createReadStream(f).pipe(r); });
async function check(browser, name, opt) {
  const c = await browser.newContext(opt), p = await c.newPage(), errors = []; c.setDefaultTimeout(8000); await c.route(/^https:/, (r) => r.abort()); p.on('pageerror', (e) => errors.push(e.message));
  const go = (h) => p.goto('about:blank').then(() => p.goto('http://127.0.0.1:' + server.address().port + encodeURI(PAGE) + h)), saved = () => p.evaluate(() => JSON.parse(localStorage.getItem('commonplace_bat_m02') || '{}'));
  const shot = (n) => process.env.SHOTS && p.screenshot({ path: path.join(process.env.SHOTS, 'm02-' + name + '-' + n + '.png'), fullPage: true }), fits = async (n) => assert.equal(await p.evaluate(() => document.documentElement.scrollWidth > innerWidth), false, n + ' is wider than the screen');
  /* every card and every script opens; a script runs in the box and can be marked done */
  await go('#open-brief'); for (let i = 0; i < 12; i++) { await p.locator('[data-pane=brief] button').nth(i).click(); assert.ok((await p.locator('[data-open=brief]').innerText()).includes(BRIEF[i].cmd)); await fits('card ' + (i + 1)); }
  await p.getByText('[ ] MARK READ').click(); assert.deepEqual(await saved(), { b12: 'read' });
  await go('#open-step');
  for (const s of STEPS) {
    await p.locator('[data-pane=step] button').nth(s.n - 1).click(); await p.locator('[data-open=step] .run').waitFor(); assert.equal(await p.locator('[data-open=step] > div > pre').innerText(), s.src); assert.ok((await p.locator('[data-open=step]').innerText()).includes((s.n === 7 ? 'C:\\Users\\You\\Projects> ' : 'C:\\Work> ') + (s.call || s.file))); await fits(s.file);
    if (s.n === 5) { for (let i = 0; i < 4; i++) await p.locator('[data-open=step] .step').click(); assert.match(await p.locator('[data-open=step] .win pre').innerText(), /Clean:  Navi Mumbai/); await shot('args'); }
  }
  await p.getByText('[ ] MARK DONE').click(); assert.equal((await saved()).step10, 'done');
  /* a choice stays on screen with its reason and a Run box; a wrong one can be tried again */
  await go('#redo-p2'); const o = p.locator('button[data-q=p2]'); await o.first().waitFor(); await o.nth(0).click(); assert.equal((await saved()).p2, 'miss'); await p.waitForTimeout(1700); await p.getByText('Windows does not warn you').waitFor();
  await p.locator('[data-question] .run').waitFor(); await shot('choice'); await o.nth(2).click(); assert.equal((await saved()).p2, 'got'); await fits('p2');
  /* a written one: the answer is hidden until asked for, what was typed is kept, GOT IT goes on to the next */
  await go('#open-prac'); await p.locator('[data-strip=prac] button').nth(3).click(); assert.equal(await p.locator('[data-question]').evaluate((e) => getComputedStyle(e).borderTopColor), 'rgb(40, 49, 63)', 'the green edge of an earlier question is gone'); await p.locator('textarea').fill('set /p'); assert.equal(await p.getByText(':: ANSWER').count(), 0); await p.getByText('[ REVEAL ANSWER ]').click(); await p.locator('[data-question] .run').waitFor(); await shot('written'); await fits('p4');
  await p.locator('[data-strip=prac] button').nth(4).click(); assert.equal(await p.locator('textarea').inputValue(), ''); await p.locator('[data-strip=prac] button').nth(3).click(); assert.equal(await p.locator('textarea').inputValue(), 'set /p');
  await p.getByText('GOT IT', { exact: true }).click(); await p.getByText('Q05').waitFor(); assert.equal((await saved()).p4, 'got');
  /* every question draws, and the last page leads back to the map */
  for (const [h, list] of [['prac', PRAC], ['test', TEST]]) { await go('#open-' + h); for (let i = 0; i < list.length; i++) { await p.locator('[data-strip=' + h + '] button').nth(i).click(); assert.ok((await p.locator('[data-question] p').innerText()).includes(list[i].q.replace(/`/g, ''))); await fits(list[i].id); } }
  await p.getByText('BACK TO TREE >>').click(); await p.getByText('README.txt').waitFor(); await shot('map'); assert.equal(await p.evaluate(() => localStorage.getItem('commonplace_bat_m01')), null);
  assert.deepEqual(errors, []); await c.close(); console.log('PASS Module 02 page, ' + name);
}
(async () => {
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined, args: ['--no-sandbox'] });
  try { await Promise.all([check(browser, 'wide', { viewport: { width: 1100, height: 900 } }), check(browser, 'phone', { viewport: { width: 390, height: 844 }, hasTouch: true })]); }
  finally { await browser.close(); server.close(); }
})().catch((e) => { console.error(e); process.exit(1); });
