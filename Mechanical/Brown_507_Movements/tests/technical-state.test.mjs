import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { createMechanismsState } from '../technical-state.mjs';
import { createMechanismsConnection } from '../technical-connect.mjs';
import { origin, storageKey, publishableKey } from '../technical-config.mjs';

const A = '10000000-0000-0000-0000-000000000001';
const B = '10000000-0000-0000-0000-000000000002';
const user = id => ({ id, is_anonymous: false, email_confirmed_at: '2026-01-01' });
const session = (id = A, token = 'fixture-token-a') => ({ user: user(id), access_token: token });
const response = data => new Response(JSON.stringify(data), { status: 200 });
const code = expected => error => error.code === expected;
function memory() {
  const values = new Map([['unrelated-offline-pack', 'preserve-me']]);
  return { values, get length() { return values.size; }, key: index => [...values.keys()][index] ?? null,
    getItem: key => values.get(key) ?? null, setItem: (key, value) => values.set(key, value) };
}
function fixture(shared = memory()) {
  let current = session(), callback, verified = null, nextReply = null, boundaries = 0;
  let remote = { movement_id: 1, notes: 'Original', archived: false, bookmarked: false, legacy_owner: 'keep-existing' };
  const calls = [], clientConfig = [];
  const createClient = (...args) => {
    clientConfig.push(args);
    return { auth: {
      getSession: async () => ({ data: { session: current } }),
      getUser: async () => ({ data: { user: verified || current?.user } }),
      onAuthStateChange: cb => { callback = cb; return { data: { subscription: { unsubscribe() {} } } }; }
    } };
  };
  async function reply(url, init) {
    const table = new URL(url).pathname.split('/').pop();
    if (init.method === 'POST') { remote = JSON.parse(init.body); return response([remote]); }
    if (table === 'mechanisms_book_user_state') return response(remote ? [remote] : []);
    if (table === 'mechanisms_book_categories') return response([{ id: 1, name: 'Fixture', sort_order: 1 }]);
    if (table === 'mechanisms_book_movement_categories') return response([{ movement_id: 1, category_id: 1 }]);
    return response([{ id: 1, title: 'Fixture movement', description: 'Fictional', number_label: '1', image_path: 'fixture.svg' }]);
  }
  const controller = createMechanismsState({ createClient, storage: shared,
    fetchImpl: async (url, init) => { calls.push({ url, init }); return (nextReply || reply)(url, init); },
    onBoundary: () => boundaries++ });
  return { controller, calls, clientConfig, shared, reply,
    get boundaries() { return boundaries; }, get remote() { return remote; },
    set remote(value) { remote = value; }, set respond(value) { nextReply = value; },
    set verified(value) { verified = value; }, set current(value) { current = value; },
    event(event, value) { current = value; callback(event, value); } };
}

test('actual collection controller uses one verified Technical lease for all initial data', async () => {
  const f = fixture(), data = await f.controller.load();
  assert.equal(data.owner, A); assert.equal(data.movements.length, 1);
  assert.equal(f.calls.length, 4);
  assert.equal(f.clientConfig[0][0], origin);
  assert.equal(f.clientConfig[0][2].auth.storageKey, storageKey);
  for (const call of f.calls) {
    assert.ok(call.url.startsWith(origin + '/rest/v1/'));
    assert.equal(call.init.headers.Authorization, 'Bearer fixture-token-a');
    assert.notEqual(call.init.headers.Authorization, 'Bearer ' + publishableKey);
  }
});

test('signed-out and unverified sessions cannot read the collection', async () => {
  for (const kind of ['out', 'unverified']) {
    const f = fixture();
    if (kind === 'out') f.current = null; else f.verified = user(B);
    await assert.rejects(f.controller.load());
    assert.equal(f.calls.length, 0); assert.equal(f.controller.state().owner, null);
  }
});

test('account switch during a delayed body prevents stale collection publication', async () => {
  const f = fixture();
  f.respond = async (url, init) => {
    if (url.includes('mechanisms_book_movements')) {
      return { ok: true, status: 200, headers: new Headers(), text: async () => {
        f.event('SIGNED_IN', session(B, 'fixture-token-b'));
        return JSON.stringify([{ id: 1, title: 'must not surface' }]);
      } };
    }
    return f.reply(url, init);
  };
  await assert.rejects(f.controller.load());
  assert.equal(f.controller.state().owner, null); assert.equal(f.boundaries, 1);
});

