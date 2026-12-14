/* Pure snapshot rules for local backups. Shared with Node tests. */
(function (root) {
  'use strict';
  const RETAIN = 5;
  const MAX_BYTES = 256 * 1024;
  const BUDGET = 1200 * 1024;
  const MIN_GAP_MS = 5 * 60 * 1000;

  const stamp = () => `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

  function snapshot(state, { note = 'Automatic', at = Date.now() } = {}) {
    if (!state || typeof state !== 'object' || Array.isArray(state)) throw Error('Backup needs a workspace object.');
    const bytes = JSON.stringify(state).length;
    if (bytes > MAX_BYTES) throw Error('Workspace is too large to snapshot.');
    return { id: stamp(), at, note: String(note).slice(0, 60), bytes, data: state };
  }

  function prune(list, max = RETAIN) {
    if (!Array.isArray(list)) return [];
    const valid = list.filter(x => x && typeof x === 'object' && x.data && typeof x.data === 'object');
    return [...valid].sort((a, b) => b.at - a.at).slice(0, max);
  }

  /* Newest first, dropped when the count or the byte budget is exceeded. */
  function fit(list, { max = RETAIN, budget = BUDGET } = {}) {
    const kept = [];
    let used = 0;
    for (const item of prune(list, max)) {
      const size = Number(item.bytes) || 0;
      if (kept.length && used + size > budget) break;
      kept.push(item);
      used += size;
    }
    return kept;
  }

  function shouldCapture(list, now = Date.now(), gap = MIN_GAP_MS) {
    const latest = prune(list)[0];
    return !latest || now - latest.at >= gap;
  }

  function parse(raw) {
    if (typeof raw === 'string') {
      try { raw = JSON.parse(raw); } catch { return []; }
    }
    if (!Array.isArray(raw)) return [];
    return prune(raw.filter(x => Number.isFinite(x?.at) && typeof x.id === 'string' && x.id.length <= 120 && x.bytes <= MAX_BYTES));
  }

  const api = { RETAIN, MAX_BYTES, BUDGET, MIN_GAP_MS, snapshot, prune, fit, shouldCapture, parse };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.StudyBackupCore = api;
})(globalThis);
