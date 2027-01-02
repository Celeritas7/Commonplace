/* Node regression tests for Machine Learning's Study offline download (study-sw.js + book/js/offline-worker.js),
 * with an in-memory Cache API, the real files of this repository, and a pretend Supabase for the Ava clips.
 * Run: node Coding/AI_study/tests/offline-worker.cjs   (no network, no packages)
 * A file changed without running tools/build-offline.py fails here too: its SHA-256 no longer matches. */
const vm = require('node:vm'), fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict');
const { webcrypto } = require('node:crypto');
const root = path.resolve(__dirname, '../../..'), base = 'https://test.invalid/Commonplace/Coding/AI_study/';
const CLIPS = 'https://ulgrfumbwjovbjzjiems.supabase.co/storage/v1/object/public/vocabulary-assets/commonplace/ai_study/';
const stores = new Map(), handlers = {};
let online = true, corrupt = '', quota = false, portal = '', fetched = [];
let clipIndex = { name: 'Ava (recorded)', dir: 'ava', pages: { 'notes/math/vectors.html': 'x', 'nb=04_Linear_Models.ipynb': 'x' }, clips: ['0a1b2c3d', '1f2e3d4c', 'deadbeef', '00000001', '00000002'] };
const mp3 = (h) => Buffer.concat([Buffer.from('ID3'), Buffer.alloc(400, h.charCodeAt(0))]);

function url(r) { return typeof r === 'string' ? new URL(r, base).href : r.url; }
function equal(a, b, o = {}) { if (o.ignoreSearch) { a = a.split('?')[0]; b = b.split('?')[0]; } return a === b; }
const caches = {
  async open(name) {
    if (!stores.has(name)) stores.set(name, new Map());
    const m = stores.get(name);
    return {
      async match(r, o) { for (const [k, v] of m) if (equal(k, url(r), o)) return v.clone(); },
      async put(r, res) { if (quota) { const e = new Error('quota'); e.name = 'QuotaExceededError'; throw e; } m.set(url(r), res.clone()); },
      async keys(r, o) { return [...m.keys()].filter((k) => !r || equal(k, url(r), o)).map((k) => new Request(k)); },
      async delete(r) { return m.delete(url(r)); },
      async add(r) { await this.put(r, await fetcher(r)); },
    };
  },
  async keys() { return [...stores.keys()]; },
  async delete(n) { return stores.delete(n); },
};
function reply(data, type, status = 200, ct = 'application/octet-stream') {
  const res = new Response(data, { status, headers: { 'Content-Type': ct } });
  Object.defineProperty(res, 'type', { value: type });
  return res;
}
async function fetcher(r) {
  const u = url(r); fetched.push(u);
  if (!online) throw new TypeError('Failed to fetch');
  if (u.startsWith(CLIPS)) {
    const name = u.slice(CLIPS.length).split('?')[0];
    if (name === 'clips.json') return reply(JSON.stringify(clipIndex), 'cors', 200, 'application/json');
    const h = (/^ava\/([0-9a-f]{8})\.mp3$/.exec(name) || [])[1];
    if (h && h === portal) return reply('<html>Sign in to the Wi-Fi</html>', 'cors', 200, 'text/html');
    return h && clipIndex.clips.includes(h) ? reply(mp3(h), 'cors', 200, 'audio/mpeg') : reply('Not found', 'cors', 404);
  }
  let file = decodeURIComponent(new URL(u).pathname).replace('/Commonplace/', '');
  if (file.endsWith('/')) file += 'index.html';
  const data = corrupt && file.endsWith(corrupt) ? 'portal' : fs.existsSync(path.join(root, file)) ? fs.readFileSync(path.join(root, file)) : null;
  return reply(data || 'Not found', 'basic', data ? 200 : 404, file.endsWith('.html') ? 'text/html' : 'application/octet-stream');
}
const ctx = vm.createContext({ URL, Request, Response, Headers, Map, Set, AbortController, setTimeout, clearTimeout, setInterval, clearInterval, Uint8Array, TypeError, crypto: webcrypto, caches, fetch: fetcher, console });
ctx.self = { location: { href: base + 'study-sw.js', origin: new URL(base).origin }, clients: { claim: async () => {} }, skipWaiting: async () => {}, addEventListener: (n, f) => (handlers[n] ||= []).push(f) };
ctx.importScripts = (...names) => names.forEach((n) => vm.runInContext(fs.readFileSync(path.join(root, 'Coding/AI_study', n), 'utf8'), ctx));
vm.runInContext(fs.readFileSync(path.join(root, 'Coding/AI_study/study-sw.js'), 'utf8'), ctx);

