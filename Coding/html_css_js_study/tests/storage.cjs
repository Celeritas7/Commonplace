'use strict';
const assert = require('node:assert/strict');
const { createStore, KEY, LEGACY_KEY } = require('../studio-store.js');

function memoryStorage(initial = {}) {
  const records = new Map(Object.entries(initial));
  return {
    records,
    writes: [],
    failWrite: false,
    getItem(key) { return records.has(key) ? records.get(key) : null; },
    setItem(key, value) {
      if (this.failWrite) throw new Error('QuotaExceededError');
      this.writes.push(key);
      records.set(key, String(value));
    }
  };
}
function study() {
  return {
    version: 1, language: 'html', view: 'book', textSize: 18,
    project: { html: '<h1>My page</h1>', css: 'h1 { color: blue; }', js: '' },
    lessons: {
      'html-elements': {
        part: 3, note: 'Opening and closing tags match.', bookmarks: [1, 3],
        answers: [1, null, null, null, null], question: 1,
        submitted: false, practised: true, read: false, prediction: null
      }
    }
  };
}
function attempt(status = 'failed') {
  return {
    id: 'attempt-1', at: '2026-11-19T10:30:00.000Z', exerciseVersion: 1, status,
    checks: status === 'error' ? [] : [{ id: 'card-heading', passed: status === 'passed', expected: 'A heading inside the card', actual: status === 'passed' ? 'My reading list' : 'No heading found' }],
    files: { html: '<main class="card"><p>My next book</p></main>', css: '', js: '' },
    assisted: false,
    ...(status === 'error' ? { error: 'Unexpected token in script.js' } : {})
  };
}
function exercises() {
  return { 'html-reading-card': { attempts: [attempt()], totalAttempts: 1, hintsSeen: 0, solutionViewed: false } };
}
let passed = 0;
function test(name, callback) {
  callback();
  passed++;
  console.log('PASS ' + name);
}

test('fresh load is read-only; complete study records survive a new store instance', () => {
  const storage = memoryStorage();
  const first = createStore(storage);
  assert.deepEqual(first.load(), { data: null, error: null });
  assert.equal(storage.writes.length, 0);
  assert.deepEqual(first.save(study()), { ok: true, error: null });
  assert.deepEqual(createStore(storage).load().data, study());
});

test('old tracker, annotations and authentication records remain byte-for-byte intact', () => {
  const initial = {
    [LEGACY_KEY]: '{ "done":{"l1":1}, "star":{"l18":1}, "notes":{"q1":"Keep me"}, "future":true }',
    'cpx.bookmarks': '[{"page":"/Coding/Python/","anchor":"keep"}]',
    'cpx.marks': '{"another-section":"highlight"}',
    'cpx.resume': '{"keep":"reading position"}',
    'sb-example-auth-token': 'sensitive-test-sentinel',
    'another-section-pack': 'downloaded-test-sentinel'
  };
  const storage = memoryStorage(initial), store = createStore(storage);
  store.load();
  assert(store.save(study()).ok);
  for (const [key, value] of Object.entries(initial)) assert.equal(storage.getItem(key), value);
  assert.deepEqual(storage.writes, [KEY]);
  const exported = store.exportData();
  assert.deepEqual(Object.keys(exported.records).sort(), [KEY, LEGACY_KEY].sort());
  assert.equal(exported.records[LEGACY_KEY], initial[LEGACY_KEY]);
  assert(!JSON.stringify(exported).includes('sensitive-test-sentinel'));
  assert(!JSON.stringify(exported).includes('downloaded-test-sentinel'));
});

test('corrupt and unsupported records block saves and can be exported without alteration', () => {
  const invalid = [
    '{broken', '', 'null', '[]', '{}', '{"version":2,"privateNotes":"keep"}',
    '{"version":1,"project":[]}',
    '{"version":1,"lessons":{"html-elements":{"note":42}}}',
    '{"version":1,"lessons":{"js-events":{"answers":[0]}}}'
  ];
  for (const raw of invalid) {
    const storage = memoryStorage({ [KEY]: raw });
    const store = createStore(storage);
    assert.equal(store.load().code, 'invalid-data');
    assert.equal(store.save(study()).ok, false);
    assert.equal(storage.getItem(KEY), raw);
    assert.equal(storage.writes.length, 0);
    assert.equal(store.exportData().records[KEY], raw);
  }
});

