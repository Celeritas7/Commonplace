/* offline-worker.js — Machine Learning · Study offline downloads. Imported by study-sw.js.
 *
 * The same method as Python's lib/offline-worker.js: each file listed in offline-assets.js is saved under its
 * SHA-256, checked before it counts, and kept when the app updates. A download that stops keeps what it saved.
 *
 *   basic    pages, notes, notebooks, data, shared fonts/libraries and the Python runtime
 *   science  the bundled Python libraries (the same files as Python's "Data & plotting libraries")
 *   voice    the Ava recorded clips from Supabase Storage. Their list is the live clips.json, read when the
 *            download starts and saved with the clips, because clips are added after a page is recorded.
 *
 * Downloads are kept in PACK_CACHE, which does not start with "aistudy-", so study-sw.js never deletes it.
 * Files that Python's own Study offline download already saved (Pyodide and its libraries) are used from
 * Python's cache and not downloaded twice. That cache is only ever read here.
 */
var PACK_CACHE = 'cp-aiml-downloads-v1';
var SHARED_PACK_CACHES = ['cp-python-downloads-v1'];
var CLIPS_BASE = self.AI_CLIPS_BASE || 'https://ulgrfumbwjovbjzjiems.supabase.co/storage/v1/object/public/vocabulary-assets/commonplace/ai_study/';
var CLIPS_INDEX = CLIPS_BASE + 'clips.json';
var packDownloads = {};

function packURL(asset) { return new URL(asset.url, self.location.href).href; }
function packKey(asset) { var url = new URL(packURL(asset)); url.searchParams.set('__cp_revision', asset.revision); return url.href; }
var packAssets = Object.values(self.AI_OFFLINE_ASSETS).flat();
var packByURL = new Map(packAssets.map(function (a) { return [packURL(a), a]; }));

function requestedAsset(req) {
  var url = new URL(req.url); url.search = ''; url.hash = '';
  return packByURL.get(url.href);
}
async function matchSaved(key) {
  var hit = await (await caches.open(PACK_CACHE)).match(key);
  for (var i = 0; !hit && i < SHARED_PACK_CACHES.length; i++) {
    if ((await caches.keys()).indexOf(SHARED_PACK_CACHES[i]) >= 0) hit = await (await caches.open(SHARED_PACK_CACHES[i])).match(key);
  }
  return hit || null;
}
async function savedKeys() {
  var names = [PACK_CACHE].concat(SHARED_PACK_CACHES), have = await caches.keys(), keys = new Set();
  for (var name of names) {
    if (name !== PACK_CACHE && have.indexOf(name) < 0) continue;
    (await (await caches.open(name)).keys()).forEach(function (r) { keys.add(r.url); });
  }
  return keys;
}
async function savedPackResponse(req) {
  var asset = requestedAsset(req);
  return asset ? await matchSaved(packKey(asset)) : null;
}
/* An older copy of a listed file, for when the app updated but this device has not downloaded again yet. */
async function olderPackResponse(req) {
  var asset = requestedAsset(req);
  return asset ? (await (await caches.open(PACK_CACHE)).match(packURL(asset), { ignoreSearch: true })) || null : null;
}