test('notes and bookmark edits persist before dispatch and survive reload only for the original account', async () => {
  const f = fixture(); await f.controller.load();
  f.controller.edit(1, { notes: 'Keep my note', bookmarked: true });
  assert.equal(f.calls.filter(call => call.init.method === 'POST').length, 0);
  const reloaded = fixture(f.shared); await reloaded.controller.load();
  assert.equal(reloaded.controller.state().rows[1].notes, 'Keep my note');
  assert.equal(reloaded.controller.state().rows[1].bookmarked, true);
  reloaded.event('SIGNED_OUT', null);
  assert.deepEqual(reloaded.controller.state().rows, {});
  reloaded.event('SIGNED_IN', session(B, 'fixture-token-b'));
  await reloaded.controller.load();
  assert.equal(reloaded.controller.state().pending, 0);
  assert.equal(reloaded.shared.values.get('unrelated-offline-pack'), 'preserve-me');
  reloaded.event('SIGNED_IN', session(A)); await reloaded.controller.load();
  assert.equal(reloaded.controller.state().rows[1].notes, 'Keep my note');
});

test('confirmed saves preserve legacy row fields and remove only their acknowledged draft', async () => {
  const f = fixture(); await f.controller.load(); f.controller.edit(1, { notes: 'Confirmed' });
  const result = await f.controller.save(1);
  assert.equal(result.pending, 0); assert.equal(f.remote.notes, 'Confirmed');
  assert.equal(f.remote.legacy_owner, 'keep-existing');
  assert.equal(f.calls.filter(call => call.init.method === 'POST').length, 1);
});

test('confirmed server-generated metadata is retained for the next save', async () => {
  const f = fixture(); await f.controller.load();
  let stamp = 0;
  f.respond = async (url, init) => {
    const result = await f.reply(url, init);
    if (init.method !== 'POST') return result;
    f.remote = { ...f.remote, updated_at: 'fixture-' + ++stamp };
    return response([f.remote]);
  };
  f.controller.edit(1, { notes: 'One' }); await f.controller.save(1);
  f.controller.edit(1, { notes: 'Two' }); await f.controller.save(1);
  assert.equal(f.remote.notes, 'Two'); assert.equal(f.remote.updated_at, 'fixture-2');
});

test('empty write representations stay unconfirmed rather than claiming a save', async () => {
  const f = fixture(); await f.controller.load(); f.controller.edit(1, { notes: 'Unconfirmed' });
  f.respond = (url, init) => init.method === 'POST' ? response([]) : f.reply(url, init);
  await assert.rejects(f.controller.save(1), code('MECHANISMS_WRITE_UNCONFIRMED'));
  assert.equal(f.controller.state().drafts[1].status, 'uncertain');
});

test('HTTP denial is not shown as a successful save and retains the pending change', async () => {
  const f = fixture(); await f.controller.load(); f.controller.edit(1, { archived: true });
  f.respond = (url, init) => init.method === 'POST' ? new Response(null, { status: 403 }) : f.reply(url, init);
  await assert.rejects(f.controller.save(1), code('TECHNICAL_REQUEST_REJECTED'));
  assert.equal(f.controller.state().drafts[1].status, 'pending');
  assert.equal(f.remote.archived, false);
});

test('lost acknowledgement is never replayed; readback reconciles the same dispatched value', async () => {
  const f = fixture(); await f.controller.load(); f.controller.edit(1, { notes: 'Uncertain' });
  f.respond = async (url, init) => {
    const result = await f.reply(url, init);
    if (init.method === 'POST') throw new Error('connection lost after commit');
    return result;
  };
  await assert.rejects(f.controller.save(1), code('TECHNICAL_WRITE_UNCONFIRMED'));
  assert.equal(f.controller.state().drafts[1].status, 'uncertain');
  await assert.rejects(f.controller.save(1), code('MECHANISMS_RECONCILE_REQUIRED'));
  f.respond = null;
  assert.equal((await f.controller.reconcile(1)).pending, 0);
  assert.equal(f.calls.filter(call => call.init.method === 'POST').length, 1);
});

test('newer notes remain pending when an earlier dispatched edit is acknowledged', async () => {
  const f = fixture(); await f.controller.load(); f.controller.edit(1, { notes: 'First' });
  f.respond = async (url, init) => {
    if (init.method === 'POST') f.controller.edit(1, { notes: 'Newer' });
    return f.reply(url, init);
  };
  const result = await f.controller.save(1);
  assert.equal(f.remote.notes, 'First'); assert.equal(result.rows[1].notes, 'Newer');
  assert.equal(result.drafts[1].status, 'pending'); assert.equal(result.drafts[1].base.notes, 'First');
});

