/* Runs the scripts of bat-sim-cases.cjs in the real cmd.exe and compares: the window text and the files left behind.
   Windows only. It empties C:\Work, so it refuses to start outside CI. */
const { spawnSync } = require('child_process'), fs = require('fs'), path = require('path');
if (process.platform !== 'win32' || !process.env.CI) { console.log('Skipped: needs Windows in CI.'); process.exit(0); }
const cases = require('./bat-sim-cases.cjs'), play = require('./bat-sim.cjs'), W = 'C:\\Work';
const put = (at, o) => { fs.mkdirSync(at, { recursive: true }); Object.keys(o).forEach((k) => typeof o[k] === 'string' ? fs.writeFileSync(path.join(at, k), o[k].replace(/\n/g, '\r\n')) : put(path.join(at, k), o[k])); };
const list = (at) => fs.readdirSync(at, { withFileTypes: true }).flatMap((f) => { const p = path.join(at, f.name); return f.isDirectory() ? [p + '\\', ...list(p)] : [p + ' = ' + fs.readFileSync(p, 'utf8')]; }).sort();
let bad = 0;
cases.forEach((c) => {
  if (fs.existsSync(W)) { spawnSync('attrib', ['-r', '-h', W + '\\*', '/s'], { shell: true }); fs.rmSync(W, { recursive: true, force: true }); }
  put(W, c.drive || {}); fs.writeFileSync(W + '\\script.bat', c.src.replace(/\n/g, '\r\n'));
  const r = spawnSync('cmd.exe', ['/d', '/c', 'script.bat ' + (c.args || []).join(' ') + ' 2>&1'], { cwd: W, input: (c.input || []).map((l) => l + '\r\n').join(''), encoding: 'latin1', windowsVerbatimArguments: true, timeout: 20000 });
  const got = r.stdout.replace(/\r/g, '').replace(/\n$/, '').split('\n'), files = list(W);
  const v = play(c), mine = v.drive.filter((f) => f.path.startsWith(W + '\\')).map((f) => f.dir ? f.path + '\\' : f.path + ' = ' + f.text).sort();
  const want = c.out.length ? c.out : [''];
  if (JSON.stringify(got) !== JSON.stringify(want)) { bad++; console.log('DIFFERENT: ' + c.name + '\n  cmd  ' + JSON.stringify(got) + '\n  ours ' + JSON.stringify(want)); }
  if (JSON.stringify(files) !== JSON.stringify(mine)) { bad++; console.log('FILES DIFFERENT: ' + c.name + '\n  cmd  ' + JSON.stringify(files) + '\n  ours ' + JSON.stringify(mine)); }
});
console.log(cases.length + ' scripts compared with cmd.exe, ' + bad + ' differences');
process.exit(bad ? 1 : 0);