/* ---------- Ava clips ---------- */
function isClip(url) { return url.indexOf(CLIPS_BASE) === 0 && /\.mp3$/.test(url.split('?')[0]); }
async function savedClipIndex() {
  var res = await (await caches.open(PACK_CACHE)).match(CLIPS_INDEX);
  if (!res) return null;
  try { return await res.json(); } catch (e) { return null; }
}
function clipList(index) {
  if (!index || !index.dir || !Array.isArray(index.clips)) return [];
  return index.clips.filter(function (h) { return /^[0-9a-f]{8}$/.test(h); })
    .map(function (h) { return CLIPS_BASE + encodeURIComponent(index.dir) + '/' + h + '.mp3'; });
}
/* A clip counts only if it is really an MP3: a Wi-Fi sign-in page or an error page must never be saved as one. */
function looksLikeMp3(bytes) {
  if (bytes.length < 200) return false;
  if (bytes[0] === 0x49 && bytes[1] === 0x44 && bytes[2] === 0x33) return true;     /* "ID3" tag */
  return bytes[0] === 0xff && (bytes[1] & 0xe0) === 0xe0;                             /* MPEG frame sync */
}
/* The audio player asks for byte ranges; Safari will not play a clip that is not answered with 206. */
async function clipResponse(req, saved) {
  var range = req.headers && req.headers.get && req.headers.get('range');
  var m = range && /^bytes=(\d*)-(\d*)$/.exec(range.trim());
  if (!m) return saved;
  var data = new Uint8Array(await saved.arrayBuffer()), size = data.length;
  var start = m[1] === '' ? Math.max(0, size - Number(m[2])) : Number(m[1]);
  var end = m[1] === '' || m[2] === '' ? size - 1 : Math.min(Number(m[2]), size - 1);
  if (start >= size || start > end) return new Response('', { status: 416, headers: { 'Content-Range': 'bytes */' + size } });
  return new Response(data.slice(start, end + 1), { status: 206, headers: {
    'Content-Type': 'audio/mpeg', 'Content-Length': String(end - start + 1), 'Content-Range': 'bytes ' + start + '-' + end + '/' + size, 'Accept-Ranges': 'bytes' } });
}
async function handleClipRequest(req) {
  var url = req.url.split('?')[0].split('#')[0];
  if (url === CLIPS_INDEX) {
    /* the live list first, so a newly recorded page plays; the saved list when there is no connection */
    var controller = new AbortController(), timer = setTimeout(function () { controller.abort(); }, 3500);
    try {
      var live = await fetch(req.url, { cache: 'no-cache', mode: 'cors', signal: controller.signal });
      if (live.ok) return live;
    } catch (e) { /* offline: use the saved list */ }
    finally { clearTimeout(timer); }
    var savedIndex = await (await caches.open(PACK_CACHE)).match(CLIPS_INDEX);
    return savedIndex || new Response('', { status: 504, statusText: 'Offline' });
  }
  var saved = await (await caches.open(PACK_CACHE)).match(url);
  if (saved) return clipResponse(req, saved);
  return fetch(req);
}

/* ---------- status and downloads ---------- */
async function packStatus() {
  var keys = await savedKeys(), result = {};
  for (var name of ['basic', 'science']) {
    var assets = self.AI_OFFLINE_ASSETS[name], done = 0, remaining = 0, bytes = 0;
    for (var asset of assets) {
      bytes += asset.bytes;
      if (keys.has(packKey(asset))) done++; else remaining += asset.bytes;
    }
    result[name] = { done: done, total: assets.length, bytes: bytes, remainingBytes: remaining, ready: done === assets.length };
  }
  var index = await savedClipIndex(), list = clipList(index), est = self.AI_OFFLINE_VOICE || { clips: 0, bytes: 0 };
  var vdone = list.filter(function (u) { return keys.has(u); }).length;
  var total = list.length || est.clips, per = est.clips ? est.bytes / est.clips : 0;
  result.voice = { done: vdone, total: total, bytes: Math.round(total * per), remainingBytes: Math.round((total - vdone) * per),
    ready: !!list.length && vdone === list.length, estimate: true, pages: index && index.pages ? Object.keys(index.pages).length : est.pages };
  return result;
}