test('unknown compatible fields are retained at the record, project and lesson levels', () => {
  const original = study();
  original.future = { value: 7 };
  original.project.assets = ['kept.png'];
  original.lessons['html-elements'].future = { first: 'keep', second: 'old' };
  original.lessons['future-lesson'] = { note: 'Do not discard' };
  const storage = memoryStorage({ [KEY]: JSON.stringify(original) }), store = createStore(storage);
  const loaded = store.load().data;
  loaded.project.html = 'A caller mutation without save';
  assert(store.save({ version: 1, project: { html: '<h1>Edited</h1>' }, lessons: {
    'html-elements': { note: 'Changed', bookmarks: [], future: { second: 'new' } }
  } }).ok);
  const saved = JSON.parse(storage.getItem(KEY));
  assert.deepEqual(saved.future, { value: 7 });
  assert.deepEqual(saved.project.assets, ['kept.png']);
  assert.equal(saved.project.css, original.project.css);
  assert.equal(saved.project.html, '<h1>Edited</h1>');
  assert.deepEqual(saved.lessons['html-elements'].bookmarks, []);
  assert.deepEqual(saved.lessons['html-elements'].future, { first: 'keep', second: 'new' });
  assert.deepEqual(saved.lessons['future-lesson'], original.lessons['future-lesson']);
});

test('a quota failure preserves the saved record and allows a later successful retry', () => {
  const storage = memoryStorage({ [KEY]: JSON.stringify(study()) }), store = createStore(storage);
  const before = storage.getItem(KEY), next = store.load().data;
  next.lessons['html-elements'].note = 'Unsaved work';
  storage.failWrite = true;
  assert.equal(store.save(next).code, 'write-failed');
  assert.equal(storage.getItem(KEY), before);
  storage.failWrite = false;
  assert(store.save(next).ok);
  assert.equal(createStore(storage).load().data.lessons['html-elements'].note, 'Unsaved work');
});

test('stale tabs cannot silently overwrite newer study records', () => {
  const storage = memoryStorage({ [KEY]: JSON.stringify(study()) });
  const a = createStore(storage), b = createStore(storage);
  const first = a.load().data, second = b.load().data;
  first.lessons['html-elements'].note = 'Latest note in tab A';
  assert(a.save(first).ok);
  const latest = storage.getItem(KEY);
  second.lessons['html-elements'].note = 'Stale note in tab B';
  assert.equal(b.save(second).code, 'conflict');
  assert.equal(storage.getItem(KEY), latest);
  assert.equal(b.exportData().records[KEY], latest);
  assert.equal(b.load().data.lessons['html-elements'].note, 'Latest note in tab A');
});

test('storage access failures are visible and cause no initialization writes', () => {
  const store = createStore(() => { throw new Error('SecurityError'); });
  assert.equal(store.load().code, 'storage-unavailable');
  assert.equal(store.save(study()).code, 'storage-unavailable');
  assert.match(store.exportData().error, /Could not read/);
});

test('bad incoming changes do not replace good data or prevent a valid retry', () => {
  const storage = memoryStorage({ [KEY]: JSON.stringify(study()) }), store = createStore(storage);
  store.load();
  const before = storage.getItem(KEY);
  assert.equal(store.save({ version: 1, language: 'wrong' }).code, 'invalid-input');
  const cyclic = study(); cyclic.extra = cyclic;
  assert.equal(store.save(cyclic).code, 'invalid-input');
  assert.equal(storage.getItem(KEY), before);
  assert(store.save({ version: 1, textSize: 20 }).ok);
});

