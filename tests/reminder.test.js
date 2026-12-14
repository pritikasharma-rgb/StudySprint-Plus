const test = require('node:test');
const assert = require('node:assert/strict');
const RC = require('../js/reminder-core.js');

function task(overrides = {}) {
  return {
    id: 't1', title: 'Study', subject: 'Math', date: '2026-12-13', priority: 'normal', done: false,
    startTime: '09:00', duration: 30, recurrence: 'none', reminderOffsets: [30, 0], ...overrides
  };
}

test('occursOn handles recurrence and done tasks', () => {
  assert.equal(RC.occursOn(task(), '2026-12-13'), true);
  assert.equal(RC.occursOn(task(), '2026-12-14'), false);
  assert.equal(RC.occursOn(task({ recurrence: 'daily' }), '2026-12-20'), true);
  assert.equal(RC.occursOn(task({ recurrence: 'weekly' }), '2026-12-20'), true);
  assert.equal(RC.occursOn(task({ recurrence: 'weekly' }), '2026-12-21'), false);
  assert.equal(RC.occursOn(task({ recurrence: 'weekdays' }), '2026-12-14'), true); // Monday
  assert.equal(RC.occursOn(task({ recurrence: 'weekdays' }), '2026-12-13'), false); // Sunday
  assert.equal(RC.occursOn(task({ done: true, recurrence: 'daily' }), '2026-12-14'), false);
});

test('expand generates stable occurrence ids and offsets', () => {
  const from = new Date(2026, 11, 13, 8, 0).getTime();
  const to = new Date(2026, 11, 13, 9, 5).getTime();
  const items = RC.expand(task(), from, to);
  assert.deepEqual(items.map(i => ({ id: i.id, offset: i.offset })), [
    { id: 't1|2026-12-13|09:00|30', offset: 30 },
    { id: 't1|2026-12-13|09:00|0', offset: 0 }
  ]);
});

test('due returns missed reminders and respects delivered/snoozed/dismissed', () => {
  const settings = { enabled: true, quietEnabled: false };
  const now = new Date(2026, 11, 13, 9, 2).getTime();
  const due = RC.due([task()], settings, { delivered: {}, snoozed: {}, dismissed: {} }, now);
  assert.deepEqual(due.map(i => i.id), ['t1|2026-12-13|09:00|30', 't1|2026-12-13|09:00|0']);
  assert.equal(due[0].missed, true);

  const delivered = RC.due([task()], settings, { delivered: { 't1|2026-12-13|09:00|30': now }, snoozed: {}, dismissed: {} }, now);
  assert.deepEqual(delivered.map(i => i.id), ['t1|2026-12-13|09:00|0']);

  const snoozed = RC.due([task()], settings, { delivered: {}, snoozed: { 't1|2026-12-13|09:00|0': now + 600000 }, dismissed: {} }, now);
  assert.deepEqual(snoozed.map(i => i.id), ['t1|2026-12-13|09:00|30']);

  const dismissed = RC.due([task()], settings, { delivered: {}, snoozed: {}, dismissed: { 't1|2026-12-13|09:00|0': now } }, now);
  assert.deepEqual(dismissed.map(i => i.id), ['t1|2026-12-13|09:00|30']);
});

test('quiet hours support overnight windows', () => {
  const settings = { quietEnabled: true, quietStart: '22:00', quietEnd: '07:00' };
  assert.equal(RC.inQuietHours(settings, new Date(2026, 11, 13, 23, 0)), true);
  assert.equal(RC.inQuietHours(settings, new Date(2026, 11, 13, 6, 59)), true);
  assert.equal(RC.inQuietHours(settings, new Date(2026, 11, 13, 7, 0)), false);
  assert.equal(RC.inQuietHours(settings, new Date(2026, 11, 13, 12, 0)), false);
});

test('summary counts today tasks including recurrence', () => {
  const tasks = [
    task({ id: 'a', title: 'A', startTime: '08:00', recurrence: 'daily', date: '2026-12-01' }),
    task({ id: 'b', title: 'B', startTime: '', reminderOffsets: [] }),
    task({ id: 'c', title: 'C', date: '2026-12-14', startTime: '07:00' }),
    task({ id: 'd', title: 'D', done: true })
  ];
  const sum = RC.summary(tasks, new Date(2026, 11, 13, 12, 0));
  assert.equal(sum.total, 2);
  assert.deepEqual(sum.timed.map(t => t.id), ['a']);
  assert.deepEqual(sum.untimed.map(t => t.id), ['b']);
});

test('ics export includes VEVENT and VALARM', () => {
  const ics = RC.toIcs([task()], { now: new Date(2026, 11, 13, 12, 0, 0) });
  assert.match(ics, /BEGIN:VCALENDAR/);
  assert.match(ics, /BEGIN:VEVENT/);
  assert.match(ics, /SUMMARY:Study/);
  assert.match(ics, /DTSTART:20261213T090000/);
  assert.match(ics, /DTEND:20261213T093000\r\n/);
  assert.doesNotMatch(ics, /TZID=LOCAL/);
  assert.match(ics, /BEGIN:VALARM/);
  assert.match(ics, /TRIGGER:-PT30M/);
  assert.match(ics, /END:VCALENDAR/);
});

test('block reminder stays linked when moved, cancels when removed, and task blocks defer to task reminders', () => {
  const chapter={id:'study-1',source:'chapter',ref:'c1',topic:'Atoms',start:'09:00',reminderOffsetMin:10};
  const plan={date:'2026-12-13',items:[chapter,{...chapter,id:'task-block',source:'task',ref:'t1'}]};
  const expand=()=>RC.expandPlan(plan,-Infinity,Infinity);
  const before=expand(); assert.equal(before.length,1);
  chapter.start='10:00'; assert.equal(expand()[0].id,before[0].id);
  assert.equal(expand()[0].fireMs-before[0].fireMs,3600000);
  chapter.reminderOffsetMin=null; assert.deepEqual(expand(),[]);
});

test('snooze survives midnight and the missed window, but cancellation wins', () => {
  const t=task({startTime:'23:55',reminderOffsets:[0]});
  const at=new Date(2026,11,15,0,0).getTime(), id='t1|2026-12-13|23:55|0';
  const runtime={snoozed:{[id]:at}};
  assert.equal(RC.due([t],{enabled:true},runtime,at-1).length,0);
  assert.equal(RC.due([t],{enabled:true},runtime,at)[0].id,id);
  assert.equal(RC.due([{...t,done:true}],{enabled:true},runtime,at).length,0);
});

test('export includes opted-in study blocks once, with floating start and end', () => {
  const item={id:'b',source:'chapter',topic:'Light',subject:'Physics',start:'11:00',minutes:25,reminderOffsetMin:10};
  const plan={date:'2026-12-13',items:[item,{...item,source:'task',ref:'t1'}]};
  const ics=RC.toIcs([task()],{plan});
  assert.equal(ics.match(/BEGIN:VEVENT/g).length,2);
  assert.match(ics,/DTSTART:20261213T110000\r\nDTEND:20261213T112500/);
  item.done=true;
  assert.equal(RC.toIcs([task()],{plan}).match(/BEGIN:VEVENT/g).length,1);
});
