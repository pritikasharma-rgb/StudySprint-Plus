/* Pure reminder scheduling. No DOM, no storage, no notifications. */
(function (root) {
  'use strict';
  const C = typeof module !== 'undefined' && module.exports ? require('./core.js') : root.StudyCore;

  const pad = n => String(n).padStart(2, '0');
  function parseTime(value) {
    if (typeof value !== 'string' || !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(value)) return null;
    return { hour: Number(value.slice(0, 2)), minute: Number(value.slice(3, 5)) };
  }
  function localDateTime(date, time) {
    const t = parseTime(time);
    if (!C.validDate(date) || !t) return null;
    return new Date(Number(date.slice(0, 4)), Number(date.slice(5, 7)) - 1, Number(date.slice(8, 10)), t.hour, t.minute, 0, 0);
  }
  function addMinutes(dateObj, minutes) { return new Date(dateObj.getTime() + minutes * 60000); }

  function occursOn(task, day) {
    if (!task || !C.validDate(day) || task.done) return false;
    if (!C.validDate(task.date) || day < task.date) return false;
    const rec = task.recurrence || 'none';
    if (rec === 'none') return day === task.date;
    if (rec === 'daily') return true;
    if (rec === 'weekly') return C.dayGap(task.date, day) % 7 === 0;
    if (rec === 'weekdays') {
      const wd = new Date(day + 'T12:00:00').getDay();
      return wd >= 1 && wd <= 5;
    }
    return false;
  }

  function occurrenceId(taskId, day, time, offset) {
    return [taskId, day, time, String(offset)].join('|');
  }

  // Expand task occurrences whose reminder fire time falls within [fromMs, toMs).
  function expand(task, fromMs, toMs) {
    const out = [];
    const time = parseTime(task.startTime);
    if (!time) return out;
    const offsets = Array.isArray(task.reminderOffsets) && task.reminderOffsets.length ? task.reminderOffsets : [];
    if (!offsets.length) return out;
    const from = new Date(fromMs);
    const to = new Date(toMs);
    const cursor = new Date(from.getFullYear(), from.getMonth(), from.getDate(), 12, 0, 0, 0);
    cursor.setDate(cursor.getDate() - 2);
    const endDay = new Date(to.getFullYear(), to.getMonth(), to.getDate(), 12, 0, 0, 0);
    endDay.setDate(endDay.getDate() + 2);
    for (let d = new Date(cursor); d <= endDay; d.setDate(d.getDate() + 1)) {
      const day = C.dateKey(d);
      if (!occursOn(task, day)) continue;
      const start = localDateTime(day, task.startTime);
      if (!start) continue;
      for (const offset of offsets) {
        const fireAt = addMinutes(start, -Number(offset));
        const ms = fireAt.getTime();
        if (ms >= fromMs && ms < toMs) {
          out.push({
            id: occurrenceId(task.id, day, task.startTime, offset),
            taskId: task.id,
            title: task.title,
            subject: task.subject,
            date: day,
            startTime: task.startTime,
            offset,
            fireAt: fireAt.toISOString(),
            fireMs: ms,
            startMs: start.getTime(),
            priority: task.priority || 'normal'
          });
        }
      }
    }
    out.sort((a, b) => a.fireMs - b.fireMs || a.title.localeCompare(b.title));
    return out;
  }

  function inQuietHours(settings, dateObj) {
    if (!settings || !settings.quietEnabled) return false;
    const start = parseTime(settings.quietStart);
    const end = parseTime(settings.quietEnd);
    if (!start || !end) return false;
    const mins = dateObj.getHours() * 60 + dateObj.getMinutes();
    const s = start.hour * 60 + start.minute;
    const e = end.hour * 60 + end.minute;
    if (s === e) return false;
    return s < e ? (mins >= s && mins < e) : (mins >= s || mins < e);
  }

  function blockReminderEnabled(it) {
    return it && !it.done && !it.logged && !['break','fixed'].includes(it.kind) &&
      !['break','timetable','task'].includes(it.source) && it.reminderOffsetMin != null && parseTime(it.start);
  }
  function expandPlan(plan, fromMs, toMs) {
    const out = [];
    if (!plan || !C.validDate(plan.date)) return out;
    for (const it of (plan.items || [])) {
      if (!blockReminderEnabled(it)) continue;
      const start = localDateTime(plan.date, it.start);
      if (!start) continue;
      const fireAt = addMinutes(start, -Number(it.reminderOffsetMin));
      const ms = fireAt.getTime();
      if (ms < fromMs || ms >= toMs) continue;
      out.push({
        id: 'block|' + plan.date + '|' + it.id + '|' + Number(it.reminderOffsetMin),
        taskId: it.ref || it.id,
        title: it.topic,
        subject: it.subject,
        date: plan.date,
        startTime: it.start,
        offset: Number(it.reminderOffsetMin),
        fireAt: fireAt.toISOString(),
        fireMs: ms,
        startMs: start.getTime(),
        priority: 'normal',
        source: 'plan'
      });
    }
    return out;
  }

  function due(tasks, settings, state, nowMs, options) {
    const opts = options || {};
    const lookbackMs = Number(opts.lookbackMs ?? 24 * 60 * 60 * 1000);
    const graceMs = Number(opts.graceMs ?? 90 * 1000);
    const horizonMs = Number(opts.horizonMs ?? 30 * 1000);
    const fromMs = nowMs - lookbackMs;
    const toMs = nowMs + horizonMs;
    const delivered = (state && state.delivered) || {};
    const snoozed = (state && state.snoozed) || {};
    const dismissed = (state && state.dismissed) || {};
    const out = [];
    if (!settings || !settings.enabled) return out;
    const scanFrom = Object.keys(snoozed).length ? fromMs-14*86400000 : fromMs;
    const pushOcc = (occ) => {
      if (delivered[occ.id] || dismissed[occ.id]) return;
      const snoozeUntil = Number(snoozed[occ.id] || 0);
      if (snoozeUntil && nowMs < snoozeUntil) return;
      const dueMs = snoozeUntil || occ.fireMs;
      if (dueMs > nowMs) return;
      if (dueMs < fromMs) return;
      out.push({ ...occ, dueMs, missed: dueMs < nowMs - graceMs, snoozed: !!snoozeUntil });
    };
    for (const task of (tasks || [])) {
      if (!task || task.done) continue;
      for (const occ of expand(task, scanFrom, toMs)) pushOcc(occ);
    }
    for (const occ of expandPlan(opts.plan || null, scanFrom, toMs)) pushOcc(occ);
    const seen = new Set();
    return out.filter(r => { if (seen.has(r.id)) return false; seen.add(r.id); return true; })
      .sort((a, b) => a.dueMs - b.dueMs || a.title.localeCompare(b.title));
  }

  function summary(tasks, now) {
    const today = C.dateKey(now);
    const dueTasks = [];
    for (const task of (tasks || [])) {
      if (!task || task.done) continue;
      if (occursOn(task, today)) dueTasks.push(task);
    }
    const timed = dueTasks.filter(t => parseTime(t.startTime)).sort((a, b) => a.startTime.localeCompare(b.startTime) || a.title.localeCompare(b.title));
    const untimed = dueTasks.filter(t => !parseTime(t.startTime)).sort((a, b) => a.title.localeCompare(b.title));
    return { date: today, total: dueTasks.length, timed, untimed };
  }

  function escIcs(text) {
    return String(text || '').replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/,/g, '\\,').replace(/;/g, '\\;');
  }
  function fmtIcsLocal(dateObj) {
    return dateObj.getFullYear() + pad(dateObj.getMonth() + 1) + pad(dateObj.getDate()) + 'T' + pad(dateObj.getHours()) + pad(dateObj.getMinutes()) + pad(dateObj.getSeconds());
  }
  function fmtIcsUtc(dateObj) {
    return dateObj.getUTCFullYear() + pad(dateObj.getUTCMonth() + 1) + pad(dateObj.getUTCDate()) + 'T' + pad(dateObj.getUTCHours()) + pad(dateObj.getUTCMinutes()) + pad(dateObj.getUTCSeconds()) + 'Z';
  }
  function toIcs(tasks, options) {
    const opts = options || {};
    const now = opts.now || new Date();
    const stamp = fmtIcsUtc(now);
    const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//StudySprint+//Reminders//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH'];
    const blocks = (opts.plan?.items || []).filter(blockReminderEnabled).map(it => ({
      id:'block|'+opts.plan.date+'|'+it.id, date:opts.plan.date, startTime:it.start,
      title:it.topic, subject:it.subject, duration:it.minutes, reminderOffsets:[it.reminderOffsetMin]
    }));
    for (const task of [...(tasks || []), ...blocks]) {
      if (!task || task.done) continue;
      const start = localDateTime(task.date, task.startTime || '09:00');
      if (!start) continue;
      const dur = Number(task.duration || 30);
      const end = addMinutes(start, dur);
      const uid = 'studysprint-' + task.id + '@local';
      lines.push('BEGIN:VEVENT');
      lines.push('UID:' + escIcs(uid));
      lines.push('DTSTAMP:' + stamp);
      lines.push('DTSTART:' + fmtIcsLocal(start));
      lines.push('DTEND:' + fmtIcsLocal(end));
      lines.push('SUMMARY:' + escIcs(task.title));
      lines.push('DESCRIPTION:' + escIcs('Subject: ' + (task.subject || 'Study')));
      const rec = task.recurrence || 'none';
      if (rec === 'daily') lines.push('RRULE:FREQ=DAILY');
      else if (rec === 'weekly') lines.push('RRULE:FREQ=WEEKLY');
      else if (rec === 'weekdays') lines.push('RRULE:FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR');
      const offsets = Array.isArray(task.reminderOffsets) ? task.reminderOffsets : [];
      for (const off of offsets) {
        lines.push('BEGIN:VALARM');
        lines.push('ACTION:DISPLAY');
        lines.push('DESCRIPTION:' + escIcs(task.title));
        lines.push('TRIGGER:-PT' + Number(off) + 'M');
        lines.push('END:VALARM');
      }
      lines.push('END:VEVENT');
    }
    lines.push('END:VCALENDAR');
    return lines.join('\r\n') + '\r\n';
  }

  const api = { parseTime, localDateTime, occursOn, occurrenceId, expand, expandPlan, inQuietHours, due, summary, toIcs };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.StudyReminderCore = api;
})(globalThis);
