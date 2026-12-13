/* Standalone Excel offline RPC foundation. excel-offline.js supplies controls.
 * No automatic download; no changes to login or study records. */
(() => {
  'use strict';
  const root = new URL('./', document.currentScript.src).href;
  const script = root + 'sw.js';
  let pending, observed, checkingUpdate;
  function bounded(promise, ms, message) {
    let timer;
    return Promise.race([promise, new Promise((_, reject) => {
      timer = setTimeout(() => reject(new Error(message)), ms);
    })]).finally(() => clearTimeout(timer));
  }
  function isExact(reg) {
    return reg && reg.scope === root && reg.active?.state === 'activated' &&
      reg.active.scriptURL === script;
  }
  function announceUpdate(reg) {
    window.dispatchEvent(new CustomEvent('excel-offline-worker-update', {
      detail: {waiting: !!reg.waiting && reg.waiting.state === 'installed'}
    }));
  }
  function observe(reg) {
    if (observed !== reg) {
      observed = reg;
      const watch = () => {
        const installing = reg.installing;
        if (installing) installing.addEventListener('statechange', () => announceUpdate(reg));
        announceUpdate(reg);
      };
      reg.addEventListener('updatefound', watch);
      watch();
    }
    announceUpdate(reg);
    return reg;
  }
  function checkWorkerUpdate(reg) {
    if (navigator.onLine === false || checkingUpdate || reg.installing || reg.waiting) return;
    // Discovery must not delay checking a saved pack when Wi-Fi has no internet.
    // A replacement worker waits for existing Excel windows to close; neither
    // this call nor the waiting-worker notice activates it or reloads a page.
    checkingUpdate = Promise.resolve().then(() => reg.update()).catch(() => {}).finally(() => {
      checkingUpdate = null;
      announceUpdate(reg);
    });
  }
  async function prepare() {
    if (!window.isSecureContext || !navigator.serviceWorker)
      throw new Error('Open the hosted Excel Study app over HTTPS to prepare offline study.');
    const existing = await bounded(navigator.serviceWorker.getRegistration(root), 4000, 'Offline worker lookup timed out.');
    if (isExact(existing)) return observe(existing);
    const reg = await bounded(navigator.serviceWorker.register(script, {scope: root, updateViaCache:'none'}), 20000, 'Excel offline setup timed out.');
    const deadline = Date.now() + 20000;
    while (Date.now() < deadline) {
      if (isExact(reg)) return observe(reg);
      await new Promise(resolve => setTimeout(resolve, 100));
    }
    throw new Error('Excel offline worker did not activate. Retry while connected.');
  }
  function worker() {
    if (!pending) pending = prepare().finally(() => { pending = null; });
    return pending;
  }
  navigator.serviceWorker?.addEventListener('controllerchange', () => {
    if (observed) announceUpdate(observed);
  });
  async function rpc(action, onProgress) {
    const registration = await worker();
    if (action === 'status') checkWorkerUpdate(registration);
    const active = registration.active;
    return new Promise((resolve, reject) => {
      const channel = new MessageChannel();
      let idle, total, finished = false;
      function finish(error, data) {
        if (finished) return;
        finished = true; clearTimeout(idle); clearTimeout(total); channel.port1.close();
        error ? reject(error) : resolve(data);
      }
      function heartbeat() {
        clearTimeout(idle);
        idle = setTimeout(() => finish(new Error('Offline storage stopped responding. Completed files are kept. Retry.')), 40000);
      }
      heartbeat();
      total = setTimeout(() => finish(new Error('Offline operation timed out. Completed files are kept. Retry.')), action === 'download' ? 300000 : 60000);
      channel.port1.onmessage = event => {
        const data = event.data || {}; heartbeat();
        if (data.progress) { try { onProgress?.(data); } catch (_) {} return; }
        if (data.error) {
          const error = new Error(data.error); error.status = data; finish(error);
        } else finish(null, data);
      };
      channel.port1.onmessageerror = () => finish(new Error('Unreadable offline worker response.'));
      try { active.postMessage({type:'excel-offline-' + action}, [channel.port2]); }
      catch (error) { finish(error); }
    });
  }
  window.ExcelOffline = Object.freeze({
    status: progress => rpc('status', progress),
    download: progress => rpc('download', progress),
    pause: () => rpc('pause')
  });
})();
