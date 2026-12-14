/* One-off UI smoke test against a running static server. Not part of `npm test`.
   Usage: python -m http.server 8123  then  node tests/ui-smoke.js [url]  (requires jsdom) */
let JSDOM;
try { ({ JSDOM } = require('jsdom')); } catch {
  console.log('skip: jsdom is not installed. Run `npm i --no-save jsdom` to enable this check.');
  process.exit(0);
}

const URL_BASE = process.argv[2] || 'http://127.0.0.1:8123/';
const problems = [];
const logs = [];

async function run() {
  const html = await (await fetch(URL_BASE + 'index.html')).text();
  const sources = [...html.matchAll(/<script defer src="([^"]+)"><\/script>/g)].map(m => m[1]);
  const dom = new JSDOM(html.replace(/<script defer src="[^"]+"><\/script>/g, ''), {
    url: URL_BASE + 'index.html',
    runScripts: 'dangerously',
    pretendToBeVisual: true,
    beforeParse(window) {
      window.matchMedia = () => ({ matches: false, media: '', addEventListener() { }, removeEventListener() { }, addListener() { }, removeListener() { } });
      window.print = () => logs.push('print()');
      window.scrollTo = () => { };
      window.HTMLElement.prototype.showModal = function () { this.open = true; this.setAttribute('open', ''); };
      window.HTMLElement.prototype.close = function () { this.open = false; this.removeAttribute('open'); };
      window.Element.prototype.scrollIntoView = function () { };
      window.addEventListener('error', e => problems.push('error: ' + (e.error?.stack || e.message)));
      window.addEventListener('unhandledrejection', e => problems.push('rejection: ' + e.reason));
      const origError = window.console.error;
      window.console.error = (...a) => { problems.push('console.error: ' + a.join(' ')); origError(...a); };
      window.console.warn = () => { };
    }
  });
  dom.virtualConsole.on('jsdomError', e => problems.push('jsdom: ' + (e.detail?.stack || e.message)));
  const doc = dom.window.document;
  for (const src of sources) {
    const res = await fetch(URL_BASE + src);
    if (!res.ok) throw new Error(`script ${src} -> ${res.status}`);
    const el = doc.createElement('script');
    el.textContent = await res.text();
    el.dataset.src = src;
    doc.body.append(el);
  }
  await new Promise(r => setTimeout(r, 200));
  if (doc.getElementById('tour-dialog').open) doc.getElementById('tour-skip').click();
  return dom;
}

const $ = (d, id) => d.window.document.getElementById(id);
const visible = (d, id) => !$(d, id).hidden;
const check = (label, ok, detail = '') => { if (!ok) problems.push(`FAIL ${label}${detail ? ' — ' + detail : ''}`); else logs.push(`ok ${label}`); };

