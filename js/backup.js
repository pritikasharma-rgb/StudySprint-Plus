/* Local backup snapshots: one safety path for every destructive action. */
(function () {
  'use strict';
  const KEY = 'studysprint.backups.v1', B = window.StudyBackupCore, S = window.StudyStorage;
  const $ = id => document.getElementById(id);
  const esc = v => String(v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const kb = bytes => `${Math.max(1, Math.round(bytes / 1024))} KB`;
  const quota = e => Boolean(e) && (e.name === 'QuotaExceededError' || e.name === 'NS_ERROR_DOM_QUOTA_REACHED' || e.code === 22 || e.code === 1014);
  let api = null, lastError = '', quietUntil = 0;

  const list = () => {
    try { return B.parse(localStorage.getItem(KEY) || '[]'); } catch { return []; }
  };
  // Validated workspaces and defaults share the canonical shape from storage.js.
  const defaults = S.defaults();
  function hasContent(state) {
    return Object.keys(defaults).some(key => {
      const value = state[key];
      if (Array.isArray(defaults[key])) return value.length > 0;
      return JSON.stringify(value) !== JSON.stringify(defaults[key]);
    });
  }
  /* Store the newest snapshots within the count/byte budget; on a quota error drop the oldest and retry. */
  function store(next) {
    let attempt = B.fit(next);
    for (;;) {
      try { localStorage.setItem(KEY, JSON.stringify(attempt)); lastError = ''; return true; }
      catch (e) {
        if (!quota(e)) { lastError = 'Backups could not be saved. Check browser storage permissions.'; return false; }
        if (attempt.length <= 1) { lastError = 'Not enough browser storage for a new backup. Export your workspace instead.'; return false; }
        attempt = attempt.slice(0, -1);
      }
    }
  }
  /* The single forced-snapshot path. Returns {ok} and never throws. */
  function safeguard(state, note = 'Before change') {
    if (!hasContent(state)) return { ok: true, empty: true };
    try {
      const history = list();
      const at = Math.max(Date.now(), (history[0]?.at || 0) + 1);
      const snap = B.snapshot(S.validate(state), { note, at });
      if (!store([snap, ...history])) return { ok: false, reason: lastError };
      quietUntil = Date.now() + B.MIN_GAP_MS;
      return { ok: true };
    } catch (e) {
      lastError = e.message === 'Workspace is too large to snapshot.'
        ? 'The workspace exceeds the snapshot limit. Export JSON for safekeeping. Reduce the workspace size before retrying.'
        : 'A safety backup could not be created.';
      return { ok: false, reason: lastError };
    }
  }
  /* Run a destructive action only after its safety snapshot is safely stored. */
  function protect(state, note, run) {
    const result = safeguard(state, note);
    render(api.getState());
    if (result.ok) return run();
    api.confirm('Safety backup failed', `${result.reason} Nothing has been changed. Export a JSON copy for safekeeping or cancel.`,
      () => { api.exportJson(); api.toast('Export created. The action was not applied.'); }, 'Export JSON', true);
  }
  function capture(state) {
    try {
      if (!hasContent(state) || Date.now() < quietUntil) return false;
      const current = list();
      if (!B.shouldCapture(current, Date.now())) return false;
      return store([B.snapshot(state, { note: 'Automatic' }), ...current]);
    } catch { return false; }
  }
  function captureNow(state) {
    if (!hasContent(state)) return api.toast('The workspace still has its default settings and no records.');
    if (!safeguard(state, 'Manual backup').ok) { render(api.getState()); return api.toast(lastError || 'Could not save backup.'); }
    render(api.getState());
    api.toast('Backup saved.');
  }
  function restore(id) {
    const snap = list().find(x => x.id === id);
    if (!snap) return api.toast('That backup is no longer available.');
    let next;
    try { next = S.validate(snap.data); } catch { return api.toast('That backup could not be restored safely.'); }
    api.confirm('Restore this backup?', `Replace all current records with the snapshot from ${stamp(snap.at)}. A backup of your current data is kept first.`, () => {
      protect(api.getState(), 'Before restore', () => { api.replace(next); api.toast('Backup restored.'); });
    }, 'Restore');
  }
  function remove(id) {
    api.confirm('Delete this backup?', 'This only removes the stored snapshot, not your current workspace.', () => {
      const saved = persistQuiet(list().filter(x => x.id !== id));
      render(api.getState());
      api.toast(saved ? 'Backup deleted.' : lastError);
    }, 'Delete', true);
  }
  function persistQuiet(next) { try { localStorage.setItem(KEY, JSON.stringify(next)); lastError = ''; return true; } catch { lastError = 'Could not delete the backup. Check storage permissions and retry.'; return false; } }
  function download(id) {
    const snap = list().find(x => x.id === id);
    if (!snap) return;
    const blob = new Blob([JSON.stringify({ version: 5, ...snap.data }, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob), a = document.createElement('a');
    a.href = url; a.download = `studysprint-backup-${new Date(snap.at).toISOString().slice(0, 10)}.json`;
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  const stamp = at => new Date(at).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });

  function render(state) {
    if ($('settings').hidden) return;
    const items = list(), usage = JSON.stringify(state).length + items.reduce((n, x) => n + x.bytes, 0);
    $('backup-meta').textContent = items.length
      ? `${items.length} of ${B.RETAIN} snapshots · ${kb(usage)} of ${kb(B.BUDGET)} used. Newest kept first.`
      : 'No snapshots yet. One is taken automatically as you work.';
    $('backup-note').textContent = lastError;
    $('backup-list').innerHTML = items.length
      ? items.map(x => `<div class="setting-row"><div><strong>${esc(stamp(x.at))}</strong><p>${esc(x.note)} · ${kb(x.bytes)}</p></div><div class="small-actions"><button class="btn secondary mini-btn" data-backup-restore="${esc(x.id)}">Restore</button><button class="icon-button mini" data-backup-download="${esc(x.id)}" aria-label="Download backup from ${esc(stamp(x.at))}" title="Download"><i data-icon="download"></i></button><button class="icon-button mini" data-backup-delete="${esc(x.id)}" aria-label="Delete backup from ${esc(stamp(x.at))}" title="Delete"><i data-icon="trash"></i></button></div></div>`).join('')
      : '<div class="empty"><strong>Nothing to restore yet</strong><p>Snapshots appear here automatically, before imports and before restoring.</p></div>';
    if (window.paintIcons) window.paintIcons($('backup-list'));
  }

  function init(bridge) {
    api = bridge;
    document.addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return;
      const d = b.dataset;
      if (d.backupRestore) restore(d.backupRestore);
      else if (d.backupDownload) download(d.backupDownload);
      else if (d.backupDelete) remove(d.backupDelete);
      else if (b.id === 'backup-now') captureNow(api.getState());
    });
  }
  window.StudyBackup = { init, render, capture, protect, safeguard, captureNow, list, hasContent };
})();