test('literal special property names stay data and cannot modify object prototypes', () => {
  const raw = '{"version":1,"__proto__":{"polluted":"no"},"project":{"html":"ok","constructor":{"kept":true}}}';
  const storage = memoryStorage({ [KEY]: raw }), store = createStore(storage);
  store.load();
  assert(store.save({ version: 1, project: { html: 'edited' } }).ok);
  const value = JSON.parse(storage.getItem(KEY));
  assert.equal(value.__proto__.polluted, 'no');
  assert.equal({}.polluted, undefined);
  assert.deepEqual(value.project.constructor, { kept: true });
});

test('exercise records extend an older book without migration or changing existing learning data', () => {
  const original = study(), raw = JSON.stringify(original);
  const storage = memoryStorage({ [KEY]: raw }), store = createStore(storage);
  assert.deepEqual(store.load().data, original);
  assert.equal(storage.writes.length, 0);
  assert.equal(storage.getItem(KEY), raw);
  assert(store.save({ version: 1, exercises: exercises() }).ok);
  const saved = createStore(storage).load().data;
  assert.deepEqual(saved, { ...original, exercises: exercises() });

  // An older compatible caller does not know this field and must not erase it.
  assert(store.save({ version: 1, project: { css: '.card { padding: 32px; }' } }).ok);
  assert.deepEqual(createStore(storage).load().data.exercises, exercises());
  assert.deepEqual(createStore(storage).load().data.lessons, original.lessons);
});

test('failed, passed and error attempts round-trip with original code, assistance and scoped export', () => {
  const initial = { [LEGACY_KEY]: '{"notes":{"l1":"Keep me"}}', 'sb-test-auth-token': 'NEVER-EXPORT-AUTH', 'python-pack': 'KEEP-OTHER-PACK' };
  const storage = memoryStorage(initial), store = createStore(storage), saved = study();
  const failure = attempt(), success = { ...attempt('passed'), id: 'attempt-2', assisted: true };
  const error = { ...attempt('error'), id: 'attempt-3' };
  saved.exercises = { 'html-reading-card': { attempts: [failure, success, error], totalAttempts: 3, hintsSeen: 2, solutionViewed: true } };
  assert(store.save(saved).ok);
  assert.deepEqual(createStore(storage).load().data, saved);
  const backup = store.exportData();
  assert.deepEqual(JSON.parse(backup.records[KEY]).exercises, saved.exercises);
  assert.equal(backup.records[LEGACY_KEY], initial[LEGACY_KEY]);
  assert(!JSON.stringify(backup).includes('NEVER-EXPORT-AUTH'));
  assert(!JSON.stringify(backup).includes('KEEP-OTHER-PACK'));
  for (const [key, value] of Object.entries(initial)) assert.equal(storage.getItem(key), value);
});

test('unknown exercise fields and future exercises survive partial updates', () => {
  const original = study(); original.exercises = exercises();
  original.exercises['html-reading-card'].future = { first: 'keep', second: 'old' };
  original.exercises['html-reading-card'].attempts[0].future = { explain: 'Keep this too' };
  original.exercises['future-exercise'] = { schema: 7, trail: ['untouched'] };
  const storage = memoryStorage({ [KEY]: JSON.stringify(original) }), store = createStore(storage);
  store.load();
  assert(store.save({ version: 1, exercises: { 'html-reading-card': { hintsSeen: 1, future: { second: 'new' } } } }).ok);
  const saved = createStore(storage).load().data.exercises;
  assert.equal(saved['html-reading-card'].hintsSeen, 1);
  assert.deepEqual(saved['html-reading-card'].future, { first: 'keep', second: 'new' });
  assert.deepEqual(saved['html-reading-card'].attempts, original.exercises['html-reading-card'].attempts);
  assert.deepEqual(saved['future-exercise'], original.exercises['future-exercise']);
});

