/* Pure report calculations behind the printable academic summary. */
(function (root) {
  'use strict';
  const node = typeof module !== 'undefined' && module.exports;
  const C = node ? require('./core.js') : root.StudyCore;
  const P = node ? require('./plus-core.js') : root.StudyPlusCore;

  const periods = { week: { days: 7, label: 'Weekly' }, month: { days: 30, label: 'Monthly' } };

  const sum = list => list.reduce((n, e) => n + e.minutes, 0);
  const pct = (part, whole) => (whole ? Math.round((part / whole) * 100) : 0);

  function build(state, period = 'week', now = C.today()) {
    const def = periods[period] || periods.week;
    const entries = (state.entries || []).filter(e => e.date <= now);
    const from = C.shift(now, 1 - def.days);
    const recent = entries.filter(e => e.date >= from);
    const prevFrom = C.shift(from, -def.days);
    const prevTo = C.shift(from, -1);
    const previous = entries.filter(e => e.date >= prevFrom && e.date <= prevTo);
    const total = sum(recent);
    const prevTotal = sum(previous);

    const subjects = C.groups(recent)
      .sort((a, b) => b.minutes - a.minutes || a.name.localeCompare(b.name))
      .map(g => ({ name: g.name, minutes: g.minutes, count: g.count, average: g.average, share: pct(g.minutes, total) }));

    const rated = recent.length ? recent.reduce((n, e) => n + e.confidence, 0) / recent.length : 0;
    const prevRated = previous.length ? previous.reduce((n, e) => n + e.confidence, 0) / previous.length : 0;

    const weekly = C.summary(state.entries || [], state.goalHours, now);
    const goalMinutes = state.goalHours * 60;

    const chapters = state.chapters || [];
    const doneChapters = chapters.filter(c => c.status === 'completed').length;

    const nowHr = now < C.today() ? now : C.today();
    const exams = (state.exams || [])
      .filter(e => e.date >= nowHr)
      .sort((a, b) => a.date.localeCompare(b.date))
      .slice(0, 5)
      .map(e => ({ title: e.title, subject: e.subject, date: e.date, days: C.dayGap(nowHr, e.date) }));

    const revision = P.revision(entries, nowHr);
    const dueRevisions = revision.filter(r => r.overdue >= 0).length;

    const coverage = P.analytics(state.entries || [], def.days, now);
    const insights = [];
    const add = (kind, title, body) => insights.push({ kind, title, body });

    if (weekly.remaining > 0) {
      add('normal', 'Weekly goal in progress', `${C.duration(weekly.remaining)} left to reach ${state.goalHours}h. ${C.duration(weekly.total)} recorded so far.`);
    } else {
      add('normal', 'Weekly goal reached', `You recorded ${C.duration(weekly.total)} against a ${state.goalHours}h goal. Rest is part of the plan.`);
    }

    if (weekly.weakest.length) {
      const names = weekly.weakest.map(g => g.name).join(', ');
      add(weekly.weakest[0].average < 3 ? 'warm' : 'normal', 'Confidence check', `${names} ${weekly.weakest.length > 1 ? 'share' : 'has'} the lowest average confidence at ${weekly.weakest[0].average.toFixed(1)}/5.`);
    }

    if (weekly.overdue.length) {
      const first = weekly.overdue[0];
      add('warm', 'Subject needs attention', `${first.name} has no session for ${first.gap} days. A short revision would keep it fresh.`);
    }

    if (total && subjects.length) {
      add('normal', 'Where the time went', `${subjects[0].name} accounts for ${subjects[0].share}% of this period (${C.duration(subjects[0].minutes)}).`);
    }

    if (chapters.length) {
      add('normal', 'Syllabus progress', `${doneChapters} of ${chapters.length} chapters completed (${pct(doneChapters, chapters.length)}%).`);
    }

    if (exams.length) {
      const next = exams[0];
      add(next.days <= 7 ? 'warm' : 'normal', 'Upcoming examination', `${next.title} (${next.subject}) is in ${next.days} day${next.days === 1 ? '' : 's'}.`);
    }

    if (dueRevisions) add('normal', 'Revision queue', `${dueRevisions} topic${dueRevisions === 1 ? '' : 's'} due for review.`);

    if (prevTotal > 0) {
      const change = Math.round(((total - prevTotal) / prevTotal) * 100);
      const word = change === 0 ? 'unchanged' : change > 0 ? `up ${change}%` : `down ${Math.abs(change)}%`;
      add('normal', 'Compared to the previous period', `Study time is ${word} against the ${def.days} days before.`);
    }

    return {
      period: periods[period] ? period : 'week',
      label: def.label,
      days: def.days,
      from,
      to: now,
      total,
      prevTotal,
      count: recent.length,
      activeDays: coverage.active,
      averageSession: recent.length ? Math.round(total / recent.length) : 0,
      subjects,
      confidence: { average: rated, previous: prevRated, sessions: recent.length },
      goal: {
        hours: state.goalHours,
        minutes: goalMinutes,
        percent: goalMinutes ? Math.min(999, Math.round((weekly.total / goalMinutes) * 100)) : 0,
        remaining: weekly.remaining,
        reached: weekly.remaining === 0 && goalMinutes > 0
      },
      syllabus: {
        total: chapters.length,
        completed: doneChapters,
        learning: chapters.filter(c => c.status === 'learning').length,
        unstarted: chapters.filter(c => c.status === 'unstarted').length,
        percent: pct(doneChapters, chapters.length)
      },
      exams,
      revision: { due: dueRevisions, upcoming: revision.length - dueRevisions, total: revision.length },
      daily: coverage.daily,
      insights: insights.slice(0, 6)
    };
  }

  const api = { periods, build };
  if (node) module.exports = api; else root.StudyReportCore = api;
})(globalThis);