test('in-flight sign-out retains the original operation as uncertain under the original account', async () => {
  const f = fixture(); await f.controller.load(); f.controller.edit(1, { bookmarked: true });
  f.respond = async (url, init) => {
    const result = await f.reply(url, init);
    if (init.method === 'POST') f.event('SIGNED_OUT', null);
    return result;
  };
  await assert.rejects(f.controller.save(1));
  assert.equal(f.controller.state().owner, null);
  f.respond = null; f.event('SIGNED_IN', session(A)); await f.controller.load();
  assert.equal(f.controller.state().drafts[1].status, 'uncertain');
  assert.equal((await f.controller.reconcile(1)).pending, 0);
});

test('remote edits cause a preserved conflict instead of being overwritten', async () => {
  const f = fixture(); await f.controller.load(); f.controller.edit(1, { notes: 'Mine' });
  f.remote = { ...f.remote, notes: 'Another device' };
  await assert.rejects(f.controller.save(1), code('MECHANISMS_CONFLICT'));
  assert.equal(f.controller.state().drafts[1].desired.notes, 'Mine');
  assert.equal(f.controller.state().drafts[1].remote.notes, 'Another device');
  assert.equal(f.calls.filter(call => call.init.method === 'POST').length, 0);
});

test('legacy ownership or other row metadata drift is also held before an upsert', async () => {
  const f = fixture(); await f.controller.load(); f.controller.edit(1, { notes: 'Mine' });
  f.remote = { ...f.remote, legacy_owner: 'changed-elsewhere' };
  await assert.rejects(f.controller.save(1), code('MECHANISMS_CONFLICT'));
  assert.equal(f.remote.legacy_owner, 'changed-elsewhere');
  assert.equal(f.calls.filter(call => call.init.method === 'POST').length, 0);
});

test('storage failure blocks dispatch and does not erase the in-memory edit', async () => {
  const storage = memory(), f = fixture(storage); await f.controller.load();
  storage.setItem = () => { throw new Error('full'); };
  assert.throws(() => f.controller.edit(1, { notes: 'Copy this note' }), code('MECHANISMS_DRAFT_STORAGE_UNAVAILABLE'));
  await assert.rejects(f.controller.save(1), code('MECHANISMS_DRAFT_STORAGE_UNAVAILABLE'));
  assert.equal(f.controller.state().rows[1].notes, 'Copy this note');
  assert.equal(f.calls.filter(call => call.init.method === 'POST').length, 0);
});

test('reload during a sending operation never silently makes it retryable', async () => {
  const f = fixture(); await f.controller.load(); f.controller.edit(1, { notes: 'Draft' });
  f.respond = async (url, init) => {
    if (init.method === 'POST') {
      const next = fixture(f.shared); await next.controller.load();
      assert.equal(next.controller.state().drafts[1].status, 'uncertain');
      await assert.rejects(next.controller.save(1), code('MECHANISMS_RECONCILE_REQUIRED'));
      assert.equal(next.calls.filter(call => call.init.method === 'POST').length, 0);
    }
    return f.reply(url, init);
  };
  await f.controller.save(1);
});

test('two tabs retain independent movements instead of replacing a stale owner snapshot', async () => {
  const shared = memory(), a = fixture(shared), b = fixture(shared);
  await Promise.all([a.controller.load(), b.controller.load()]);
  a.controller.edit(1, { notes: 'First tab' }); b.controller.edit(2, { notes: 'Second tab' });
  a.event('SIGNED_OUT', null); b.event('SIGNED_OUT', null);
  const next = fixture(shared); await next.controller.load();
  assert.equal(next.controller.state().rows[1].notes, 'First tab');
  assert.equal(next.controller.state().rows[2].notes, 'Second tab');
  assert.equal(next.controller.state().pending, 2);
});

test('same-movement edits from stale tabs retain both variants and block automatic saving', async () => {
  const shared = memory(), a = fixture(shared), b = fixture(shared);
  await Promise.all([a.controller.load(), b.controller.load()]);
  a.controller.edit(1, { notes: 'First version' }); b.controller.edit(1, { notes: 'Second version' });
  const next = fixture(shared); await next.controller.load();
  const draft = next.controller.state().drafts[1];
  assert.equal(draft.status, 'conflict');
  assert.deepEqual([draft.desired.notes, ...draft.alternatives.map(item => item.desired.notes)].sort(),
    ['First version', 'Second version']);
  await assert.rejects(next.controller.save(1), code('MECHANISMS_LOCAL_CONFLICT'));
  assert.equal(next.calls.filter(call => call.init.method === 'POST').length, 0);
});

