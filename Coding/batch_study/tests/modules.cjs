/* Modules 02 and 03: every script does what its page says it does, then the pages themselves in a real browser. SHOTS=<folder> saves pictures. */
const { chromium } = require('playwright'), fs = require('fs'), path = require('path'), http = require('http'), assert = require('assert/strict');
const root = path.resolve(__dirname, '../../..'), DIR = '/Coding/batch_study/The Modules/'; require(root + DIR + 'bat-sim.js');
const lesson = (f) => { const h = fs.readFileSync(root + DIR + f, 'utf8'); return Object.assign(new Function(h.slice(h.indexOf('const BRIEF = ['), h.indexOf('const MC = {}')) + 'return { BRIEF, STEPS, CARDS, PRAC, TEST };')(), { page: DIR + f }); };
const M02 = lesson('Module 02 · Variables and Arguments.dc.html'), M03 = lesson('Module 03 · Decision Making.dc.html');
function play(src, file, opt, answer) {
  const sim = BAT_SIM.start(src, Object.assign({ path: 'C:\\Work\\' + file }, opt)); let v = sim.run(), n = 0;
  while (!v.ended && n++ < 9) { v = sim.answer(answer || ''); v = sim.run(); }
  assert.ok(v.ended, file); return { v, out: v.out.map((o) => o.t).join('\n').trimEnd(), files: v.drive.map((f) => f.path) };
}
/* shows: what each walkthrough script leaves in the window. choice: the question answered wrong first [id, wrong, right, words from its reason]. */
Object.assign(M02, { key: 'm02', choice: ['p2', 0, 2, 'Windows does not warn you'], shows: {
  'greet.bat': 'I live in Pune\nNow I live in Mumbai\nCity is []', 'spaces.bat': 'Wrong: []\nRight: [Asha]', 'ask.bat': 'Your name: \nHello friend',
  'sum.bat': '2+3 is text, 5 is a sum\n17 shared by 5: 3 each, 2 left\nTotal is now 6', 'args.bat': 'First:  Asha\nSecond: "Navi Mumbai"\nClean:  Navi Mumbai\nThird:  []\nAll:    Asha "Navi Mumbai"',
  'queue.bat': '[red]\n[green]\n[]\nECHO is off.', 'whereami.bat': 'I am whereami.bat\nNow in C:\\\nBack in C:\\Users\\You\\Projects',
  'envinfo.bat': 'Hello You on MY-PC\nMade a folder on your desktop\nUSERNAME=You\nUSERPROFILE=C:\\Users\\You', 'private.bat': 'Inside:  test 123\nOutside: normal []',
  'backup.bat': '        1 file(s) copied.\nSaved notes.txt as backup\\notes-copy.txt'
} });
Object.assign(M03, { key: 'm03', choice: ['p3', 0, 1, 'the IF is finished'], shows: {
  'door.bat': 'Open the door? \nFinished', 'gate.bat': 'How old are you? \nSorry, 18 and over', 'empty.bat': 'Still running\necho was unexpected at this time.', 'grade.bat': '62: Pass', 'ticket.bat': 'Free',
  'numbers.bat': 'As numbers: 10 is greater\nAs text: 9 is greater', 'check.bat': '        1 file(s) copied.', 'guard.bat': 'There is no lost.txt here', 'todo.bat': 'There is still work in notes.txt', 'report.bat': 'Message (Enter for default): \nToo early: []\nJust right: [still busy]'
} });
[M02, M03].forEach((L) => {
  assert.deepEqual([L.BRIEF.length, L.STEPS.length, L.CARDS.length, L.PRAC.length, L.TEST.length], [12, 10, 12, 9, 5]); let n = 0;
  L.STEPS.forEach((s, i) => { assert.equal(s.n, i + 1); assert.equal(play(s.src, s.file, s.sim).out, L.shows[s.file], s.file); }); L.BRIEF.forEach((b) => assert.ok(L.STEPS.some((s) => s.file === b.src), b.src));
  L.PRAC.concat(L.TEST).forEach((q) => {
    if (q.opts) { assert.equal(q.opts.length, 4); assert.ok(q.ok >= 0 && q.ok < 4); }
    const src = q.src ? q[q.src] : q.code; if (!src) return;
    const want = q.src || q.opts ? q.prints : q.ans, out = play(src, q.file || 'script.bat', q.sim).out;
    if (want) { assert.ok(q.src === 'ans' && q.id === 't5' && L === M02 ? out.startsWith(want.trimEnd()) : out === want.trimEnd(), q.id + ' prints ' + JSON.stringify(out)); if (q.opts) assert.equal(q.opts[q.ok], want); n++; }
  });
  console.log('PASS ' + L.key + ': 10 scripts and ' + n + ' question scripts do what the page says');
});
const run = (L, n, answer, sim) => { const s = L.STEPS[n - 1]; return play(s.src, s.file, Object.assign({}, s.sim, sim), answer); };
/* Module 02: the default and a typed answer, the copies, and the bug that really is one */
assert.match(run(M02, 3, 'Asha').out, /Hello Asha$/); assert.ok(run(M02, 10).files.includes('C:\\Work\\backup\\notes-copy.txt')); assert.ok(run(M02, 8).files.includes('C:\\Users\\You\\Desktop\\notes'));
assert.equal(play(M02.PRAC[3].ans, 'x.bat', null, '').out, 'Which city? \nGoing to Pune'); assert.match(play(M02.PRAC[3].ans, 'x.bat', null, 'Goa').out, /Going to Goa$/); assert.doesNotMatch(play(M02.PRAC[7].code, 'keep.bat', M02.PRAC[7].sim).out, /1 file/);
/* Module 03: the other ways through */
assert.match(run(M03, 1, 'YES').out, /The door opens\nFinished$/); assert.match(run(M03, 2, '17').out, /Sorry/); assert.match(run(M03, 2, '18').out, /Come in\nYou are 18$/); assert.equal(run(M03, 4, '', { args: ['90'] }).out, '90: Distinction'); assert.equal(run(M03, 4, '', { args: ['12'] }).out, '12: Fail');
assert.equal(run(M03, 7, '', { drive: { Work: { backup: {} } } }).out, 'The folder was already there\nNo notes.txt here'); assert.equal(run(M03, 8, '', { args: [] }).out, 'Give me a file name'); assert.equal(run(M03, 8, '', { args: ['notes.txt'] }).out, 'buy milk');
assert.equal(run(M03, 9, '', { drive: { Work: { 'notes.txt': 'rice' } } }).out, 'Nothing left to do'); assert.match(run(M03, 10, 'done soon').out, /Too early: \[\]\nJust right: \[done soon\]$/);
{ const [q, sad] = [M03.PRAC, M03.TEST[4]]; assert.match(play(q[2].code, 'x.bat').out, /^a\n'else' is not recognized/); assert.equal(play(q[3].ans, 'x.bat', { args: ['101'] }).out, 'Big'); assert.match(play(q[5].ans, 'x.bat', { args: ['"my list.txt"'] }).out, /^my list\.txt is missing$/);
  assert.equal(play(q[7].code, 'x.bat').out, 'echo was unexpected at this time.'); assert.equal(play(q[7].ans, 'x.bat', { args: ['red'] }).out, 'Stop\nChecked'); assert.equal(play(sad.ans, 'x.bat').out, 'Give me a file name'); assert.equal(play(sad.ans, 'x.bat', { args: ['no.txt'] }).out, 'There is no no.txt here'); }

