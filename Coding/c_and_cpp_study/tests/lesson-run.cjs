#!/usr/bin/env node
/* Browser checks for the Run box in C/C++ lessons (lib/lesson-run.js), on a phone (Pixel 7, touch) and on desktop, against the
   repo served on 127.0.0.1. Needs Playwright (NODE_PATH); CHROMIUM_PATH picks another Chromium.
   The run service (Supabase function code-exec) is played by this file: nothing is sent out, and the real service is NOT tested.
   Covers: a box under each exercise of the two pilot lessons and none elsewhere; the page's text and sentence numbers are the
   same with and without the boxes; what is sent; output, compile errors, crashes, endless loops, service errors, signed out,
   offline; program input; Stop and late answers; typing help; code kept over a reload; other saved data untouched.
   Screenshots go to $QC_SHOTS when it is set. */
'use strict';
const { chromium, devices } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path'), assert = require('node:assert/strict');
const ROOT = path.resolve(__dirname, '../../..'), DIR = '/Coding/c_and_cpp_study/lessons/', SHOTS = process.env.QC_SHOTS;
if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
const source = fs.readFileSync(path.join(ROOT, 'Coding/c_and_cpp_study/lib/lesson-run.js'), 'utf8');
assert.ok(!/\(\?<[=!]/.test(source), 'no regex lookbehind: older iPhones cannot run it');

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css', '.json': 'application/json', '.woff2': 'font/woff2' };
const server = http.createServer((req, res) => {
  const f = path.join(ROOT, path.normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname)));
  if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end('not found'); }
  res.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
  fs.createReadStream(f).pipe(res);
});
const b64 = v => Buffer.from(JSON.stringify(v)).toString('base64url'), now = Math.floor(Date.now() / 1000);
const user = { id: '00000000-0000-4000-8000-000000000001', email: 'reader@example.invalid', aud: 'authenticated', role: 'authenticated', app_metadata: {}, user_metadata: {}, created_at: new Date().toISOString() };
const session = { access_token: b64({ alg: 'HS256', typ: 'JWT' }) + '.' + b64({ sub: user.id, exp: now + 36000, aud: 'authenticated', role: 'authenticated' }) + '.fixture', refresh_token: 'fixture', token_type: 'bearer', expires_in: 36000, expires_at: now + 36000, user };
const AUTH = 'sb-wylxvmkcrexwfpjpbhyy-auth-token', CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*', 'Access-Control-Allow-Methods': '*' };
const ok = (id, o) => ({ status: { id, description: 'fixture' }, stdout: '', stderr: '', compile_output: '', exit_code: 0, ...o });

async function open(browser, BASE, opts, file, { signedIn = true, block = false } = {}) {
  const context = await browser.newContext({ ...opts, serviceWorkers: 'block' }), page = await context.newPage();
  const t = { context, page, sent: [], writes: [], errors: [], answer: ok(3, { stdout: 'hi\n' }), http: 200, delay: 0 };
  page.on('pageerror', e => t.errors.push(e.message));
  await context.route(u => !u.href.startsWith(BASE), async r => {
    const q = r.request(), u = q.url();
    if (q.method() === 'OPTIONS') return r.fulfill({ status: 200, headers: CORS });
    if (u.includes('/functions/v1/code-exec')) {
      t.sent.push(q.postDataJSON()); t.auth = q.headers().authorization;
      const a = t.answer, s = t.http; if (t.delay) await new Promise(x => setTimeout(x, t.delay));
      return r.fulfill({ status: s, headers: { ...CORS, 'Content-Type': 'application/json' }, body: JSON.stringify(a) }).catch(() => {});
    }
    if (u.includes('/rest/v1/')) { if (q.method() !== 'GET') t.writes.push(u); return r.fulfill({ status: 200, headers: { ...CORS, 'Content-Type': 'application/json' }, body: '[]' }); }
    return r.abort();
  });
  if (block) await context.route('**/lib/lesson-run.js', r => r.fulfill({ contentType: 'text/javascript', body: '' }));
  await context.addInitScript(([k, v]) => { if (v) localStorage.setItem(k, v); else localStorage.removeItem(k); }, [AUTH, signedIn ? JSON.stringify(session) : '']);
  t.go = async () => { await page.goto(BASE + DIR + file); await page.waitForSelector('.lr-ui'); await page.waitForFunction(() => window.__cpx && window.supabase); await page.waitForTimeout(500); };
  await t.go();
  return t;
}
const textOf = p => p.evaluate(() => JSON.stringify([document.querySelector('.page').innerText.length && document.querySelector('.page').textContent, [...document.querySelectorAll('.lr-s')].map(e => [e.dataset.id, e.textContent])]));