test('concurrent edits of a restored common revision preserve sibling descendants', async () => {
  const shared = memory(), seed = fixture(shared); await seed.controller.load();
  seed.controller.edit(1, { notes: 'Shared pending baseline' });
  const a = fixture(shared), b = fixture(shared); await Promise.all([a.controller.load(), b.controller.load()]);
  a.controller.edit(1, { notes: 'A descendant' }); b.controller.edit(1, { notes: 'B descendant' });
  const next = fixture(shared); await next.controller.load();
  const draft = next.controller.state().drafts[1];
  assert.deepEqual([draft.desired.notes, ...draft.alternatives.map(item => item.desired.notes)].sort(),
    ['A descendant', 'B descendant']);
  assert.equal(draft.status, 'conflict');
});

test('an acknowledged revision never deletes another tab\'s later pending variant', async () => {
  const shared = memory(), a = fixture(shared), b = fixture(shared);
  await Promise.all([a.controller.load(), b.controller.load()]);
  a.controller.edit(1, { notes: 'Dispatched' });
  a.respond = async (url, init) => {
    if (init.method === 'POST') b.controller.edit(1, { notes: 'Other tab still pending' });
    return a.reply(url, init);
  };
  const result = await a.controller.save(1);
  assert.equal(result.pending, 1); assert.equal(result.rows[1].notes, 'Other tab still pending');
  const next = fixture(shared); await next.controller.load();
  assert.equal(next.controller.state().rows[1].notes, 'Other tab still pending');
  assert.equal(next.controller.state().drafts[1].alternatives.length, 0);
});

test('a competing draft created during preflight stops dispatch without losing either note', async () => {
  const shared = memory(), a = fixture(shared), b = fixture(shared);
  await Promise.all([a.controller.load(), b.controller.load()]);
  a.controller.edit(1, { notes: 'First tab' });
  a.respond = async (url, init) => { b.controller.edit(1, { notes: 'Competing tab' }); return a.reply(url, init); };
  await assert.rejects(a.controller.save(1), code('MECHANISMS_LOCAL_CONFLICT'));
  assert.equal(a.calls.filter(call => call.init.method === 'POST').length, 0);
  assert.equal(a.controller.state().drafts[1].alternatives.length, 1);
});

test('readback retires only its exact uncertain variant while retaining a concurrent edit', async () => {
  const shared = memory(), a = fixture(shared), b = fixture(shared);
  await Promise.all([a.controller.load(), b.controller.load()]);
  a.controller.edit(1, { notes: 'Uncertain' });
  a.respond = async (url, init) => {
    const result = await a.reply(url, init);
    if (init.method === 'POST') throw Error('lost acknowledgement');
    return result;
  };
  await assert.rejects(a.controller.save(1));
  b.controller.edit(1, { notes: 'Separate local edit' });
  a.respond = null;
  const result = await a.controller.reconcile(1);
  assert.equal(result.rows[1].notes, 'Separate local edit');
  assert.equal(result.pending, 1);
  const next = fixture(shared); await next.controller.load();
  assert.equal(next.controller.state().rows[1].notes, 'Separate local edit');
});

test('legacy recovery is retained byte-for-byte while a new revision can be acknowledged', async () => {
  const shared = memory(), legacy = JSON.stringify({ version: 1, owner: A, drafts: {
    1: { owner: A, base: { movement_id: 1, notes: 'Original', archived: false, bookmarked: false, legacy_owner: 'keep-existing' },
      desired: { movement_id: 1, notes: 'Legacy note', archived: false, bookmarked: false, legacy_owner: 'keep-existing' }, status: 'pending', revision: 1 }
  } });
  shared.setItem('mb:technical-drafts:v1:' + A, legacy);
  const f = fixture(shared); await f.controller.load();
  assert.equal(f.controller.state().rows[1].notes, 'Legacy note');
  f.controller.edit(1, { notes: 'New retained revision' }); await f.controller.save(1);
  assert.equal(shared.getItem('mb:technical-drafts:v1:' + A), legacy);
  const next = fixture(shared); await next.controller.load(); assert.equal(next.controller.state().pending, 0);
});