test('exercise validation rejects malformed saved and incoming records without losing recoverable data', () => {
  const invalid = [
    value => { value.exercises = []; },
    value => { value.exercises['html-reading-card'] = null; },
    value => { value.exercises['html-reading-card'].attempts = {}; },
    value => { value.exercises['html-reading-card'].attempts = Array.from({ length: 21 }, () => attempt()); },
    value => { value.exercises['html-reading-card'].totalAttempts = -1; },
    value => { value.exercises['html-reading-card'].totalAttempts = Number.MAX_SAFE_INTEGER + 1; },
    value => { value.exercises['html-reading-card'].hintsSeen = 11; },
    value => { value.exercises['html-reading-card'].solutionViewed = 'yes'; }
  ];
  const badAttempts = [
    value => { delete value.id; }, value => { value.id = ''; }, value => { value.id = 'a'.repeat(101); },
    value => { value.at = 'yesterday'; }, value => { value.at = '2026-02-30T10:30:00.000Z'; },
    value => { value.exerciseVersion = 2; }, value => { value.status = 'cancelled'; },
    value => { delete value.assisted; }, value => { value.assisted = 1; },
    value => { delete value.checks; }, value => { value.checks = Array.from({ length: 11 }, () => attempt().checks[0]); },
    value => { value.checks[0].id = 'x'.repeat(101); }, value => { delete value.checks[0].passed; },
    value => { value.checks[0].expected = 'x'.repeat(1001); }, value => { value.checks[0].actual = 4; },
    value => { value.error = 'x'.repeat(3001); }, value => { value.files = []; },
    value => { delete value.files.css; }, value => { value.files.html = 'x'.repeat(30001); },
    value => { value.files.js = null; }
  ];
  for (const mutate of badAttempts) invalid.push(value => mutate(value.exercises['html-reading-card'].attempts[0]));
  for (const mutate of invalid) {
    const candidate = { ...study(), exercises: exercises() }; mutate(candidate);
    const raw = JSON.stringify(candidate), storage = memoryStorage({ [KEY]: raw }), store = createStore(storage);
    assert.equal(store.load().code, 'invalid-data');
    assert.equal(store.save(study()).ok, false);
    assert.equal(storage.getItem(KEY), raw);
    assert.equal(store.exportData().records[KEY], raw);
    assert.equal(storage.writes.length, 0);

    const goodRaw = JSON.stringify(study()), goodStorage = memoryStorage({ [KEY]: goodRaw }), goodStore = createStore(goodStorage);
    goodStore.load();
    assert.equal(goodStore.save(candidate).code, 'invalid-input');
    assert.equal(goodStorage.getItem(KEY), goodRaw);
    assert(goodStore.save({ version: 1, exercises: exercises() }).ok);
  }
});

test('exercise limits admit their boundaries and saved attempts survive quota failures and stale tabs', () => {
  const boundary = attempt(); boundary.id = 'a'.repeat(100); boundary.files = { html: 'x'.repeat(30000), css: '', js: '' };
  boundary.error = 'x'.repeat(3000);
  boundary.checks = Array.from({ length: 10 }, () => ({ id: 'x'.repeat(100), passed: false, expected: 'x'.repeat(1000), actual: 'x'.repeat(1000) }));
  const storage = memoryStorage(), store = createStore(storage);
  assert(store.save({ version: 1, exercises: { 'css-card-spacing': { attempts: Array.from({ length: 20 }, () => boundary), totalAttempts: Number.MAX_SAFE_INTEGER, hintsSeen: 10, solutionViewed: false } } }).ok);

  const a = createStore(storage), b = createStore(storage), first = a.load().data, second = b.load().data;
  first.exercises['js-count-twos'] = { attempts: [attempt('error')], totalAttempts: 1, hintsSeen: 0, solutionViewed: false };
  const before = storage.getItem(KEY); storage.failWrite = true;
  assert.equal(a.save(first).code, 'write-failed');
  assert.equal(storage.getItem(KEY), before);
  storage.failWrite = false;
  assert(a.save(first).ok);
  const latest = storage.getItem(KEY);
  second.exercises['js-count-twos'] = { attempts: [attempt('passed')], totalAttempts: 1, hintsSeen: 0, solutionViewed: false };
  assert.equal(b.save(second).code, 'conflict');
  assert.equal(storage.getItem(KEY), latest);
  assert.equal(b.exportData().records[KEY], latest);
});

