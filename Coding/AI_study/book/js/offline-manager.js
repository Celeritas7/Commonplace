/* offline-manager.js — the Study offline page (book/offline.html). The same flow as Python's
 * lib/offline-manager.js: the state shown is read from the saved files every time, never a remembered flag. */
(function () {
  'use strict';
  var PACKS = ['basic', 'science', 'voice'];
  var NAMES = { basic: 'chapters and notes', science: 'libraries', voice: "Ava's voice" };
  var busy = false;
  var message = document.getElementById('message');
  var root = new URL('../../', document.currentScript.src).href;          /* …/AI_study/ */
  var workerPromise;
  function bounded(promise, ms, text) {
    return new Promise(function (resolve, reject) {
      var timer = setTimeout(function () { reject(new Error(text)); }, ms);
      promise.then(function (v) { clearTimeout(timer); resolve(v); }, function (e) { clearTimeout(timer); reject(e); });
    });
  }
  function worker() {
    if (!workerPromise) {
      /* the same worker and scope that sw-register.js uses for book/ */
      workerPromise = bounded(navigator.serviceWorker.register(root + 'study-sw.js', { scope: root + 'book/' })
        .then(function (reg) { return reg.active ? reg : navigator.serviceWorker.ready; }), 25000,
          'Offline setup could not start. Check your connection, then tap Retry setup.')
        .then(function (reg) { return reg.active; })
        .catch(function (error) { workerPromise = null; throw error; });
    }
    return workerPromise;
  }
  async function rpc(type, pack, progress) {
    var active = await worker();
    return new Promise(function (resolve, reject) {
      var channel = new MessageChannel(), timer;
      function fail(error) { clearTimeout(timer); channel.port1.close(); workerPromise = null; reject(error); }
      function timeout() {
        clearTimeout(timer);
        timer = setTimeout(function () {
          fail(new Error(type === 'offline-status' ? 'Offline storage did not respond. Tap Retry setup.' : 'Download paused. Keep this screen open and tap download to resume.'));
        }, type === 'offline-status' ? 15000 : 90000);
      }
      timeout();
      channel.port1.onmessage = function (e) {
        timeout();
        if (e.data.progress) { if (progress) progress(e.data); return; }
        clearTimeout(timer); channel.port1.close();
        if (e.data.error) reject(new Error(e.data.error)); else resolve(e.data);
      };
      try { active.postMessage({ type: type, pack: pack }, [channel.port2]); }
      catch (error) { fail(error); }
    });
  }
  function mb(n) { return (n / 1e6).toFixed(n < 1e7 ? 1 : 0) + ' MB'; }
  function setupError(error) {
    message.textContent = error.message;
    PACKS.forEach(function (pack) {
      document.getElementById(pack + '-status').textContent = 'Setup needs attention';
      document.getElementById(pack + '-error').textContent = error.message;
    });
    var retry = document.getElementById('check');
    retry.textContent = 'Retry setup'; retry.disabled = false;
  }
  function render(state) {
    PACKS.forEach(function (pack) {
      var s = state[pack], about = s.estimate ? 'About ' : '';
      document.getElementById(pack + '-status').textContent = s.ready
        ? (pack === 'science' && !state.basic.ready ? 'Libraries saved · chapters and notes needed' : 'Ready offline')
        : s.done ? 'Download incomplete · ' + s.done + ' / ' + s.total + ' files' : 'Not downloaded';
      document.getElementById(pack + '-progress').value = s.total ? s.done / s.total : 0;
      document.getElementById(pack + '-size').textContent = about + mb(s.bytes) + ' in all · ' + (s.ready ? 'nothing' : about.toLowerCase() + mb(s.remainingBytes)) + ' left' +
        (pack === 'voice' ? ' · ' + s.total + ' clips for ' + s.pages + ' pages' : '');
      var button = document.getElementById(pack + '-download');
      button.textContent = s.ready ? 'Check for new files' : s.done ? 'Resume download' : 'Download ' + NAMES[pack];
      button.disabled = busy;
    });
  }
  async function check() {
    var state = await rpc('offline-status'); render(state);
    document.getElementById('check').textContent = 'Check downloads again';
    return state;
  }
  async function download(pack) {
    busy = true;
    var note = document.getElementById(pack + '-error');
    note.textContent = '';
    document.querySelectorAll('button').forEach(function (b) { b.disabled = true; });
    message.textContent = 'Keep this screen open while downloading. A download that stops can be resumed.';
    try {
      if (navigator.storage && navigator.storage.persist) await navigator.storage.persist().catch(function () {});
      await rpc('offline-download', pack, function (p) {
        document.getElementById(pack + '-status').textContent = 'Saving ' + p.done + ' / ' + p.total + ' files…';
        document.getElementById(pack + '-progress').value = p.total ? p.done / p.total : 0;
      });
      message.textContent = 'Download saved. Turn Wi-Fi and mobile data off, then open a chapter to check this device.';
    } catch (e) {
      message.textContent = e.message;
      note.textContent = e.message;
    } finally {
      busy = false; document.getElementById('check').disabled = false;
      try { await check(); } catch (e) { setupError(e); }
    }
  }
  PACKS.forEach(function (p) { document.getElementById(p + '-download').onclick = function () { download(p); }; });
  document.getElementById('check').onclick = function () { check().catch(setupError); };
  if (!('serviceWorker' in navigator) || !window.isSecureContext) {
    setupError(new Error('Open the hosted Machine Learning pages over HTTPS to download for offline use.'));
    return;
  }
  check().catch(setupError);
  navigator.serviceWorker.addEventListener('controllerchange', function () { workerPromise = null; if (!busy) check().catch(setupError); });
})();
