/* O2 learner controls. Only the worker can verify that a pack is ready.
 * No automatic download, saved-success flag, record write or cache reset. */
(() => {
  'use strict';
  const panel = document.getElementById('excel-offline');
  if (!panel) return;
  const byId = suffix => document.getElementById('excel-offline-' + suffix);
  const status = byId('status'), message = byId('message'), metrics = byId('metrics');
  const progress = byId('progress'), download = byId('download'), pause = byId('pause');
  const check = byId('check'), reload = byId('reload'), connection = byId('connection');
  const workerUpdate = byId('worker-update');
  const api = window.ExcelOffline;
  let active = null, known = null, lastResult = null;

  function text(node, value) {
    if (node.textContent !== value) node.textContent = value;
  }
  function bytes(value) {
    if (value >= 1000000) return (value / 1000000).toFixed(2) + ' MB';
    if (value >= 1000) return (value / 1000).toFixed(1) + ' KB';
    return value + ' B';
  }
  function inventory(value) {
    if (!value || !Number.isSafeInteger(value.bytes) || value.bytes <= 0 ||
        !Number.isSafeInteger(value.remainingBytes) || value.remainingBytes < 0 || value.remainingBytes > value.bytes ||
        !Number.isSafeInteger(value.total) || value.total <= 0 ||
        !Number.isSafeInteger(value.done) || value.done < 0 || value.done > value.total) return null;
    return {bytes:value.bytes, remainingBytes:value.remainingBytes, total:value.total,
      done:value.done, revision:value.revision};
  }
  function showMetrics(value, verifying = false) {
    const info = inventory(value);
    if (info) known = info;
    progress.hidden = !known;
    if (!known) {
      text(metrics, active ? 'Checking download size and saved files…' : 'Download size unavailable. Connect and check saved files to retry.');
      return;
    }
    const saved = known.bytes - known.remainingBytes;
    progress.value = Math.min(100, Math.max(0, saved / known.bytes * 100));
    text(metrics, verifying
      ? `${known.done} of ${known.total} files verified · ${bytes(saved)} of ${bytes(known.bytes)} checked`
      : `${bytes(saved)} of ${bytes(known.bytes)} saved · ${bytes(known.remainingBytes)} remaining · ${known.done}/${known.total} files`);
  }
  function heading(state, label, detail) {
    panel.dataset.state = state;
    text(status, label);
    text(message, detail);
  }
  function connectivity() { connection.hidden = navigator.onLine !== false; }
  function actions({busy = false, downloading = false, ready = false, canReload = false} = {}) {
    download.hidden = downloading || ready;
    download.disabled = busy || !known;
    pause.hidden = !downloading;
    // A disabled native button loses keyboard focus. Keep the pending action
    // focusable, expose its unavailable state, and guard duplicate calls below.
    pause.disabled = !downloading;
    pause.setAttribute('aria-disabled', String(!!active?.pauseRequested));
    check.setAttribute('aria-disabled', String(busy));
    reload.hidden = !canReload || busy;
  }
  function renderBusy(operation, value) {
    // Verification re-reads the entire pack. Keep the completed transfer visible
    // during its final recheck instead of suggesting the download started over.
    const info = inventory(value);
    if (value?.checking && operation.transferred?.remainingBytes === 0 &&
        operation.transferred.revision === value.revision) operation.finalVerification = true;
    // Heartbeats do not include `checking` and may carry a partial recheck count.
    // Once final verification starts, they cannot rewind the saved-byte count.
    if (info && !value.checking && !operation.finalVerification) operation.transferred = info;
    const finalCheck = operation.finalVerification === true;
    showMetrics(finalCheck ? operation.transferred : value, !!value?.checking && !finalCheck);
    actions({busy:true, downloading:operation.action === 'download'});
    if (operation.pauseRequested) {
      heading('pausing', 'Pausing…', 'Waiting for the current check or file to stop. Completed files will be kept.');
    } else if (operation.action === 'status') {
      heading('checking', 'Checking saved files…', 'Checking this device before reporting whether the lessons are ready offline.');
    } else if (value?.checking || finalCheck) {
      heading('downloading', 'Verifying saved files…', finalCheck
        ? 'All files have been saved. Checking them once more before marking the download ready.'
        : 'Checking saved files so the download can continue from the files already on this device.');
    } else {
      heading('downloading', 'Downloading…', 'Keep this page open. You can pause and resume without starting again.');
    }
    if (operation.pauseError) text(message, 'The pause request did not finish. The download may still be running; try Pause download again.');
    text(pause, operation.pauseRequested ? 'Pausing…' : 'Pause download');
  }
  function primaryLabel(result) {
    if (result?.previousReady && result.completeReady) return known?.done > 0 ? 'Resume update' : 'Download update';
    if (result?.completeRevision) return 'Repair download';
    return known?.done > 0 || result?.paused ? 'Resume download' : 'Download for offline';
  }
  function renderResult(result) {
    lastResult = result;
    showMetrics(result);
    const ready = result?.ready === true && result.completeReady === true && !result.paused;
    const previous = result?.previousReady === true && result.completeReady === true;
    const canReload = (ready || previous) && result.reloadRecommended === true;
    actions({ready, canReload});
    text(download, primaryLabel(result));
    text(reload, !result?.pageRevision ? 'Reload saved lessons' : ready ? 'Reload to use update' : 'Reload saved version');
    if (ready) {
      heading('ready', 'Ready offline', canReload
        ? result.pageRevision
          ? 'The updated lessons are saved and verified. Reload when you are ready to use the update.'
          : 'Your lessons are saved and verified. Reload when you are ready to open this page from the saved pack.'
        : 'All 6 sections are saved and verified on this device. You can reopen Excel Study without a connection.');
    } else if (result?.paused) {
      heading('paused', 'Download paused', previous
        ? 'The update is paused. Your saved version is ready offline; resume the update when connected.'
        : 'Completed files are kept. Resume when you are ready to finish saving the lessons.');
    } else if (previous) {
      heading('update', 'Update available', 'Your saved version is ready offline. Download the update when connected.');
    } else if (known?.done > 0 || result?.completeRevision) {
      heading('incomplete', 'Download incomplete', 'Some files are missing or could not be verified. Resume or repair the download before relying on offline study.');
    } else {
      heading('available', 'Not downloaded', 'Save all 6 sections, practice tools and workbook generators on this device.');
    }
  }
  function errorMessage(error) {
    const reason = String(error?.message || '');
    if (/already running/i.test(reason)) return 'A download is already running in another Excel Study page. Return to that page to finish or pause it, then check again here.';
    if (/quota|not enough.*storage/i.test(reason)) return 'There is not enough device storage. Free some space outside Excel Study, then resume. Saved study data has not been removed.';
    if (/storage|could not be read|could not be verified/i.test(reason)) return 'Offline storage could not be checked or saved. Retry the check or resume the download. Existing study data has not been removed.';
    if (/invalid|integrity|incomplete|updating|unexpected content/i.test(reason)) return 'The latest download could not be verified. Reconnect and check again, then resume. Completed files are kept.';
    return 'The offline operation could not finish. Reconnect and check again, or resume the download. Completed files are kept.';
  }
  function renderError(error) {
    const result = error?.status || {};
    lastResult = result;
    showMetrics(result);
    actions();
    text(download, primaryLabel(result));
    const previous = result.previousReady === true && result.completeReady === true;
    heading('error', 'Offline check needed', errorMessage(error) + (previous ? ' Your previous saved version is verified and ready offline.' : ''));
  }
  async function run(action) {
    if (active) return;
    const operation = {action, pauseRequested:false, transferred:null};
    active = operation;
    const moveFocus = action === 'download' && document.activeElement === download;
    renderBusy(operation);
    if (moveFocus) pause.focus({preventScroll:true});
    try {
      const result = await api[action](value => {
        if (active === operation) renderBusy(operation, value);
      });
      const recoverFocus = document.activeElement === pause;
      active = null;
      renderResult(result);
      if (recoverFocus) (reload.hidden ? (download.hidden ? check : download) : reload).focus({preventScroll:true});
    } catch (error) {
      const recoverFocus = document.activeElement === pause;
      active = null;
      renderError(error);
      if (recoverFocus) (download.disabled ? check : download).focus({preventScroll:true});
    }
  }
  async function requestPause() {
    const operation = active;
    if (!operation || operation.action !== 'download' || operation.pauseRequested) return;
    operation.pauseRequested = true;
    operation.pauseError = false;
    renderBusy(operation);
    try {
      await api.pause();
      // This is only an acknowledgment. The download promise owns the terminal
      // transition, including a download that finishes just before Pause.
    } catch (_) {
      if (active !== operation) return;
      operation.pauseRequested = false;
      operation.pauseError = true;
      renderBusy(operation);
    }
  }

  byId('controls').hidden = false;
  connectivity();
  if (!window.isSecureContext || !navigator.serviceWorker || !api ||
      !['status','download','pause'].every(name => typeof api[name] === 'function')) {
    heading('unsupported', 'Offline setup unavailable', 'Open the hosted Excel Study app over HTTPS in a browser that supports offline storage. The lessons remain available online.');
    text(metrics, 'Offline download controls are unavailable in this browser.');
    download.disabled = true;
    check.disabled = true;
    return;
  }
  download.addEventListener('click', () => run('download'));
  check.addEventListener('click', () => run('status'));
  pause.addEventListener('click', requestPause);
  reload.addEventListener('click', () => {
    if (!active && lastResult?.completeReady === true && lastResult.reloadRecommended === true) location.reload();
  });
  window.addEventListener('online', connectivity);
  window.addEventListener('offline', connectivity);
  window.addEventListener('excel-offline-worker-update', event => {
    if (workerUpdate) workerUpdate.hidden = event.detail?.waiting !== true;
  });
  window.addEventListener('pageshow', event => { if (event.persisted && !active) run('status'); });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && !active) run('status');
  });
  run('status');
})();