test('practice sets and My Pages are validated, saved and joined when a backup is merged', () => {
  const files = css => ({ html: '<h1>Hi</h1>', css, js: '' }), at = n => `2026-12-26T10:0${n}:00.000Z`;
  const sets = { 'css-heading': { at: at(1), tries: 2, last: 'failed', files: files('h1 {}') } };
  const pages = { 'project-1': { html: { sig: 'aa-10', order: 1, gaps: 0.5, blank: 0, peeked: false, draft: '<h1>', at: at(1) } } };
  const storage = memoryStorage(), store = createStore(storage); store.load();
  assert(store.save({ ...study(), sets, pages }).ok);
  assert.deepEqual(createStore(storage).load().data.sets, sets);
  for (const bad of [{ sets: [] }, { sets: { 'Bad id': sets['css-heading'] } }, { sets: { a: { at: 'today' } } }, { sets: { a: { at: at(1), passed: 2 } } }, { sets: { a: { at: at(1), files: files('x'.repeat(30001)) } } },
    { pages: { '../x': {} } }, { pages: { p: { html: { sig: 'a', at: at(1), order: 0.7 } } } }, { pages: { p: { css: { at: at(1) } } } }]) assert(store.validate({ version: 1, ...bad }), JSON.stringify(bad).slice(0, 80));
  const incoming = { ...study(),
    sets: { 'css-heading': { at: at(3), tries: 1, last: 'passed', passed: 1, files: files('h1 { color: red }') }, 'js-done': { at: at(2), tries: 1, last: 'error' } },
    pages: { 'project-1': { html: { sig: 'aa-10', order: 0.5, gaps: 1, blank: 0, draft: '<h1>Hi</h1>', at: at(3) }, css: { sig: 'bb-2', order: 1, at: at(2) } } } };
  const inspected = store.inspectBackup(JSON.stringify({ format: 'commonplace-web-studio-backup', version: 1, exportedAt: at(4), records: { [KEY]: JSON.stringify(incoming), [LEGACY_KEY]: null } }));
  assert(inspected.ok, inspected.error);
  const plan = store.planImport(inspected, { ...study(), sets, pages }, null, 'merge');
  assert(plan.ok, plan.error);
  assert.deepEqual(plan.study.sets['css-heading'], { at: at(3), tries: 2, last: 'passed', passed: 1, files: files('h1 { color: red }') });
  assert.equal(plan.study.sets['js-done'].last, 'error');
  const page = plan.study.pages['project-1'];
  assert.deepEqual([page.html.order, page.html.gaps, page.html.draft, page.css.order], [1, 1, '<h1>Hi</h1>', 1]);
});

test('later lessons and the files set aside for them are validated and joined from a backup', () => {
  const files = html => ({ html, css: '', js: '' }), at = n => `2026-12-26T10:0${n}:00.000Z`;
  const store = createStore(memoryStorage()); store.load();
  const local = { ...study(), lesson: 'html-intermediate', work: { 'p1:card': { at: at(1), files: files('old') } } };
  assert(store.save(local).ok);
  for (const bad of [{ lesson: 4 }, { lessons: { 'js-basics': { part: 12 } } }, { work: [] }, { work: { x: { at: 'today', files: files('') } } }, { work: { x: { at: at(1), files: { html: '' } } } }]) assert(store.validate({ version: 1, ...bad }), JSON.stringify(bad));
  assert.equal(store.validate({ version: 1, review: { 'check:html-intermediate:2': { box: 1, due: '2026-12-28', at: at(1) } } }), null);
  const incoming = { ...study(), work: { 'p1:card': { at: at(2), files: files('new') }, 'p1:js-basics': { at: at(1), files: files('plan') } } };
  const inspected = store.inspectBackup(JSON.stringify({ format: 'commonplace-web-studio-backup', version: 1, exportedAt: at(4), records: { [KEY]: JSON.stringify(incoming), [LEGACY_KEY]: null } }));
  const plan = store.planImport(inspected, local, null, 'merge'); assert(plan.ok, plan.error);
  assert.equal(plan.study.work['p1:card'].files.html, 'new'); assert.equal(plan.study.work['p1:js-basics'].files.html, 'plan');
});

console.log('\n' + passed + ' Web Studio storage checks passed.');
