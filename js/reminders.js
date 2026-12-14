/* Local reminder engine and notification centre. No backend, no timed guarantees while closed. */
(function () {
  'use strict';
  const C = window.StudyCore;
  const RC = window.StudyReminderCore;
  const $ = id => document.getElementById(id);
  const KEY = 'studysprint.reminders.v1';
  let api = null;
  let state = { delivered: {}, snoozed: {}, dismissed: {}, lastSummaryDate: '', lastSeenDay: '' };
  let timer = null;
  let lastTick = 0;

  function load() {
    try {
      const raw = JSON.parse(localStorage.getItem(KEY) || '{}');
      if (raw && typeof raw === 'object') {
        state = {
          delivered: raw.delivered && typeof raw.delivered === 'object' ? raw.delivered : {},
          snoozed: raw.snoozed && typeof raw.snoozed === 'object' ? raw.snoozed : {},
          dismissed: raw.dismissed && typeof raw.dismissed === 'object' ? raw.dismissed : {},
          lastSummaryDate: typeof raw.lastSummaryDate === 'string' ? raw.lastSummaryDate : '',
          lastSeenDay: typeof raw.lastSeenDay === 'string' ? raw.lastSeenDay : ''
        };
      }
    } catch { /* ignore damaged runtime state */ }
    prune();
  }
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { throw Error('Could not save reminder state. Check storage permissions and retry.'); }
  }
  function prune() {
    const cutoff = Date.now() - 14 * 24 * 60 * 60 * 1000;
    for (const mapName of ['delivered', 'snoozed', 'dismissed']) {
      const map = state[mapName] || {};
      for (const [id, value] of Object.entries(map)) {
        const n = Number(value);
        if (!Number.isFinite(n) || n < cutoff) delete map[id];
      }
    }
  }
  function settings() { return (api.getState().reminderSettings) || { enabled: false }; }
  function tasks() { return api.getState().tasks || []; }

  function escapeHtml(v) { return String(v).replace(/[&<>"']/g, c => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[c])); }
  function fmtTime(time) {
    const t = RC.parseTime(time);
    if (!t) return '';
    const d = new Date(2000, 0, 1, t.hour, t.minute);
    return d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  }

  function beep() {
    if (!settings().sound) return;
    try {
      const ctx = new (window.AudioContext || window.webkitAudioContext)();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine'; osc.frequency.value = 880;
      gain.gain.value = 0.04;
      osc.connect(gain); gain.connect(ctx.destination);
      osc.start();
      setTimeout(() => { try { osc.stop(); ctx.close(); } catch {} }, 180);
    } catch { /* no audio available */ }
  }

  function browserPermission() {
    if (!('Notification' in window)) return 'unsupported';
    return Notification.permission;
  }
  function updatePermissionNote() {
    const el = $('reminder-permission');
    if (!el) return;
    const p = browserPermission();
    if (p === 'unsupported') el.textContent = 'Browser notifications are not available in this browser.';
    else if (p === 'granted') el.textContent = 'Browser notification permission: granted.';
    else if (p === 'denied') el.textContent = 'Browser notification permission: blocked in browser settings.';
    else el.textContent = 'Browser notification permission: not requested yet.';
  }

  async function requestBrowserPermissionIfNeeded() {
    if (!('Notification' in window)) { api.toast('Browser notifications are not available here.'); return; }
    if (Notification.permission === 'default') {
      try { await Notification.requestPermission(); } catch { /* ignore */ }
    }
    updatePermissionNote();
    if (Notification.permission === 'denied') api.toast('Browser notifications are blocked by the browser.');
    else if (Notification.permission === 'granted') api.toast('Browser notifications enabled.');
  }

  function showBrowserNotification(item) {
    if (!settings().browser || settings().browser !== 'on') return;
    if (!('Notification' in window) || Notification.permission !== 'granted') return;
    try {
      const n = new Notification('StudySprint+ reminder', {
        body: `${item.title}${item.subject ? ' · ' + item.subject : ''} (${fmtTime(item.startTime)})`,
        tag: item.id
      });
      setTimeout(() => n.close(), 8000);
    } catch { /* ignore */ }
  }

  function popup(item) {
    const host = $('reminder-popups');
    if (!host) return;
    const el = document.createElement('div');
    el.className = 'reminder-popup panel';
    el.dataset.reminderId = item.id;
    el.innerHTML = `<div class="reminder-popup-copy"><strong>${escapeHtml(item.title)}</strong><p>${escapeHtml(item.subject || 'Task')} · ${escapeHtml(fmtTime(item.startTime))}${item.missed ? ' · missed while closed' : ''}</p></div><div class="small-actions"><button type="button" class="btn secondary" data-reminder-snooze="${escapeHtml(item.id)}">Snooze</button><button type="button" class="btn secondary" data-reminder-dismiss="${escapeHtml(item.id)}">Dismiss</button></div>`;
    host.append(el);
  }

  function markDelivered(item) {
    state.delivered[item.id] = Date.now();
    delete state.snoozed[item.id];
    save();
  }
  function dismiss(id) {
    state.dismissed[id] = Date.now();
    delete state.snoozed[id];
    save();
    document.querySelectorAll(`[data-reminder-id="${CSS.escape(id)}"]`).forEach(n => n.remove());
    renderCentre();
    updateBadge();
  }
  function snooze(id) {
    const mins = Number(settings().snoozeMinutes || 10);
    state.snoozed[id] = Date.now() + mins * 60000;
    delete state.delivered[id];
    save();
    document.querySelectorAll(`[data-reminder-id="${CSS.escape(id)}"]`).forEach(n => n.remove());
    renderCentre();
    updateBadge();
    api.toast(`Snoozed for ${mins} minutes.`);
  }

  function dueItems(nowMs) {
    const s = api.getState();
    return RC.due(tasks(), settings(), state, nowMs, { plan: s.dailyPlan || null });
  }

  function updateBadge() {
    const badge = $('reminder-badge');
    if (!badge) return;
    const count = dueItems(Date.now()).length;
    badge.hidden = count === 0;
    badge.textContent = String(count);
    const bell = $('reminder-bell');
    if (bell) bell.setAttribute('aria-label', count ? `Open notifications (${count} due)` : 'Open notifications');
  }

  function renderSummary() {
    const box = $('reminder-summary');
    if (!box) return;
    const s = RC.summary(tasks(), new Date());
    const items = [...s.timed, ...s.untimed].slice(0, 6);
    box.innerHTML = `<div class="section-heading"><h3>Today</h3><span class="small-tag">${s.total} due</span></div>` + (items.length ? `<ul class="reminder-today">${items.map(t => `<li><strong>${escapeHtml(t.title)}</strong><span>${escapeHtml(t.subject || 'Task')}${t.startTime ? ' · ' + escapeHtml(fmtTime(t.startTime)) : ''}</span></li>`).join('')}</ul>` : `<p class="small-note">No tasks due today.</p>`);
  }

  function renderCentre() {
    renderSummary();
    const list = $('reminder-list');
    if (!list) return;
    const nowMs = Date.now();
    const due = dueItems(nowMs);

    // Show due + next upcoming (simple)
    const rows = due.slice(0, 8);
    if (!rows.length) {
      list.innerHTML = `<p class="small-note">No due reminders. When a timed task reminder is due, it appears here while the app is open.</p>`;
    } else {
      list.innerHTML = rows.map(item => `<div class="record-row"><div class="record-copy"><strong>${escapeHtml(item.title)}</strong><p>${escapeHtml(item.subject || 'Task')} · ${escapeHtml(fmtTime(item.startTime))}${item.missed ? ' · missed' : ''}${item.snoozed ? ' · snoozed' : ''}</p></div><div class="small-actions"><button type="button" class="btn secondary" data-reminder-snooze="${escapeHtml(item.id)}">Snooze</button><button type="button" class="btn secondary" data-reminder-dismiss="${escapeHtml(item.id)}">Dismiss</button></div></div>`).join('');
    }
    updatePermissionNote();
    syncSettingsUi();
  }

  function syncSettingsUi() {
    const s = settings();
    const set = (id, prop, value) => { const el = $(id); if (el && el[prop] !== value) el[prop] = value; };
    set('reminders-enabled', 'checked', !!s.enabled);
    set('reminders-sound', 'checked', !!s.sound);
    set('reminders-daily', 'checked', !!s.dailySummary);
    set('reminders-browser', 'value', s.browser || 'off');
    set('reminders-snooze', 'value', String(s.snoozeMinutes || 10));
    set('reminders-quiet', 'checked', !!s.quietEnabled);
    set('reminders-quiet-start', 'value', s.quietStart || '22:00');
    set('reminders-quiet-end', 'value', s.quietEnd || '07:00');
  }

  function saveSettings(patch) {
    const s = { ...settings(), ...patch };
    try { api.commit({ ...api.getState(), reminderSettings: s }); return true; }
    catch (err) { syncSettingsUi(); api.toast(err.message); return false; }
  }

  function showDailySummary() {
    const s = settings();
    if (!s.dailySummary) return;
    const today = C.today();
    if (state.lastSummaryDate === today) return;
    const sum = RC.summary(tasks(), new Date());
    state.lastSummaryDate = today;
    save();
    if (!sum.total) return;
    const host = $('reminder-popups');
    if (!host) return;
    const el = document.createElement('div');
    el.className = 'reminder-popup panel';
    const names = [...sum.timed, ...sum.untimed].slice(0, 3).map(t => escapeHtml(t.title)).join(', ');
    el.innerHTML = `<div class="reminder-popup-copy"><strong>Today: ${sum.total} task${sum.total===1?'':'s'} due</strong><p>${names}${sum.total > 3 ? '…' : ''}. Open the bell for details.</p></div><div class="small-actions"><button type="button" class="btn secondary" data-reminder-summary-dismiss>OK</button></div>`;
    host.append(el);
  }

    function check() {
    const run = () => {
      const nowMs = Date.now();
      if (Math.abs(nowMs - lastTick) < 1000) return;
      lastTick = nowMs;
      prune();
      const today = C.today();
      if (state.lastSeenDay && state.lastSeenDay !== today) {
        // Day rolled over; keep delivered IDs (date-scoped) and allow new daily summary.
      }
      state.lastSeenDay = today;
      // Another tab may have cancelled a task before its storage event reaches us.
      const latest = window.StudyStorage.read();
      if (latest.warning) return;
      const workspace = latest.data;
      const s = workspace.reminderSettings;
      if (!s.enabled) { updateBadge(); renderCentre(); return; }
      showDailySummary();
      const items = RC.due(workspace.tasks, s, state, nowMs, {plan:workspace.dailyPlan});
      let fired = 0;
      for (const item of items) {
        if (RC.inQuietHours(s, new Date())) break;
        if (document.querySelector(`[data-reminder-id="${CSS.escape(item.id)}"]`)) continue;
        markDelivered(item);
        popup(item);
        showBrowserNotification(item);
        fired++;
        if (fired === 1) beep();
        if (fired >= 3) break; // avoid flooding
      }
      updateBadge();
      if ($('reminder-dialog') && $('reminder-dialog').open) renderCentre();
    };
    withRuntime(run, true);
  }

  function withRuntime(action, opportunistic=false) {
    const perform = () => {
      load();
      try { action(); } catch (err) { load(); api.toast(err.message); }
    };
    if (navigator.locks?.request) {
      return navigator.locks.request('studysprint-reminders', {ifAvailable:opportunistic}, lock => {
        if (lock) perform();
      }).catch(err=>api.toast('Reminder lock unavailable: '+err.message));
    }
    perform();
  }

  function exportIcs() {
    const text = RC.toIcs(tasks(), { now: new Date(), plan:api.getState().dailyPlan });
    const blob = new Blob([text], { type: 'text/calendar;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = `studysprint-reminders-${C.today()}.ics`;
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    api.toast('Calendar export created (.ics).');
  }

  function clearDelivered() {
    state.delivered = {}; state.snoozed = {}; state.dismissed = {};
    save();
    $('reminder-popups').innerHTML = '';
    renderCentre();
    updateBadge();
    api.toast('Reminder delivery history cleared.');
  }

  function init(bridge) {
    api = bridge;
    load();
    $('reminder-bell').addEventListener('click', () => { renderCentre(); $('reminder-dialog').showModal(); });
    $('reminders-export-ics').addEventListener('click', exportIcs);
    $('reminders-clear').addEventListener('click', () => withRuntime(clearDelivered));
    $('reminders-enabled').addEventListener('change', e => saveSettings({ enabled: e.target.checked }));
    $('reminders-sound').addEventListener('change', e => saveSettings({ sound: e.target.checked }));
    $('reminders-daily').addEventListener('change', e => saveSettings({ dailySummary: e.target.checked }));
    $('reminders-quiet').addEventListener('change', e => saveSettings({ quietEnabled: e.target.checked }));
    $('reminders-quiet-start').addEventListener('change', e => saveSettings({ quietStart: e.target.value || '22:00' }));
    $('reminders-quiet-end').addEventListener('change', e => saveSettings({ quietEnd: e.target.value || '07:00' }));
    $('reminders-snooze').addEventListener('change', e => saveSettings({ snoozeMinutes: Number(e.target.value || 10) }));
    $('reminders-browser').addEventListener('change', async e => {
      const value = e.target.value === 'on' ? 'on' : 'off';
      if (!saveSettings({ browser: value })) return;
      if (value === 'on') await requestBrowserPermissionIfNeeded();
    });

    document.addEventListener('click', e => {
      const btn = e.target.closest('button');
      if (!btn) return;
      if (btn.dataset.reminderDismiss) withRuntime(()=>dismiss(btn.dataset.reminderDismiss));
      else if (btn.dataset.reminderSnooze) withRuntime(()=>snooze(btn.dataset.reminderSnooze));
      else if (btn.hasAttribute('data-reminder-summary-dismiss')) btn.closest('.reminder-popup')?.remove();
    });

    window.addEventListener('focus', check);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) check(); });
    window.addEventListener('storage', e => { if (e.key === KEY || e.key === null) { load(); renderCentre(); updateBadge(); check(); } });
    timer = setInterval(check, 30000);

    renderCentre();
    check();
  }

  function sync() {
    if (!api) return;
    // Remove stale on-screen actions when a task or block was cancelled or moved.
    const popups = [...document.querySelectorAll('[data-reminder-id]')];
    if (popups.length) {
      const now=Date.now(), from=now-15*86400000, to=now+30000;
      const live=new Set([...tasks().filter(t=>!t.done).flatMap(t=>RC.expand(t,from,to)), ...RC.expandPlan(api.getState().dailyPlan,from,to)].map(x=>x.id));
      for (const popup of popups) if (!settings().enabled || !live.has(popup.dataset.reminderId)) popup.remove();
    }
    renderCentre();
    updateBadge();
    check();
  }

  window.StudyReminders = { init, sync };
})();
