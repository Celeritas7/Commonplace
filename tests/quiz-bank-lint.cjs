#!/usr/bin/env node
/* Quiz bank lint: loads every authored bank without a browser and runs the checks in
   _lib/quiz/qc-core.js (the same ones the QC page shows next to each question).

     node tests/quiz-bank-lint.cjs              errors and warnings, bank by bank
     node tests/quiz-bank-lint.cjs --markdown   the same as a Markdown report (for PR descriptions)

   Exits 1 only on clear errors (bad answer indexes, gap count mismatches, duplicates, …).
   Softer checks (order words, names from another term, similar meanings, missing why) are warnings. */
const fs = require('node:fs'), vm = require('node:vm'), path = require('node:path'), assert = require('node:assert/strict');
const { findBanks, ROOT } = require('../scripts/quiz-banks-index.cjs');
const QC = require('../_lib/quiz/qc-core.js');

/* --- self-test: the checks catch what they are meant to, and quiz.js computes the same IDs --- */
(function selfTest() {
  const codes = b => QC.lintBank(b).map(x => x.code);
  assert.deepEqual(codes([{ type: 'mcq', ask: 'q', options: ['a', 'b'], answer: 2, why: 'w' }]), ['bad-answer']);
  assert.deepEqual(codes([{ type: 'mcq', ask: 'q', options: ['a', 'a', ''], answer: 0, why: 'w' }]), ['dup-option', 'blank-option']);
  assert.deepEqual(codes([{ type: 'mcq', ask: 'q', options: ['a', 'b'], answer: 0 }]), ['no-why']);
  assert.deepEqual(codes([{ type: 'fill', ask: 'q', code: 'x = {{1}}', blanks: ['1', '2'] }]), ['gap-count']);
  assert.deepEqual(codes([{ type: 'fill', ask: 'q', text: '{{1}} and {{3}}', blanks: ['a', 'b'] }]), ['gap-numbers']);
  const m = { type: 'match', ask: 'q', pairs: { 'x = 5': 'tie x to 5', 'y = x': 'tie y to the same object as x', 'x = 7': 're-tie x; y is untouched' } };
  assert.deepEqual(codes([m]).sort(), ['cross-name', 'order-word']);
  assert.deepEqual(codes([m, Object.assign({ sec: 9 }, m)]).filter(c => c === 'dup-question'), ['dup-question']);
  assert.deepEqual(codes([{ type: 'match', ask: 'q', pairs: { A: 'keep only the rows that match', B: 'keep only the rows that match!', C: 'something else entirely' } }]), ['similar-meaning']);
  // the ⚑ Report button in quiz.js must produce the same IDs as the QC page
  const quiz = fs.readFileSync(path.join(ROOT, '_lib/quiz/quiz.js'), 'utf8');
  const start = quiz.indexOf('  /* ---------------- QC IDs'), end = quiz.indexOf('  /* ---------------- end QC IDs');
  assert(start > 0 && end > start, 'quiz.js has a QC IDs block');
  const ctx = {}; vm.createContext(ctx); vm.runInContext(quiz.slice(start, end), ctx);
  for (const q of [m, { type: 'mcq', ask: 'Ünïcødé — “x”', code: 'a\nb', options: ['1', '2'], answer: 1, html: false, sec: '1.2' }])
    assert.equal(ctx.qcId('Coding/x/quiz/y.js', q), QC.qid('Coding/x/quiz/y.js', q));
  assert.equal(QC.qid('p', m), QC.qid('p', Object.assign({}, m, { sec: 42 })), 'sec does not change the ID');
})();

/* --- the real banks --- */
const banks = findBanks(), md = process.argv.includes('--markdown');
let errors = 0, warns = 0, questions = 0;
const byCode = {}, perBank = [];
for (const b of banks) {
  const src = fs.readFileSync(path.join(ROOT, b.path), 'utf8'), ctx = { window: {} };
  let list, issues;
  try { vm.runInNewContext(src, ctx, { filename: b.path }); list = ctx.window.CP_QUIZ_BANK; issues = QC.lintBank(list); }
  catch (e) { list = []; issues = [{ i: -1, level: 'error', code: 'bank-load', msg: 'did not load: ' + e.message }]; }
  questions += Array.isArray(list) ? list.length : 0;
  for (const x of issues) {
    if (x.level === 'error') errors++; else warns++;
    byCode[x.code] = (byCode[x.code] || 0) + 1;
  }
  perBank.push({ bank: b, list: Array.isArray(list) ? list : [], issues });
}

function label(q) { return QC.strip(q && (q.ask || q.q) || '').slice(0, 70); }
if (md) {
  console.log(`### Quiz bank checks: ${banks.length} banks, ${questions} questions, ${errors} errors, ${warns} warnings\n`);
  console.log('| Check | Level | Count |\n|---|---|---|');
  Object.keys(byCode).sort((a, b) => byCode[b] - byCode[a]).forEach(c => console.log(`| ${QC.CODES[c][1]} (\`${c}\`) | ${QC.CODES[c][0]} | ${byCode[c]} |`));
  console.log('');
  for (const { bank, list, issues } of perBank) {
    if (!issues.length) continue;
    console.log(`<details><summary><b>${bank.title}</b> (<code>${bank.path}</code>): ${issues.length}</summary>\n`);
    for (const x of issues) console.log(`- ${x.level === 'error' ? '**error**' : 'warn'} · ${x.i >= 0 ? `#${x.i + 1} ${list[x.i] ? list[x.i].type : ''} “${label(list[x.i]).replace(/\|/g, '\\|')}”` : 'bank'}: ${x.msg.replace(/</g, '&lt;')}`);
    console.log('\n</details>');
  }
  const clean = perBank.filter(p => !p.issues.length).map(p => p.bank.title);
  if (clean.length) console.log(`\nNo warnings: ${clean.join('; ')}.`);
} else {
  for (const { bank, list, issues } of perBank) {
    if (!issues.length) continue;
    console.log(`\n${bank.path}  (${bank.title})`);
    for (const x of issues) console.log(`  ${x.level === 'error' ? 'ERROR' : 'warn '} ${x.i >= 0 ? '#' + (x.i + 1) : 'bank'} [${x.code}] ${x.msg}`);
  }
  console.log(`\n${banks.length} banks, ${questions} questions: ${errors} error(s), ${warns} warning(s)`);
  Object.keys(byCode).sort((a, b) => byCode[b] - byCode[a]).forEach(c => console.log(`  ${String(byCode[c]).padStart(4)}  ${c} (${QC.CODES[c][0]})`));
}
if (errors) { console.error(`FAIL: ${errors} error(s) in quiz banks`); process.exit(1); }
if (!md) console.log('PASS: no errors in ' + banks.length + ' quiz banks (warnings are advisory)');