(async () => {
  const dom = await run();
  const { window } = dom, doc = window.document;

  check('overview renders stats', $(dom, 'stats').textContent.trim().length > 0);
  check('sessions table renders', $(dom, 'all-sessions').innerHTML.includes('No sessions yet'));

  // Log a session through the real form.
  const before = window.StudyStorage.read().data.entries.length;
  doc.getElementById('entry-date').value = window.StudyCore.today();
  const form = $(dom, 'session-form');
  form.elements.subject.value = 'Physics';
  form.elements.topic.value = 'Smoke test topic';
  form.elements.minutes.value = '30';
  form.elements.confidence.value = '4';
  form.dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true }));
  const after = window.StudyStorage.read().data.entries.length;
  check('session saved via form', after === before + 1, `${before} -> ${after}`);
  check('session appears in history', $(dom, 'all-sessions').textContent.includes('Smoke test topic'));

  // A second commit gives the backup layer a non-empty previous state to keep.
  form.elements.topic.value = 'Second smoke topic';
  form.elements.minutes.value = '15';
  form.dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true }));
  const backups = window.StudyBackup.list();
  check('automatic backup snapshot written', backups.length >= 1, `${backups.length} snapshot(s)`);
  check('retention limit is five snapshots', window.StudyBackupCore.RETAIN === 5);
  check('backup list is not built while Settings is hidden', $(dom, 'backup-list').innerHTML === '');
  form.elements.topic.value = 'Third smoke topic';
  form.elements.minutes.value = '10';
  form.dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true }));
  check('automatic snapshots are throttled within five minutes', window.StudyBackup.list().length === backups.length);

  // Navigate every page and confirm it becomes visible with a filled crumb.
  const pages = Object.keys({ overview: 1, sessions: 1, planner: 1, syllabus: 1, daily: 1, focus: 1, revision: 1, flashcards: 1, analytics: 1, insights: 1, reports: 1, toolkit: 1, settings: 1 });
  for (const page of pages) {
    window.location.hash = '#' + page;
    window.dispatchEvent(new window.Event('hashchange'));
    check(`navigate ${page}`, visible(dom, page) && $(dom, 'crumb').textContent.length > 0);
  }

  // Report page content.
  window.location.hash = '#reports';
  window.dispatchEvent(new window.Event('hashchange'));
  check('weekly report renders totals', $(dom, 'report-body').textContent.includes('Study time'));
  check('report shows the logged topic subject', $(dom, 'report-body').textContent.includes('Physics'));
  $(dom, 'report-period').value = 'month';
  $(dom, 'report-period').dispatchEvent(new window.Event('change'));
  check('monthly report renders', $(dom, 'report-body').textContent.includes('Monthly study summary'));
  $(dom, 'report-print').click();
  check('print invoked', logs.includes('print()'));

  // Settings: backup list + theme switching across all seven themes.
  window.location.hash = '#settings';
  window.dispatchEvent(new window.Event('hashchange'));
  check('backup history lists a snapshot', $(dom, 'backup-list').textContent.includes('Restore'));
  for (const theme of ['light', 'dark', 'midnight', 'mocha', 'ocean', 'paper', 'rosewood']) {
    $(dom, 'theme-select').value = theme;
    $(dom, 'theme-select').dispatchEvent(new window.Event('change'));
    check(`theme ${theme}`, doc.documentElement.dataset.theme === theme);
  }

  // Buildathon: two dynamic alerts (one date-based) and newest-first history from sample data.
  window.location.hash = '#overview';
  window.dispatchEvent(new window.Event('hashchange'));
  $(dom, 'demo-button').click();
  if ($(dom, 'confirm-dialog').open) $(dom, 'confirm-action').click();
  const insights = $(dom, 'quick-insights').textContent + ' ' + $(dom, 'all-insights').textContent;
  check('date-based alert shows a day gap', /\d+ days ago/.test(insights), insights.slice(0, 80));
  check('goal alert shows remaining time', /remaining/.test(insights));
  const entries = window.StudyStorage.read().data.entries;
  const dates = entries.map(e => e.date);
  check('history is newest first', dates.every((d, i) => i === 0 || dates[i - 1] >= d));
  check('demo uses fictional subjects only', entries.every(e => ['Mathematics', 'Science', 'Social Science', 'English', 'Hindi'].includes(e.subject)));

  // Command palette opens and filters.
  $(dom, 'command-open').click();
  check('command palette opens', $(dom, 'command-dialog').open === true);
  $(dom, 'command-search').value = 'report';
  $(dom, 'command-search').dispatchEvent(new window.Event('input'));
  check('command palette filters', $(dom, 'command-list').textContent.toLowerCase().includes('report'));

  // Manifest and service worker are reachable.
  for (const f of ['manifest.webmanifest', 'sw.js']) {
    const res = await fetch(URL_BASE + f);
    check(`${f} served`, res.ok, String(res.status));
  }
  const manifest = await (await fetch(URL_BASE + 'manifest.webmanifest')).json();
  check('manifest has 192 and 512 icons', manifest.icons.some(i => i.sizes === '192x192') && manifest.icons.some(i => i.sizes === '512x512'));
  check('manifest has maskable icon', manifest.icons.some(i => i.purpose === 'maskable'));

  // Security: CSP present, no inline scripts, theme bootstrap is external.
  const csp = doc.querySelector('meta[http-equiv="Content-Security-Policy"]');
  check('CSP meta is present', Boolean(csp));
  check('CSP forbids inline and eval scripts', /script-src 'self'/.test(csp.content) && !/script-src[^;]*unsafe-inline/.test(csp.content) && !/unsafe-eval/.test(csp.content));
  check('no inline script blocks remain', [...doc.querySelectorAll('script:not([src]):not([data-src])')].length === 0);
  check('theme bootstrap is an external file', Boolean(doc.querySelector('script[src="js/theme-boot.js"]')));

  console.log(logs.join('\n'));
  if (problems.length) { console.log('\nPROBLEMS:\n' + problems.join('\n')); process.exit(1); }
  console.log('\nUI smoke: all checks passed');
  process.exit(0);
})().catch(e => { console.error('harness failed:', e); process.exit(1); });
