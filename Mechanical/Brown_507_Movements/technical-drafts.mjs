// Local recovery journal. Separate revision keys prevent one tab's stale snapshot
// from replacing another tab's notes. This is not a server authorization boundary.
const LEGACY = 'mb:technical-drafts:v1:';
const PREFIX = 'mb:technical-drafts:v2:';
const clone = value => JSON.parse(JSON.stringify(value));
const fail = code => { throw Object.assign(new Error(code), { code }); };
const ordered = value => value && typeof value === 'object' && !Array.isArray(value)
  ? Object.fromEntries(Object.keys(value).sort().map(key => [key, ordered(value[key])]))
  : Array.isArray(value) ? value.map(ordered) : value;

export function createDraftJournal(storage) {
  function check(draft, uid, id) {
    if (!draft || String(draft.desired?.movement_id) !== String(id) || draft.owner !== uid ||
        !['pending', 'sending', 'uncertain', 'conflict'].includes(draft.status) ||
        !Number.isSafeInteger(draft.revision) || draft.revision < 1)
      fail('MECHANISMS_DRAFT_RECOVERY_REQUIRED');
  }
  function read(uid, preferred = {}, recovering = false) {
    const entries = new Map(), superseded = new Set();
    try {
      const legacy = JSON.parse(storage.getItem(LEGACY + uid) || 'null');
      if (legacy) {
        if (legacy.version !== 1 || legacy.owner !== uid || !legacy.drafts || Array.isArray(legacy.drafts))
          fail('MECHANISMS_DRAFT_RECOVERY_REQUIRED');
        for (const [id, draft] of Object.entries(legacy.drafts)) {
          check(draft, uid, id);
          // Include exact contents so a still-open older client cannot silently
          // replace a legacy revision already referenced by this journal.
          const ref = 'legacy:' + id + ':' + JSON.stringify(ordered(draft));
          entries.set(ref, { id, ref, draft });
        }
      }
      const prefix = PREFIX + uid + ':';
      const keys = [];
      for (let index = 0; index < storage.length; index++) {
        const key = storage.key(index);
        if (key?.startsWith(prefix)) keys.push(key);
      }
      for (const key of keys) {
        const entry = JSON.parse(storage.getItem(key) || 'null');
        if (!entry || entry.version !== 2 || entry.owner !== uid ||
            key !== prefix + entry.ref || !['draft', 'superseded', 'settled'].includes(entry.kind) ||
            !Number.isSafeInteger(entry.id) || entry.id < 1 ||
            (entry.parent !== null && typeof entry.parent !== 'string'))
          fail('MECHANISMS_DRAFT_RECOVERY_REQUIRED');
        if (entry.parent) superseded.add(entry.parent);
        if (entry.kind === 'draft') {
          check(entry.draft, uid, entry.id);
          entries.set(entry.ref, entry);
        } else superseded.add(entry.ref);
      }
    } catch { fail('MECHANISMS_DRAFT_RECOVERY_REQUIRED'); }
    const groups = {};
    for (const [ref, entry] of entries) {
      if (superseded.has(ref)) continue;
      const draft = { ...clone(entry.draft), ref };
      if (recovering && draft.status === 'sending') draft.status = 'uncertain';
      (groups[entry.id] ||= []).push(draft);
    }
    const result = {};
    for (const [id, variants] of Object.entries(groups)) {
      variants.sort((a, b) => a.ref.localeCompare(b.ref));
      const chosen = variants.find(draft => draft.ref === preferred[id]?.ref) || variants[0];
      result[id] = { ...chosen, alternatives: variants.filter(draft => draft !== chosen) };
    }
    return result;
  }
  function compact(uid, ref, kind) {
    const key = PREFIX + uid + ':' + ref;
    const previous = JSON.parse(storage.getItem(key) || 'null');
    if (!previous) return;
    if (previous.owner !== uid || previous.ref !== ref) fail('MECHANISMS_DRAFT_RECOVERY_REQUIRED');
    const { version, owner, id, parent } = previous;
    // Keep the lineage marker, not every keystroke's full notes. Never remove a
    // sibling variant or acknowledge a different revision of the same movement.
    storage.setItem(key, JSON.stringify({ version, owner, id, ref, parent, kind }));
  }
  function write(uid, id, draft) {
    check(draft, uid, id);
    const parent = draft.ref || null, ref = globalThis.crypto.randomUUID();
    const { ref: ignored, alternatives, ...value } = draft;
    const entry = { version: 2, owner: uid, id: Number(id), ref, parent, kind: 'draft', draft: clone(value) };
    try { storage.setItem(PREFIX + uid + ':' + ref, JSON.stringify(entry)); }
    catch { fail('MECHANISMS_DRAFT_STORAGE_UNAVAILABLE'); }
    draft.ref = ref;
    // The new key is durable first. Failed compaction merely retains older data.
    if (parent && !parent.startsWith('legacy:')) {
      try { compact(uid, parent, 'superseded'); } catch { /* retained */ }
    }
    return draft;
  }
  function settle(uid, id, ref) {
    try {
      if (ref.startsWith('legacy:')) {
        const marker = globalThis.crypto.randomUUID();
        storage.setItem(PREFIX + uid + ':' + marker, JSON.stringify({ version: 2,
          owner: uid, id: Number(id), ref: marker, parent: ref, kind: 'settled' }));
      } else compact(uid, ref, 'settled');
    } catch { fail('MECHANISMS_DRAFT_STORAGE_UNAVAILABLE'); }
  }
  return Object.freeze({ read, write, settle });
}