async function lesson(browser, BASE, device, opts, file, C) {
  const tag = device + ' ' + (C ? 'C 6.1' : 'C++ 2.9'), phone = !!opts.hasTouch, KEY = 'lr:run:' + file;
  const plain = await open(browser, BASE, opts, file, { block: true }), before = await textOf(plain.page); await plain.context.close();
  const t = await open(browser, BASE, opts, file), { page } = t;
  assert.equal(await page.locator('.exercise .lrun').count(), 3, tag);
  assert.equal(await textOf(page), before, tag + ': the boxes changed the page text or sentence numbers');
  const mine = () => page.evaluate(f => ['lr:flags:' + f, 'cpx.bookmarks', 'cpx.marks', 'lr:pref'].map(k => localStorage.getItem(k)).join('\n'), file);
  await page.evaluate(f => { localStorage.setItem('lr:flags:' + f, '[{"id":"1:0","text":"older flag","at":1}]'); localStorage.setItem('cpx.bookmarks', '[{"id":"b1"}]'); localStorage.setItem('cpx.marks', '[{"id":"m1"}]'); }, file);
  const others = await mine();

  const box = page.locator('.lrun').nth(0), $ = s => box.locator(s), press = l => (phone ? l.tap() : l.click());
  const ta = $('.code'), say = $('.say'), out = $('.out');
  const says = async re => { await page.waitForFunction(([r]) => new RegExp(r).test(document.querySelector('.lrun').shadowRoot.querySelector('.say').textContent), [re.source]).catch(async () => assert.match(await say.innerText(), re, tag)); };
  const saved = () => page.evaluate(k => JSON.parse(localStorage.getItem(k) || '{}'), KEY);
  const code = async s => { await ta.fill(s); };

  /* start and typing help */
  await press($('.open'));
  const mascot = v => page.waitForFunction(v => getComputedStyle(document.querySelector('.pixel-companion,.bit-companion')).visibility === v, v, { timeout: 5000 }).catch(() => assert.fail(tag + ': the mascot should be ' + v));
  await mascot('hidden');   // or it would cover the code
  await ta.evaluate(e => e.blur()); await mascot('visible');
  await ta.focus();
  assert.match(await ta.inputValue(), C ? /^#include <stdio\.h>[\s\S]*int main\(void\) \{\n {4}\n/ : /^#include <iostream>[\s\S]*int main\(\) \{\n {4}\n/);
  assert.deepEqual(await saved(), {}, tag + ': the untouched start is not saved');
  await page.keyboard.type('int x = 5;'); assert.match(await ta.inputValue(), /\{\n {4}int x = 5;\n {4}return 0;/, tag + ': the caret waits inside main');
  await code(''); await ta.focus(); await page.keyboard.type('if (x) {'); await page.keyboard.press('Enter'); await page.keyboard.type('y;'); await page.keyboard.press('Enter'); await page.keyboard.type('}');
  assert.equal(await ta.inputValue(), 'if (x) {\n    y;\n}', tag + ': indents after { and back at }');
  await code('puts(“a”); i—; c = ‘b’;'); assert.equal(await ta.inputValue(), 'puts("a"); i--; c = \'b\';', tag + ': phone quotes and dashes');
  assert.equal(await $('.keys').isVisible(), phone);
  if (phone) { await code(''); await press($('.keys button').nth(2)); await press($('.keys button').nth(1)); assert.equal(await ta.inputValue(), '{;}'); }

  /* a good run: what is sent, what is shown */
  await code('int main() { say("hi"); }'); await press($('.run')); await says(/^Done\.$/);
  assert.deepEqual(t.sent.pop(), { source_code: 'int main() { say("hi"); }', stdin: '' }); assert.ok(t.auth.endsWith('.fixture'), tag + ': sent as the signed-in reader');
  assert.equal(await out.innerText(), 'hi\n');
  if (SHOTS) { await box.scrollIntoViewIfNeeded(); await page.screenshot({ path: path.join(SHOTS, 'run-' + tag.replace(/[ .+]+/g, '-') + '.png') }); }
  const run = async (a, re, status) => { t.answer = a; t.http = status || 200; await press($('.run')); await says(re); };
  await run(ok(3), /printed nothing/); assert.equal(await out.isVisible(), false);
  await run(ok(6, { compile_output: 'main.cpp:1:5: error: <b>nope</b>' }), /did not compile/);
  assert.equal(await out.locator('.err').innerText(), 'main.cpp:1:5: error: <b>nope</b>'); assert.equal(await $('.note').count(), C ? 1 : 0); if (C) assert.ok(await $('.note').isVisible());
  await run(ok(5, { stdout: 'x'.repeat(30000) }), /ran for too long/); assert.ok((await out.innerText()).length < 20100); if (C) assert.equal(await $('.note').isVisible(), false);
  await run(ok(7), /segmentation fault/); await run(ok(11, { exit_code: 3 }), /exit code 3/);
  await run({ error: 'Execution service error (429). {}' }, /reached its limit/, 502);
  await run({ error: 'Sign in to run code.' }, /Sign in/, 401);
  await t.context.setOffline(true); const n = t.sent.length; await run(ok(3), /offline/i); assert.equal(t.sent.length, n); await t.context.setOffline(false);

  /* input */
  assert.equal(await $('.in').isVisible(), false);
  await code(C ? 'scanf("%d", &n);' : 'cin >> n;'); assert.ok(await $('.in').isVisible());
  t.sent.length = 0; await press($('.run')); await says(/reads input/); assert.equal(t.sent.length, 0);
  await $('.in textarea').fill('4\n5'); await run(ok(3, { stdout: '9' }), /^Done/); assert.equal(t.sent[0].stdin, '4\n5');

  /* Stop, and an answer that comes too late */
  t.delay = 700; t.answer = ok(3, { stdout: 'late' }); await press($('.run')); await press($('.stop')); await says(/^Stopped\.$/); await page.waitForTimeout(1000);
  assert.equal(await out.isVisible(), false, tag + ': a late answer is ignored'); assert.ok(await $('.run').isVisible()); t.delay = 0;

  /* Reset, Undo, reload */
  const mineNow = await ta.inputValue();
  await press($('.clear')); assert.match(await ta.inputValue(), /#include/); assert.equal((await saved())[1], undefined);
  await press($('.clear')); assert.equal(await ta.inputValue(), mineNow);
  await t.go(); assert.equal(await ta.inputValue(), mineNow, tag + ': kept over a reload'); assert.equal(await $('.in textarea').inputValue(), '4\n5');
  assert.ok(await page.locator('.lrun').nth(1).locator('.open').isVisible());
  assert.equal(await mine(), others, tag + ': flags, bookmarks, highlights or settings changed');
  assert.deepEqual(t.writes.filter(u => /attempts|mistakes/.test(u)), [], tag + ': runs are not saved as attempts');
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), tag + ': sideways scroll');
  assert.deepEqual(t.errors, [], tag); await t.context.close();
  console.log('PASS ' + tag + ': box, typing, results, input, stop, reload; page text unchanged');
}
async function rest(browser, BASE) {
  const t = await open(browser, BASE, {}, 'Cpp_Book_Lesson_2_9.html', { signedIn: false }), box = t.page.locator('.lrun').first();
  await box.locator('.open').click(); await box.locator('.run').click(); await t.page.waitForTimeout(400);
  assert.match(await box.locator('.say').innerText(), /^Sign in to run code/); assert.equal(t.sent.length, 0); await t.context.close();
  const o = await open(browser, BASE, {}, 'C_Book_Lesson_6_2.html'); assert.equal(await o.page.locator('.lrun').count(), 0); assert.deepEqual(o.errors, []); await o.context.close();
  console.log('PASS signed out: nothing is sent; other lessons have no box yet');
}
(async () => {
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const BASE = 'http://127.0.0.1:' + server.address().port, browser = await chromium.launch({ headless: true, executablePath: process.env.CHROMIUM_PATH || undefined });
  try {
    const jobs = [rest(browser, BASE)];
    for (const [d, o] of [['phone', devices['Pixel 7']], ['desktop', { viewport: { width: 1280, height: 860 } }]])
      for (const [f, c] of [['C_Book_Lesson_6_1.html', true], ['Cpp_Book_Lesson_2_9.html', false]]) jobs.push(lesson(browser, BASE, d, o, f, c));
    await Promise.all(jobs);
  } finally { await browser.close(); server.close(); }
  console.log('C/C++ Run box checks passed');
})().catch(e => { console.error(e); process.exit(1); });
