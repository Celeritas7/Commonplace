import { createVerifiedRest } from './verified-rest.mjs';
import { projectRef, publishableKey } from './technical-config.mjs';
import { createDraftJournal } from './technical-drafts.mjs';

const TABLE = 'mechanisms_book_user_state';
const clone = value => JSON.parse(JSON.stringify(value));
const fail = code => { throw Object.assign(new Error(code), { code }); };
const fields = row => row && { movement_id: row.movement_id,
  bookmarked: Boolean(row.bookmarked), archived: Boolean(row.archived), notes: row.notes || null };
const same = (a, b) => JSON.stringify(fields(a)) === JSON.stringify(fields(b));
const ordered = value => value && typeof value === 'object' && !Array.isArray(value)
  ? Object.fromEntries(Object.keys(value).sort().map(key => [key, ordered(value[key])]))
  : Array.isArray(value) ? value.map(ordered) : value;
const sameBase = (a, b) => JSON.stringify(ordered(a)) === JSON.stringify(ordered(b));

// Real app controller; tests inject only Auth, HTTP and browser storage.
// Drafts are local recovery data, not authorization and not a substitute for RLS.
export function createMechanismsState({ createClient, fetchImpl, storage, onBoundary = () => {} }) {
  let owner = null, epoch = 0, rows = {}, drafts = {}, loadNumber = 0;
  const journal = createDraftJournal(storage), dirty = new Set();
  const inFlight = new Map();
  const transport = createVerifiedRest({ projectRef, publishableKey, createClient, fetchImpl,
    resources: {
      mechanisms_book_movements: ['GET'], mechanisms_book_categories: ['GET'],
      mechanisms_book_movement_categories: ['GET'], mechanisms_book_user_state: ['GET', 'POST']
    },
    onInvalidate() {
      epoch++; owner = null; rows = {}; drafts = {}; dirty.clear(); loadNumber++;
      // Drafts were persisted before dispatch. Never delete another account's recovery data.
      onBoundary();
    }
  });
  function persist(id, draft = drafts[id], uid = owner) {
    if (!uid) fail('MECHANISMS_SIGN_IN_REQUIRED');
    journal.write(uid, id, draft);
    if (uid === owner) dirty.delete(Number(id));
  }
  function refresh() {
    const restored = journal.read(owner, drafts);
    // Storage failure must not discard the unsaved in-memory text while the tab
    // stays open. A save retries durability before it can dispatch anything.
    for (const id of dirty) restored[id] = drafts[id];
    drafts = restored;
  }
  function fence(uid, generation) {
    if (owner !== uid || epoch !== generation) fail('MECHANISMS_SESSION_CHANGED');
  }
  async function verified(uid = owner) {
    const generation = epoch, lease = await transport.begin();
    if (generation !== epoch || (uid && lease.uid !== uid)) {
      transport.release(lease); fail('MECHANISMS_SESSION_CHANGED');
    }
    return { lease, generation, uid: lease.uid };
  }
  function state() {
    const visible = clone(rows);
    const pending = clone(drafts);
    for (const [id, draft] of Object.entries(drafts)) {
      visible[id] = clone(draft.desired);
      if (draft.alternatives?.length) pending[id].status = 'conflict';
    }
    return { owner, rows: visible, drafts: pending, pending: Object.keys(drafts).length };
  }
  async function load() {
    epoch++; owner = null; rows = {}; drafts = {}; dirty.clear();
    const number = ++loadNumber;
    const op = await verified(null);
    try {
      const resources = [
        ['mechanisms_book_movements', 'select=*&order=id.asc'],
        ['mechanisms_book_categories', 'select=*&order=sort_order.asc'],
        ['mechanisms_book_movement_categories', 'select=*'], [TABLE, 'select=*']
      ];
      const values = await Promise.all(resources.map(([table, query]) =>
        transport.request(op.lease, table, { query })));
      await transport.assert(op.lease);
      if (op.generation !== epoch || number !== loadNumber) fail('MECHANISMS_SESSION_CHANGED');
      if (values.some(value => !Array.isArray(value.data))) fail('MECHANISMS_RESPONSE_INVALID');
      const restored = journal.read(op.uid, {}, true);
      owner = op.uid; rows = Object.fromEntries(values[3].data.map(row => [row.movement_id, row]));
      drafts = restored;
      return { movements: values[0].data, categories: values[1].data,
        movementCategories: values[2].data, ...state() };
    } finally { transport.release(op.lease); }
  }
  function edit(id, patch) {
    if (!owner) fail('MECHANISMS_SIGN_IN_REQUIRED');
    if (!Number.isSafeInteger(id) || id < 1 || !patch ||
        Object.keys(patch).some(key => !['notes', 'bookmarked', 'archived'].includes(key)) ||
        ('notes' in patch && patch.notes !== null && typeof patch.notes !== 'string') ||
        ['bookmarked', 'archived'].some(key => key in patch && typeof patch[key] !== 'boolean'))
      fail('MECHANISMS_EDIT_INVALID');
    const prior = drafts[id];
    const current = prior?.desired || rows[id] || { movement_id: id, archived: false, bookmarked: false, notes: null };
    drafts[id] = { ...(prior || { owner, base: clone(rows[id] || null), status: 'pending' }),
      desired: { ...clone(current), ...patch, movement_id: id }, revision: (prior?.revision || 0) + 1 };
    dirty.add(id);
    persist(id); // Unique revision is durable before debounce/navigation.
    refresh(); // Include other tabs' independent variants without overwriting them.
    return state();
  }
  async function save(id) {
    const uid = owner;
    if (!uid) fail('MECHANISMS_SIGN_IN_REQUIRED');
    const busyKey = `${uid}:${id}`;
    if (inFlight.has(busyKey)) return inFlight.get(busyKey);
    const work = saveOnce(id, uid).finally(() => inFlight.delete(busyKey));
    inFlight.set(busyKey, work);
    return work;
  }
  async function saveOnce(id, uid) {
    if (dirty.has(id)) persist(id);
    refresh();
    let draft = drafts[id];
    if (!draft) return state();
    if (draft.alternatives?.length) fail('MECHANISMS_LOCAL_CONFLICT');
    if (draft.status !== 'pending') fail('MECHANISMS_RECONCILE_REQUIRED');
    const op = await verified(uid);
    let dispatched = false, sentRef;
    try {
      fence(uid, op.generation);
      if (draft.ref !== drafts[id]?.ref || draft.status !== 'pending') fail('MECHANISMS_EDIT_CHANGED');
      // Read before write: do not overwrite a changed row after an offline/reload interval.
      const result = await transport.request(op.lease, TABLE, { query: `movement_id=eq.${id}&select=*` });
      await transport.assert(op.lease); fence(uid, op.generation);
      if (!Array.isArray(result.data) || result.data.length > 1) fail('MECHANISMS_RESPONSE_INVALID');
      const current = result.data[0] || null;
      // Recheck the journal after the network read. A second tab may have
      // created a conflicting draft while this tab was awaiting the server.
      refresh();
      if (draft.ref !== drafts[id]?.ref || drafts[id]?.alternatives?.length)
        fail('MECHANISMS_LOCAL_CONFLICT');
      draft = drafts[id];
      if (!sameBase(current, draft.base)) {
        draft.status = 'conflict'; draft.remote = clone(current); persist(id); fail('MECHANISMS_CONFLICT');
      }
      const sent = clone(draft.desired), revision = draft.revision;
      draft.status = 'sending'; draft.sent = sent; draft.sentRevision = revision; persist(id);
      sentRef = draft.ref;
      dispatched = true;
      const acknowledged = await transport.request(op.lease, TABLE, { method: 'POST', body: sent,
        prefer: 'resolution=merge-duplicates,return=representation' });
      await transport.assert(op.lease); fence(uid, op.generation);
      if (!Array.isArray(acknowledged.data) || acknowledged.data.length !== 1 ||
          !same(acknowledged.data[0], sent)) fail('MECHANISMS_WRITE_UNCONFIRMED');
      // Keep server-generated metadata for the next drift check (for example updated_at).
      const savedRow = acknowledged.data[0];
      rows[id] = savedRow;
      const latest = drafts[id];
      if (latest?.ref !== sentRef && latest?.sentRevision === revision && same(latest.sent, sent)) {
        latest.base = clone(savedRow); latest.status = 'pending'; delete latest.sent; delete latest.sentRevision;
        persist(id);
      }
      journal.settle(uid, id, sentRef); // Exact acknowledged revision only.
      refresh();
      return state();
    } catch (error) {
      if (dispatched) {
        // Keep this exact dispatched body even if a newer edit or account switch happened.
        const latest = owner === uid ? drafts[id] : null;
        const entry = latest?.sentRevision === draft.sentRevision && same(latest?.sent, draft.sent)
          ? latest : clone(draft);
        entry.status = error.code === 'TECHNICAL_REQUEST_REJECTED' && !error.uncertain ? 'pending' : 'uncertain';
        persist(id, entry, uid);
        if (owner === uid) refresh();
      }
      throw error;
    } finally { transport.release(op.lease); }
  }
  async function reconcile(id) {
    if (!owner) fail('MECHANISMS_SIGN_IN_REQUIRED');
    if (dirty.has(id)) persist(id);
    refresh();
    const uid = owner, draft = drafts[id];
    if (!draft) return state();
    if (inFlight.has(`${uid}:${id}`)) fail('MECHANISMS_SAVE_IN_PROGRESS');
    const op = await verified(uid);
    try {
      const result = await transport.request(op.lease, TABLE, { query: `movement_id=eq.${id}&select=*` });
      await transport.assert(op.lease); fence(uid, op.generation);
      if (draft.ref !== drafts[id]?.ref) fail('MECHANISMS_EDIT_CHANGED');
      if (!Array.isArray(result.data) || result.data.length > 1) fail('MECHANISMS_RESPONSE_INVALID');
      const remote = result.data[0] || null;
      if (draft.sent && same(remote, draft.sent)) {
        rows[id] = clone(remote);
        if (same(remote, draft.desired)) journal.settle(uid, id, draft.ref);
        else {
          draft.base = clone(remote); draft.status = 'pending'; delete draft.sent; delete draft.sentRevision;
          persist(id);
        }
      } else if (sameBase(remote, draft.base)) {
        draft.status = 'pending'; delete draft.sent; delete draft.sentRevision;
        persist(id);
      } else {
        draft.status = 'conflict'; draft.remote = clone(remote);
        persist(id);
      }
      refresh();
      return state();
    } finally { transport.release(op.lease); }
  }
  function close() { transport.close(); }
  return Object.freeze({ load, edit, save, reconcile, state, close });
}
