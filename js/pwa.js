/* Install prompt, connection status and safe update flow. */
(function () {
  'use strict';
  const $ = id => document.getElementById(id);
  let api = null, deferred = null, requestedWorker = null;

  const standalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;

  function setNet() {
    const offline = navigator.onLine === false;
    const pill = $('net-status');
    if (pill) { pill.hidden = !offline; pill.title = offline ? 'Offline — saved records still work' : ''; }
    const button = $('install-button');
    if (button && offline) button.disabled = true, button.setAttribute('aria-disabled', 'true');
    else if (button) button.disabled = false, button.removeAttribute('aria-disabled');
  }

  function showUpdate(reg) {
    const banner = $('update-banner');
    if (!banner) return;
    banner.hidden = false;
    $('update-dismiss').onclick = () => { banner.hidden = true; };
    $('update-reload').onclick = () => {
      const worker = reg.waiting;
      if (!worker || worker === requestedWorker) return;
      requestedWorker = worker;
      worker.postMessage({ type: 'SKIP_WAITING' });
    };
  }

  function updateReady(reg) {
    if (reg.waiting && navigator.serviceWorker.controller) showUpdate(reg);
    if (reg.installing) {
      reg.installing.addEventListener('statechange', e => {
        if (e.target.state === 'installed' && navigator.serviceWorker.controller) showUpdate(reg);
      });
    }
  }

  async function register() {
    if (!('serviceWorker' in navigator)) return;
    if (location.protocol !== 'https:' && !['localhost', '127.0.0.1'].includes(location.hostname)) return;
    try {
      const reg = await navigator.serviceWorker.register('./sw.js');
      updateReady(reg);
      reg.addEventListener('updatefound', () => updateReady(reg));
      navigator.serviceWorker.addEventListener('controllerchange', () => {
        const banner = $('update-banner');
        if (banner) banner.hidden = true;
        if (requestedWorker && navigator.serviceWorker.controller === requestedWorker) {
          requestedWorker = null;
          location.reload();
        }
      });
      setInterval(() => reg.update().catch(() => { }), 60 * 60 * 1000);
    } catch (e) {
      console.warn('Offline cache unavailable:', e.message);
    }
  }

  function initInstall() {
    const button = $('install-button');
    if (!button) return;
    if (standalone()) button.hidden = true;
    window.addEventListener('beforeinstallprompt', e => {
      e.preventDefault();
      deferred = e;
      button.hidden = false;
    });
    window.addEventListener('appinstalled', () => {
      deferred = null;
      button.hidden = true;
      if (api) api.toast('StudySprint+ installed.');
    });
    button.addEventListener('click', async () => {
      if (!deferred) return;
      deferred.prompt();
      const choice = await deferred.userChoice.catch(() => ({ outcome: 'dismissed' }));
      if (choice.outcome === 'accepted') button.hidden = true;
      deferred = null;
    });
  }

  function init(bridge) {
    api = bridge;
    initInstall();
    setNet();
    window.addEventListener('online', () => { setNet(); if (api) api.toast('Back online. Changes save locally.'); });
    window.addEventListener('offline', () => { setNet(); if (api) api.toast('You are offline. StudySprint+ still works from this device.'); });
    register();
  }

  window.StudyPWA = { init, setNet };
})();