const TYPE = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.json': 'application/json' };
const server = http.createServer((q, r) => { const f = path.join(root, decodeURIComponent(q.url.split('?')[0])); if (!f.startsWith(root) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) return r.writeHead(404).end(); r.setHeader('Content-Type', TYPE[path.extname(f)] || 'application/octet-stream'); fs.createReadStream(f).pipe(r); });
async function check(browser, L, name, opt) {
  const { BRIEF, STEPS, PRAC, TEST } = L, KEY = 'commonplace_bat_' + L.key;
  const c = await browser.newContext(opt), p = await c.newPage(), errors = []; c.setDefaultTimeout(8000); await c.route(/^https:/, (r) => r.abort()); p.on('pageerror', (e) => errors.push(e.message));
  const go = (h) => p.goto('about:blank').then(() => p.goto('http://127.0.0.1:' + server.address().port + encodeURI(L.page) + h)), saved = () => p.evaluate((k) => JSON.parse(localStorage.getItem(k) || '{}'), KEY);
  const shot = (n) => process.env.SHOTS && p.screenshot({ path: path.join(process.env.SHOTS, L.key + '-' + name + '-' + n + '.png'), fullPage: true }), fits = async (n) => assert.equal(await p.evaluate(() => document.documentElement.scrollWidth > innerWidth), false, n + ' is wider than the screen');
  /* every card and every script opens; a script runs in the box and can be marked done */
  await go('#open-brief'); for (let i = 0; i < 12; i++) { await p.locator('[data-pane=brief] button').nth(i).click(); assert.ok((await p.locator('[data-open=brief]').innerText()).includes(BRIEF[i].cmd)); await fits('card ' + (i + 1)); }
  await p.getByText('[ ] MARK READ').click(); assert.deepEqual(await saved(), { b12: 'read' });
  await go('#open-step');
  for (const s of STEPS) {
    await p.locator('[data-pane=step] button').nth(s.n - 1).click(); await p.locator('[data-open=step] .run').waitFor(); assert.equal(await p.locator('[data-open=step] > div > pre').innerText(), s.src); assert.ok((await p.locator('[data-open=step]').innerText()).includes((s.file === 'whereami.bat' ? 'C:\\Users\\You\\Projects> ' : 'C:\\Work> ') + (s.call || s.file))); await fits(s.file);
    if (s.n === 5) { for (let i = 0; i < 4; i++) await p.locator('[data-open=step] .step').click(); assert.match(await p.locator('[data-open=step] .win pre').innerText(), L === M02 ? /Clean:  Navi Mumbai/ : /Nothing printed/); await shot('step5'); }
  }
  assert.deepEqual(await p.evaluate(() => [document.querySelector('[data-open=step] pre'), document.querySelector('[data-open=step] .win pre') || [...document.querySelectorAll('[data-open=step] *')].find((e) => e.shadowRoot).shadowRoot.querySelector('.win pre')].map((e) => getComputedStyle(e).fontVariantLigatures)), ['none', 'none'], '== is shown as two signs');
  await p.getByText('[ ] MARK DONE').click(); assert.equal((await saved()).step10, 'done');
  /* a choice stays on screen with its reason and a Run box; a wrong one can be tried again */
  const [cq, wrong, right, words] = L.choice, o = p.locator('button[data-q=' + cq + ']'); await go('#redo-' + cq); await o.first().waitFor(); await o.nth(wrong).click(); assert.equal((await saved())[cq], 'miss'); await p.waitForTimeout(1700); assert.ok((await p.locator('[data-question]').innerText()).includes(words));
  await p.locator('[data-question] .run').waitFor(); await shot('choice'); await o.nth(right).click(); assert.equal((await saved())[cq], 'got'); await fits(cq);
  /* a written one: the answer is hidden until asked for, what was typed is kept, GOT IT goes on to the next */
  await go('#open-prac'); await p.locator('[data-strip=prac] button').nth(3).click(); assert.equal(await p.locator('[data-question]').evaluate((e) => getComputedStyle(e).borderTopColor), 'rgb(40, 49, 63)', 'the green edge of an earlier question is gone'); await p.locator('textarea').fill('set /p'); assert.equal(await p.getByText(':: ANSWER').count(), 0); await p.getByText('[ REVEAL ANSWER ]').click(); await p.locator('[data-question] .run').waitFor(); await shot('written'); await fits('p4');
  await p.locator('[data-strip=prac] button').nth(4).click(); assert.equal(await p.locator('textarea').inputValue(), ''); await p.locator('[data-strip=prac] button').nth(3).click(); assert.equal(await p.locator('textarea').inputValue(), 'set /p');
  await p.getByText('GOT IT', { exact: true }).click(); await p.getByText('Q05').waitFor(); assert.equal((await saved()).p4, 'got');
  /* every question draws, and the last page leads back to the map */
  for (const [h, list] of [['prac', PRAC], ['test', TEST]]) { await go('#open-' + h); for (let i = 0; i < list.length; i++) { await p.locator('[data-strip=' + h + '] button').nth(i).click(); assert.ok((await p.locator('[data-question] p').innerText()).includes(list[i].q.replace(/`/g, ''))); await fits(list[i].id); } }
  await p.getByText('BACK TO TREE >>').click(); await p.getByText('README.txt').waitFor(); await shot('map'); assert.deepEqual(await p.evaluate(() => Object.keys(localStorage).filter((k) => /^commonplace_bat_m/.test(k)).sort()), [KEY, KEY + '_mark', KEY + '_miss']);   // no other module's keys
  assert.deepEqual(errors, []); await c.close(); console.log('PASS ' + L.key + ' page, ' + name);
}
(async () => {
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined, args: ['--no-sandbox'] });
  try { await Promise.all([M02, M03].flatMap((L) => [check(browser, L, 'wide', { viewport: { width: 1100, height: 900 } }), check(browser, L, 'phone', { viewport: { width: 390, height: 844 }, hasTouch: true })])); }
  finally { await browser.close(); server.close(); }
})().catch((e) => { console.error(e); process.exit(1); });
