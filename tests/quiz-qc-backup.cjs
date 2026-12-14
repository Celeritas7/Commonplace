#!/usr/bin/env node
/* _lib/progress-backup.js is written by make_offline.py from its BACKUP_JS string, so the two must match,
   and the ⇅ import must merge cpq:qc (quiz review verdicts) per question instead of skipping or wiping it. */
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert');
const ROOT = path.join(__dirname, '..');
const py = fs.readFileSync(path.join(ROOT, 'make_offline.py'), 'utf8');
const m = py.match(/BACKUP_JS = r"""([\s\S]*?)"""/);
assert(m, 'BACKUP_JS not found in make_offline.py');
const js = fs.readFileSync(path.join(ROOT, '_lib/progress-backup.js'), 'utf8');
assert.strictEqual(js, m[1], '_lib/progress-backup.js differs from BACKUP_JS in make_offline.py: edit both');

/* run the import against a fake page: a store, a file picker that hands over our export, no-op alert/reload */
function runImport(store, exported) {
  const ls = {
    get length() { return Object.keys(store).length; }, key: i => Object.keys(store)[i],
    getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }
  };
  let picker;
  const doc = {
    readyState: 'complete', currentScript: null, head: { appendChild() {} },
    body: { appendChild() {} },
    createElement(tag) {
      const el = { tag, style: {}, click() { if (tag === 'input') picker = el; }, remove() {}, addEventListener() {},
        querySelector() { return { hidden: true }; }, appendChild() {} };
      return el;
    }
  };
  let clickHandler;
  doc.createElement = (orig => tag => { const el = orig(tag); if (tag === 'div') el.addEventListener = (t, f) => { clickHandler = f; }; return el; })(doc.createElement);
  const ctx = {
    window: {}, document: doc, localStorage: ls, alert() {}, location: { reload() {} }, JSON, Object, String,
    FileReader: function () { this.readAsText = () => { this.result = JSON.stringify({ app: 'commonplace', data: exported }); this.onload(); }; },
    setTimeout, URL, Blob: function () {}
  };
  vm.runInNewContext(js, ctx);
  clickHandler({ target: { closest: () => ({ className: '', getAttribute: () => 'im' }) } });
  picker.files = [{}];
  picker.onchange();
}

const here = {
  'cpq:qc': JSON.stringify({ a: { v: 'fine', at: '2026-01-02T00:00:00Z' }, b: { v: 'wrong', note: 'mine', at: '2026-01-05T00:00:00Z' } }),
  'cpq:best:x': '5'
};
runImport(here, {
  'cpq:qc': JSON.stringify({ b: { v: 'fine', at: '2026-01-01T00:00:00Z' }, a: { v: 'unclear', at: '2026-01-03T00:00:00Z' }, c: { v: 'ambiguous', at: '2026-01-01T00:00:00Z' } }),
  'cpq:best:x': '9', 'cpq:prefs': '{"n":10}'
});
const qc = JSON.parse(here['cpq:qc']);
assert.strictEqual(qc.a.v, 'unclear', 'newer imported verdict should win');
assert.strictEqual(qc.b.v, 'wrong', 'older imported verdict must not replace a newer local one');
assert.strictEqual(qc.b.note, 'mine');
assert.strictEqual(qc.c.v, 'ambiguous', 'new ids are added');
assert.strictEqual(here['cpq:best:x'], '5', 'other keys keep the existing value');
assert.strictEqual(here['cpq:prefs'], '{"n":10}', 'missing keys are added');
const empty = {};
runImport(empty, { 'cpq:qc': JSON.stringify({ z: { v: 'fine', at: '2026-01-01T00:00:00Z' } }) });
assert.strictEqual(JSON.parse(empty['cpq:qc']).z.v, 'fine', 'import into an empty store works');
console.log('PASS: progress-backup.js matches make_offline.py, and cpq:qc import merges per question');