async function request(relative, mode = 'cors', headers) {
  let output = null; const waits = [];
  const ev = { request: { url: new URL(relative, base).href, method: 'GET', mode, headers: headers ? new Headers(headers) : new Headers() }, respondWith: (p) => (output = p), waitUntil: (p) => waits.push(p) };
  for (const f of handlers.fetch) f(ev);
  if (!output) return null;                       /* not answered by the worker: the browser goes to the network */
  const res = await output; await Promise.all(waits); return res;
}
const port = () => ({ postMessage() {} });
const assets = () => ctx.self.AI_OFFLINE_ASSETS;

(async () => {
  let s = await ctx.packStatus();
  assert.equal(s.basic.ready, false); assert.equal(s.science.ready, false); assert.equal(s.voice.ready, false);
  assert.equal(s.voice.total, ctx.self.AI_OFFLINE_VOICE.clips);
  assert.ok(assets().basic.some((a) => a.url === 'book/offline.html'), 'Study offline page is in the download');
  assert.ok(assets().basic.some((a) => a.url === 'files/05_Preprocessing.ipynb'), 'notebooks are in the download');
  assert.ok(assets().basic.some((a) => a.url === '../../_lib/pyodide/pyodide.asm.wasm'), 'Python runtime is in the download');
  assert.ok(!assets().basic.concat(assets().science).some((a) => /^(lab|notebooks|tree|repl|build|static)\//.test(a.url)), 'JupyterLite is left alone');
  console.log('PASS: manifest lists pages, notes, notebooks and the runtime, and leaves JupyterLite out');

  corrupt = 'python_stdlib.zip'; let progress = 0;
  await assert.rejects(() => ctx.downloadPack('basic', { postMessage: () => progress++ }), /unexpected file/);
  assert.ok(progress > 0); assert.equal((await ctx.packStatus()).basic.ready, false);
  corrupt = ''; await ctx.downloadPack('basic', port()); assert.equal((await ctx.packStatus()).basic.ready, true);
  console.log('PASS: a wrong file is refused; the stopped download resumes and every file matches its SHA-256');

  /* Python's own download already holds one library: it is used, not downloaded again */
  const shared = assets().science.find((a) => a.url.includes('numpy-'));
  const py = await caches.open('cp-python-downloads-v1');
  await py.put(ctx.packKey(shared), new Response(fs.readFileSync(path.join(root, '_lib/pyodide', shared.url.split('/').pop()))));
  fetched = []; await ctx.downloadPack('science', port());
  assert.ok(!fetched.includes(ctx.packURL(shared)), 'file saved by Python is not fetched again');
  s = await ctx.packStatus(); assert.equal(s.science.ready, true);
  assert.ok(!(await (await caches.open(ctx.PACK_CACHE)).match(ctx.packKey(shared))), 'no second copy of it');
  console.log('PASS: libraries download; files Python already saved are shared, not doubled');

  portal = '1f2e3d4c';
  await assert.rejects(() => ctx.downloadPack('voice', port()), /not a sound clip/);
  s = await ctx.packStatus(); assert.equal(s.voice.ready, false); assert.equal(s.voice.total, 5); assert.ok(s.voice.done < 5);
  portal = ''; await ctx.downloadPack('voice', port());
  s = await ctx.packStatus(); assert.equal(s.voice.ready, true); assert.equal(s.voice.done, 5); assert.equal(s.voice.pages, 2);
  console.log('PASS: Ava clips: a Wi-Fi sign-in page is refused, the download resumes and completes from clips.json');

  online = false; fetched = [];
  assert.equal((await request('../../_lib/pyodide/pyodide.asm.wasm')).status, 200);
  assert.equal((await request('../../_lib/pyodide/' + shared.url.split('/').pop())).status, 200, 'shared library served from Python\'s copy');
  assert.equal(fetched.filter((u) => u.includes('/_lib/pyodide/')).length, 0, 'runtime needs no network request');
  assert.match(await (await request('index.html', 'navigate')).text(), /Machine Learning/);
  assert.match(await (await request('book/reader.html?nb=12_Clustering.ipynb&sec=3', 'navigate')).text(), /<html/i);
  assert.match(await (await request('notes/math/probability.html', 'navigate')).text(), /<html/i);
  assert.equal((await request('files/12_Clustering.ipynb')).status, 200);
  assert.equal((await request('files/data/adult.csv.gz')).status, 200);
  assert.equal((await request('../../_lib/mathjax/input/tex/extensions/physics.js')).status, 200);
  const missing = await (await request('book/never-made.html', 'navigate')).text();
  assert.match(missing, /saved for offline yet/); assert.match(missing, /book\/offline\.html/);
  console.log('PASS: offline, pages that were never opened still load, with the runtime, notebooks and data');

  const index = await request(CLIPS + 'clips.json');
  assert.equal(index.status, 200); assert.deepEqual((await index.json()).clips, clipIndex.clips);
  const clip = await request(CLIPS + 'ava/deadbeef.mp3', 'no-cors');
  assert.equal(clip.status, 200); assert.equal(Buffer.from(await clip.arrayBuffer()).subarray(0, 3).toString(), 'ID3');
  const part = await request(CLIPS + 'ava/deadbeef.mp3', 'no-cors', { range: 'bytes=0-9' });
  assert.equal(part.status, 206); assert.equal(part.headers.get('Content-Range'), 'bytes 0-9/403'); assert.equal((await part.arrayBuffer()).byteLength, 10);
  const tail = await request(CLIPS + 'ava/deadbeef.mp3', 'no-cors', { range: 'bytes=400-' });
  assert.equal(tail.status, 206); assert.equal(tail.headers.get('Content-Range'), 'bytes 400-402/403');
  await assert.rejects(() => request(CLIPS + 'ava/99999999.mp3', 'no-cors'), /Failed to fetch/);
  assert.equal(await request('https://cdn.example.invalid/lib.js'), null, 'other sites are never answered here');
  console.log('PASS: offline, Listen gets clips.json and the clips (ranges too); other sites untouched');

  online = true;
  let waits = [];
  await caches.open('aistudy-v3'); await caches.open('other-app');
  handlers.activate.forEach((f) => f({ waitUntil: (p) => waits.push(p) })); await Promise.all(waits);
  assert.ok(!stores.has('aistudy-v3')); assert.ok(stores.has('other-app'));
  assert.ok(stores.has(ctx.PACK_CACHE)); assert.ok(stores.has('cp-python-downloads-v1'));
  s = await ctx.packStatus(); assert.ok(s.basic.ready && s.science.ready && s.voice.ready);
  console.log('PASS: an update of study-sw.js keeps every download and other sections\' caches');

  /* a page recorded again: one clip gone, one new */
  clipIndex = Object.assign({}, clipIndex, { clips: ['0a1b2c3d', '1f2e3d4c', 'deadbeef', '00000001', '00000003'] });
  online = false; s = await ctx.packStatus(); assert.equal(s.voice.ready, true, 'offline, the saved list still counts');
  online = true; await ctx.downloadPack('voice', port());
  const vc = await caches.open(ctx.PACK_CACHE);
  assert.ok(await vc.match(CLIPS + 'ava/00000003.mp3')); assert.ok(!(await vc.match(CLIPS + 'ava/00000002.mp3')));
  assert.equal((await ctx.packStatus()).voice.ready, true);
  console.log('PASS: after new recordings, Check for new files adds the new clips and removes the old');

  const one = assets().basic.find((a) => a.url === 'book/js/home.js');
  await vc.delete(ctx.packKey(one)); assert.equal((await ctx.packStatus()).basic.ready, false);
  quota = true; await assert.rejects(() => ctx.downloadPack('basic', port()), /Not enough storage/); quota = false;
  await ctx.downloadPack('basic', port()); assert.equal((await ctx.packStatus()).basic.ready, true);
  console.log('PASS: a missing file is noticed; a full device gives a clear message and can resume');
  console.log('ALL MACHINE LEARNING OFFLINE CHECKS PASSED');
})().catch((e) => { console.error(e); process.exitCode = 1; });
