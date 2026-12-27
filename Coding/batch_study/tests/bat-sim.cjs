/* The simulator's window text, and stepping: line, notes, variables, Back, questions. Plain Node, no browser. */
const assert = require('assert/strict'), fs = require('fs'), path = require('path');
require('../The Modules/bat-sim.js');
const cases = require('./bat-sim-cases.cjs'), SIM = globalThis.BAT_SIM, now = new Date(2026, 11, 27, 9, 5);
function play(c) {
  const sim = SIM.start(c.src, { drive: { Work: c.drive || {} }, args: c.args, programs: c.programs, now, quietKeys: true }), input = (c.input || []).slice();
  let v = sim.run(); while (v.waiting) { sim.answer(input.shift()); v = sim.run(); }
  return v;
}
module.exports = play;
if (require.main !== module) return;
let bad = 0;
cases.forEach((c) => { const v = play(c); try { assert.deepEqual(v.out.map((l) => l.t), c.out); assert.ok(v.ended); } catch (e) { bad++; console.log('FAIL ' + c.name + '\n  want ' + JSON.stringify(c.out) + '\n  got  ' + JSON.stringify(v.out.map((l) => l.t))); } });
assert.equal(bad, 0, bad + ' of ' + cases.length + ' cases failed');

/* one step at a time */
const make = (src, o) => SIM.start(src, Object.assign({ now }, o));
let s = make('@echo off\nset n=1\nif %n%==1 (\n  echo yes\n) else (\n  echo no\n)'), v;
v = s.step(); assert.equal(v.line, 1);
v = s.step(); assert.deepEqual([v.line, v.vars, v.note], [2, [{ name: 'n', value: '1', changed: true }], 'n is now 1']);
v = s.step(); assert.equal(v.line, 3); assert.equal(v.seen, 'if 1==1'); assert.match(v.note, /is true/); assert.equal(v.vars[0].changed, false); assert.equal(v.out.length, 0);
v = s.step(); assert.equal(v.line, 4); assert.equal(v.out[0].t, 'yes');
v = s.step(); assert.ok(v.ended);
/* Back undoes exactly one step, all the way */
const seen = []; s.reset(); do { seen.push(JSON.stringify(s.state())); v = s.step(); } while (!v.ended);
while (seen.length) assert.equal(JSON.stringify(s.back()), seen.pop());
assert.equal(s.back().steps, 0);
/* loops name their variable */
s = make('@echo off\nfor %%f in (x y) do echo %%f'); s.step(); assert.match(s.step().note, /2 times/); v = s.step(); assert.deepEqual(v.loop, [{ name: '%%f', value: 'x' }]); assert.match(v.note, /1 of 2/);
/* questions */
s = make('@set /p who=Name? \n@echo hi %who%'); v = s.step(); assert.equal(v.waiting.kind, 'line'); assert.equal(s.step().steps, 1);
v = s.answer('Ann'); assert.equal(v.out[0].t, 'Name? Ann'); assert.equal(s.run().out[1].t, 'hi Ann');
s.back(); s.back(); v = s.back(); assert.equal(v.waiting.kind, 'line');
s = make('@del /p *.txt', { drive: { Work: { 'a.txt': '', 'b.txt': '' } } }); assert.equal(s.run().waiting.kind, 'yn'); s.answer('n'); v = s.answer('y');
assert.deepEqual(v.removed, ['C:\\Work\\b.txt']); assert.ok(v.drive.some((f) => f.path === 'C:\\Work\\a.txt'));
s = make('@rd /s old', { drive: { Work: { old: { 'a.txt': '' } } } }); s.step(); assert.deepEqual(s.answer('y').removed, ['C:\\Work\\old', 'C:\\Work\\old\\a.txt']);
/* the usual surprises are explained */
s = make('@echo off\nset n=0\nfor %%i in (1 2) do (\n set /a n+=1\n echo %n%\n)'); s.step(); s.step(); assert.match(s.step().tip, /whole \( \) block/);
s = make('@if %none%==1 echo x'); assert.match(s.step().tip, /has no value/);
s = make('@set x = 5'); assert.match(s.step().tip, /part of the name/);
s = make('@if "10" GTR "9" echo x'); assert.match(s.step().tip, /quotes/);
/* a script that never ends does not hang the page, and one that calls itself stops */
s = make('@echo off\n:a\ngoto a'); assert.ok(s.run().endless); assert.ok(!s.back().endless);
s = make('@echo off\n:a\ncall :a'); assert.ok(s.run().ended);
/* programs: not run, or a stand-in */
s = make('@git status'); assert.equal(s.run().out[0].k, 'sim');
/* my own scripts, with a stand-in for git */
const mine = (f, o) => make(fs.readFileSync(path.join(__dirname, '../my_scripts', f, 'original.bat'), 'utf8'), o), text = (x) => x.out.map((l) => l.t).join('\n');
const git = (a, api) => { const c = a.join(' '); if (c === 'rev-parse --is-inside-work-tree') api.out('true'); else if (c === 'rev-parse --show-toplevel') api.out('C:/Work'); else if (c === 'branch --show-current') api.out('main'); else if (a[0] === 'commit') api.out('[main 1a2b3c] ' + a[2]); else if (c === 'diff --cached --quiet') return 1; return 0; };
s = mine('03_git_auto_sync', { drive: { Work: { '.git': {} } }, programs: { git } }); assert.equal(s.run().waiting.name, 'msg'); s.answer(''); v = s.run(); assert.match(text(v), /\[main 1a2b3c\] Auto sync: update files/); assert.equal(v.waiting.kind, 'key');
s = mine('03_git_auto_sync', { programs: { git } }); assert.match(text(s.run()), /Not a git repository/);
s = mine('05_git_upload', { programs: { git } }); assert.equal(s.run().waiting.name, 'msg'); s.answer('My change'); s.run(); s.answer(''); v = s.run(); assert.match(text(v), /Branch: main[\s\S]*\[main 1a2b3c\] My change[\s\S]*DONE/);
s = mine('04_run_akatsuki_local', {}); assert.match(text(s.run()), /Could not find index\.html/);
s = mine('04_run_akatsuki_local', { drive: { Work: { 'index.html': '' } } }); assert.match(text(s.run()), /Python:  python\.exe/);
console.log('bat-sim: ' + cases.length + ' scripts and the stepping checks passed');