test('dedicated OAuth flow uses only Technical PKCE and confirms local sign-out', async () => {
  const calls = [], config = [];
  const connection = createMechanismsConnection((...args) => { config.push(args); return { auth: {
    exchangeCodeForSession: async code => { calls.push(['exchange', code]); return {}; },
    getUser: async () => ({ data: { user: user(A) } }),
    signInWithOAuth: async value => { calls.push(['oauth', value]); return {}; },
    signOut: async value => { calls.push(['out', value]); return {}; },
    getSession: async () => ({ data: { session: null } })
  } }; });
  assert.equal(await connection.finish('fictional-code'), true);
  await connection.signIn('https://fixture.invalid/Mechanical/Brown_507_Movements/technical-connect.html?ignored=yes#discard');
  await connection.signOut();
  assert.equal(config[0][0], origin); assert.equal(config[0][2].auth.storageKey, storageKey);
  assert.equal(config[0][2].auth.flowType, 'pkce'); assert.equal(config[0][2].auth.detectSessionInUrl, false);
  assert.equal(calls[1][1].options.redirectTo, 'https://fixture.invalid/Mechanical/Brown_507_Movements/technical-connect.html');
  assert.deepEqual(calls[2], ['out', { scope: 'local' }]);
  await assert.rejects(connection.signIn('http://example.invalid/callback'));
});

test('actual page is wired to verified controller with no anonymous REST path', () => {
  const source = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.match(source, /import \{ createMechanismsState \} from '\.\/technical-state\.mjs'/);
  assert.doesNotMatch(source, /fetch\(|Bearer|SUPABASE_KEY|rest\/v1/);
  assert.match(source, /records\.edit\(id, patch\)/);
  const callback = readFileSync(new URL('../technical-connect.html', import.meta.url), 'utf8');
  assert.doesNotMatch(callback, /src=["'][^"']*gate\.js/);
});

test('actual page save continuation cannot restore old private state after a boundary', async () => {
  const source = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const actual = source.slice(source.indexOf('async function savePending('), source.indexOf('function showToast('));
  for (const rejection of [false, true]) {
    let resolve, reject, updates = 0;
    const pending = new Promise((yes, no) => { resolve = yes; reject = no; });
    const label = { textContent: '' }, status = { textContent: 'Boundary message' };
    const context = vm.createContext({ loadEpoch: 1, uid: A, syncStatus: status,
      records: { state: () => ({ owner: context.uid }), save: () => pending },
      updateSync: () => updates++, updateCardChrome: () => updates++, friendlyError: () => 'stale error',
      document: { getElementById: () => label } });
    vm.runInContext(actual, context);
    const result = context.savePending(1);
    if (rejection) reject(Error('old error')); else resolve({ owner: A, rows: { 1: { notes: 'private' } }, drafts: {} });
    context.loadEpoch++; context.uid = null;
    assert.equal(await result, false);
    assert.equal(updates, 0); assert.equal(label.textContent, ''); assert.equal(status.textContent, 'Boundary message');
  }
});

test('actual page readback continuation cannot update or start the next row after a boundary', async () => {
  const source = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const actual = source.slice(source.indexOf('$("#reconcile").onclick ='), source.indexOf('$("#retry").onclick ='));
  let resolve, calls = 0, updates = 0;
  const pending = new Promise(yes => { resolve = yes; }), button = {}, status = { textContent: 'Boundary message' };
  const context = vm.createContext({ loadEpoch: 1, uid: A, syncStatus: status, $: () => button,
    records: { state: () => ({ owner: context.uid, drafts: { 1: {}, 2: {} } }), reconcile: () => { calls++; return pending; } },
    updateSync: () => updates++, render: () => updates++, friendlyError: () => 'stale error' });
  vm.runInContext(actual, context); const result = button.onclick();
  resolve({ owner: A, rows: { 1: { notes: 'private' } }, drafts: {} }); context.loadEpoch++; context.uid = B;
  await result;
  assert.equal(calls, 1); assert.equal(updates, 0); assert.equal(status.textContent, 'Boundary message');
});

test('actual bookmark continuation cannot show a stale success or rerender after a boundary', async () => {
  const source = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const actual = source.slice(source.indexOf('async function action('), source.indexOf('function saveNotes('));
  let resolve, updates = 0; const pending = new Promise(yes => { resolve = yes; });
  const context = vm.createContext({ loadEpoch: 1, userState: { 1: { bookmarked: true } },
    retainEdit: () => true, savePending: () => pending, showToast: () => updates++, render: () => updates++,
    filterBookmarks: true, hideArchived: false });
  vm.runInContext(actual, context); const result = context.action('bookmark', 1);
  resolve(true); context.loadEpoch++; await result; assert.equal(updates, 0);
});