async function saveOne(cache, url, key, check, port, done, total) {
  var controller = new AbortController();
  var timeout = setTimeout(function () { controller.abort(); }, 180000);
  var heartbeat = setInterval(function () { port.postMessage({ progress: true, done: done, total: total }); }, 10000);
  try {
    var res = await fetch(url, { cache: 'reload', mode: 'cors', signal: controller.signal });
    if (!res.ok || res.type === 'opaque') throw new Error('File unavailable');
    var data = await res.arrayBuffer();
    await check(data);
    await cache.put(key, new Response(data, { status: 200, headers: res.headers }));
  } catch (e) {
    if (e.name === 'QuotaExceededError') throw new Error('Not enough storage. Free some space on this device and resume. Saved study progress has not been removed.');
    throw new Error('Download paused at ' + url.split('/').pop() + '. ' + (e.message || 'Check your connection') + '. Reconnect and resume; saved files are kept.');
  } finally { clearTimeout(timeout); clearInterval(heartbeat); }
}

async function downloadFiles(name, port) {
  var cache = await caches.open(PACK_CACHE), assets = self.AI_OFFLINE_ASSETS[name], done = 0;
  for (var asset of assets) {
    if (!(await matchSaved(packKey(asset)))) {
      await saveOne(cache, packURL(asset), packKey(asset), async function (data) {
        // A captive portal, stale deployment or cut-off reply must never count as ready.
        var hash = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', data))).map(function (b) { return b.toString(16).padStart(2, '0'); }).join('');
        if (hash !== asset.revision) throw new Error('The app is updating or the connection returned an unexpected file');
      }, port, done, assets.length);
      // Only discard older copies after the replacement has saved successfully.
      var keys = await cache.keys(packURL(asset), { ignoreSearch: true });
      for (var key of keys) if (key.url !== packKey(asset)) await cache.delete(key);
    }
    done++;
    port.postMessage({ progress: true, done: done, total: assets.length });
  }
}

async function downloadVoice(port) {
  var cache = await caches.open(PACK_CACHE), index;
  try {
    var res = await fetch(CLIPS_INDEX, { cache: 'no-cache', mode: 'cors' });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    index = await res.clone().json();
    if (!clipList(index).length) throw new Error('no recorded pages yet');
    await cache.put(CLIPS_INDEX, res);
  } catch (e) {
    index = await savedClipIndex();
    if (!index) throw new Error('Could not read the list of Ava clips (' + (e.message || 'no connection') + '). Reconnect and try again.');
  }
  var list = clipList(index), done = 0, next = 0, failed = null;
  var keep = new Set(list);
  // Four at a time: thousands of small clips, so one by one would take far longer than the bytes need.
  async function lane() {
    while (next < list.length && !failed) {
      var url = list[next++];
      if (!(await cache.match(url))) {
        try { await saveOne(cache, url, url, async function (data) {
          if (!looksLikeMp3(new Uint8Array(data))) throw new Error('The connection returned something that is not a sound clip');
        }, port, done, list.length); }
        catch (e) { failed = failed || e; return; }
      }
      done++;
      port.postMessage({ progress: true, done: done, total: list.length });
    }
  }
  await Promise.all([lane(), lane(), lane(), lane()]);
  if (failed) throw failed;
  // Clips no longer in clips.json (a page was recorded again) are removed once the new set is complete.
  for (var key of await cache.keys()) if (isClip(key.url) && !keep.has(key.url)) await cache.delete(key);
}

async function downloadPack(name, port) {
  if (!self.AI_OFFLINE_ASSETS[name] && name !== 'voice') throw new Error('Unknown download.');
  if (packDownloads[name]) throw new Error('This download is already running. Keep its screen open, then check again.');
  packDownloads[name] = true;
  try {
    if (name === 'voice') await downloadVoice(port); else await downloadFiles(name, port);
  } finally { delete packDownloads[name]; }
}

self.addEventListener('message', function (event) {
  var data = event.data || {}, port = event.ports && event.ports[0];
  if (!port || !/^offline-(status|download)$/.test(data.type)) return;
  event.waitUntil((async function () {
    try {
      if (data.type === 'offline-download') await downloadPack(data.pack, port);
      port.postMessage(await packStatus());
    } catch (e) { port.postMessage({ error: e.message }); }
  })());
});
