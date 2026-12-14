/* Printable academic report. Pure calculations live in report-core.js. */
(function () {
  'use strict';
  const C = window.StudyCore, R = window.StudyReportCore, $ = id => document.getElementById(id);
  const esc = v => String(v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fmt = d => new Date(d + 'T12:00:00').toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
  const fmtShort = d => new Date(d + 'T12:00:00').toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  const duration = C.duration;
  let period = 'week', api = null;
  const saved = () => { try { const p = localStorage.getItem('studysprint.report.period'); return R.periods[p] ? p : 'week'; } catch { return 'week'; } };

  function block(title, body, extra = '') {
    return `<section class="report-block"><h2>${title}${extra}</h2>${body}</section>`;
  }

  function render(state) {
    if ($('reports').hidden) return;
    const r = R.build(state, period);
    $('report-period').value = period;
    const total = r.total;
    const summary = [
      ['Study time', duration(total), `${r.count} session${r.count === 1 ? '' : 's'} in ${r.days} days`],
      ['Active days', `${r.activeDays} / ${r.days}`, 'Days with recorded study'],
      ['Average session', total ? duration(r.averageSession) : '—', 'Per recorded session'],
      ['Weekly goal', `${r.goal.percent}%`, r.goal.reached ? 'Goal reached' : `${duration(r.goal.remaining)} remaining`],
      ['Confidence', r.confidence.sessions ? `${r.confidence.average.toFixed(1)} / 5` : '—', 'Mean of recorded ratings'],
      ['Syllabus', `${r.syllabus.completed} / ${r.syllabus.total}`, `${r.syllabus.percent}% chapters complete`]
    ];

    const subjects = r.subjects.length
      ? `<table class="report-table"><thead><tr><th scope="col">Subject</th><th scope="col">Time</th><th scope="col">Share</th><th scope="col">Sessions</th><th scope="col">Confidence</th></tr></thead><tbody>${r.subjects.map(s => `<tr><td>${esc(s.name)}</td><td>${duration(s.minutes)}</td><td>${s.share}%</td><td>${s.count}</td><td>${s.average.toFixed(1)} / 5</td></tr>`).join('')}</tbody></table>`
      : '<p class="report-empty">No sessions recorded in this period.</p>';

    const exams = r.exams.length
      ? `<table class="report-table"><thead><tr><th scope="col">Examination</th><th scope="col">Subject</th><th scope="col">Date</th><th scope="col">Countdown</th></tr></thead><tbody>${r.exams.map(e => `<tr><td>${esc(e.title)}</td><td>${esc(e.subject)}</td><td>${fmt(e.date)}</td><td>${e.days} day${e.days === 1 ? '' : 's'}</td></tr>`).join('')}</tbody></table>`
      : '<p class="report-empty">No upcoming examinations recorded.</p>';

    const insights = r.insights.length ? `<ul class="report-insights">${r.insights.map(i => `<li><strong>${esc(i.title)}.</strong> ${esc(i.body)}</li>`).join('')}</ul>` : '<p class="report-empty">Not enough records yet for insights.</p>';

    $('report-body').innerHTML = `
      <header class="report-head">
        <div><p class="report-eyebrow">STUDYSPRINT+ ACADEMIC REPORT</p><h1>${r.label} study summary</h1><p class="report-range">${fmt(r.from)} — ${fmt(r.to)} · ${r.days} days · generated ${new Date().toLocaleString()}</p></div>
        <img src="assets/logo.svg" alt="" width="56" height="56">
      </header>
      <section class="report-summary">${summary.map(([k, v, n]) => `<div><span>${k}</span><strong>${v}</strong><small>${n}</small></div>`).join('')}</section>
      ${block('Subject-wise study duration', subjects)}
      <div class="report-columns">
        ${block('Goal completion', `<div class="report-meter" role="img" aria-label="Weekly goal ${r.goal.percent} percent"><span style="width:${Math.min(100, r.goal.percent)}%"></span></div><p class="report-note">${duration(Math.min(r.goal.minutes, total))} of a ${r.goal.hours}h weekly goal. This is a rolling seven-day measure.</p>`)}
        ${block('Confidence analysis', `<p class="report-big">${r.confidence.sessions ? `${r.confidence.average.toFixed(1)} <small>/ 5</small>` : '—'}</p><p class="report-note">${r.confidence.sessions ? `Across ${r.confidence.sessions} recorded sessions in this period.${r.confidence.previous ? ` Previous period: ${r.confidence.previous.toFixed(1)}/5.` : ''}` : 'Log confidence ratings to see this analysis.'}</p>`)}
      </div>
      <div class="report-columns">
        ${block('Syllabus completion', `<div class="report-meter" role="img" aria-label="Syllabus ${r.syllabus.percent} percent complete"><span style="width:${r.syllabus.percent}%"></span></div><p class="report-note">${r.syllabus.completed} completed · ${r.syllabus.learning} in progress · ${r.syllabus.unstarted} unstarted.</p>`)}
        ${block('Revision progress', `<p class="report-big">${r.revision.due} <small>due</small></p><p class="report-note">${r.revision.upcoming} upcoming across ${r.revision.total} tracked topics.</p>`)}
      </div>
      ${block('Upcoming examinations', exams)}
      ${block('Actionable academic insights', insights)}
      <footer class="report-foot">Generated locally in your browser. Records are fictional study data; no information leaves this device.</footer>`;
    if (window.paintIcons) window.paintIcons($('report-body'));
  }

  function init(bridge) {
    api = bridge;
    period = saved();
    $('report-period').onchange = e => {
      period = R.periods[e.target.value] ? e.target.value : 'week';
      try { localStorage.setItem('studysprint.report.period', period); }
      catch { api.toast('Report period changed for this visit. Check browser storage to save this preference.'); }
      render(api.getState());
    };
    $('report-print').onclick = () => window.print();
  }
  window.StudyReport = { init, render };
})();
