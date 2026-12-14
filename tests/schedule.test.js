const test = require('node:test');
const assert = require('node:assert/strict');
const C = require('../js/core.js');
const I = require('../js/intelligence.js');

const now = '2026-12-13';

function baseState() {
  return {
    entries: [],
    tasks: [
      { id: 't1', title: 'Math practice', subject: 'Math', date: now, priority: 'high', done: false, startTime: '', duration: 30, recurrence: 'none', reminderOffsets: [] },
      { id: 't2', title: 'Physics review', subject: 'Physics', date: now, priority: 'normal', done: false, startTime: '', duration: 30, recurrence: 'none', reminderOffsets: [] }
    ],
    exams: [{ id: 'e1', title: 'Quiz', subject: 'Math', date: C.shift(now, 2) }],
    cards: [],
    timer: { mode: 'focus', focus: 25, rest: 5, status: 'idle', remaining: 1500, end: 0, logged: false },
    chapters: [{ id: 'c1', subject: 'Chemistry', topic: 'Atoms', status: 'unstarted' }],
    dailyPlan: null,
    layout: { order: [], hidden: [], compact: false, tourSeen: false },
    toolRecords: []
  };
}

test('buildSchedule creates timed conflict-free blocks and respects budget', () => {
  const plan = I.buildSchedule(baseState(), { date: now, budget: 60, startTime: '16:00', breakMinutes: 5, subject: '' });
  assert.equal(plan.date, now);
  assert.equal(plan.startTime, '16:00');
  assert.ok(plan.items.length >= 1);
  // no overlaps
  const sorted = [...plan.items].sort((a,b)=>a.start.localeCompare(b.start));
  for (let i=1;i<sorted.length;i++) assert.ok(sorted[i].start >= sorted[i-1].end, `overlap: ${sorted[i-1].end} > ${sorted[i].start}`);
  // within window
  for (const it of sorted) { assert.ok(it.start >= '16:00'); assert.ok(it.end <= '17:00'); }
});

test('buildSchedule preserves fixed timetable commitments and schedules around them', () => {
  const s = baseState();
  s.toolRecords = [{ id: 'tt1', kind: 'timetable', subject: 'School', title: 'Coaching', day: 'Saturday', start: '16:20', end: '16:40' }];
  const plan = I.buildSchedule(s, { date: '2026-12-12', budget: 60, startTime: '16:00', breakMinutes: 0, subject: '' }); // 2026-12-12 is Saturday
  const fixed = plan.items.find(x => x.source === 'timetable');
  assert.ok(fixed);
  assert.equal(fixed.start, '16:20');
  assert.equal(fixed.end, '16:40');
  for (const it of plan.items) {
    if (it.id === fixed.id) continue;
    const overlap = it.start < fixed.end && fixed.start < it.end;
    assert.equal(overlap, false, `overlaps fixed: ${it.start}-${it.end}`);
  }
});

test('buildSchedule reports unscheduled items when no time fits', () => {
  const s = baseState();
  s.tasks = Array.from({length:6}, (_,i)=>({ id:'t'+i, title:'Task '+i, subject:'Math', date:now, priority:'normal', done:false, startTime:'', duration:30, recurrence:'none', reminderOffsets:[] }));
  const plan = I.buildSchedule(s, { date: now, budget: 30, startTime: '09:00', breakMinutes: 0, subject: '' });
  assert.ok(plan.unscheduled.length > 0);
  assert.ok(plan.unscheduled[0].reason.includes('No free slot') || plan.unscheduled[0].reason.includes('Remaining'));
});

test('buildSchedule preserves locked items from previous plan', () => {
  const s = baseState();
  const prev = I.buildSchedule(s, { date: now, budget: 60, startTime: '10:00', breakMinutes: 0, subject: '' });
  // lock first study item
  const first = prev.items.find(x => x.kind === 'study' || (!x.kind && x.source !== 'break' && x.source !== 'timetable'));
  assert.ok(first);
  prev.items = prev.items.map(x => x.id === first.id ? { ...x, locked: true } : x);
  s.dailyPlan = prev;
  const next = I.buildSchedule(s, { date: now, budget: 60, startTime: '10:00', breakMinutes: 0, subject: '', lockedIds: [first.id] });
  const kept = next.items.find(x => x.id === first.id);
  assert.ok(kept, 'locked item preserved');
  assert.equal(kept.locked, true);
});

test('old plan shape still validates and new plan validates', () => {
  const oldPlan = { date: now, budget: 60, items: [{ id: 'p1', subject: 'Math', topic: 'Revise', minutes: 25, reason: 'Old', source: 'task', ref: 't1', done: false }] };
  const validated = I.validatePlan(oldPlan);
  assert.equal(validated.items.length, 1);
  assert.equal(validated.unscheduled, undefined); // old shape stays compact
  const scheduled = I.buildSchedule(baseState(), { date: now, budget: 45, startTime: '08:00', breakMinutes: 5, subject: '' });
  const validated2 = I.validatePlan(scheduled);
  assert.equal(validated2.date, now);
  assert.ok(Array.isArray(validated2.unscheduled));
});

test('manual moves reject collisions and midnight overflow and allow touching endpoints', () => {
  const state = baseState();
  const plan = I.buildSchedule(state,{date:now,budget:120,startTime:'10:00',breakMinutes:0});
  const [a,b] = plan.items;
  assert.throws(()=>I.moveBlock(plan,b.id,a.start), /overlaps/);
  assert.throws(()=>I.moveBlock(plan,b.id,'23:59'), /window/);
  assert.equal(I.moveBlock(plan,b.id,a.end).items.find(x=>x.id===b.id).start,a.end);
  const late=I.buildSchedule(state,{date:now,budget:60,startTime:'23:40',breakMinutes:0});
  assert.equal(I.validatePlan(late).endTime,'23:59');
});

test('locked blocks retain exact times and identify conflicts outside the new window', () => {
  const s=baseState();
  s.dailyPlan=I.buildSchedule(s,{date:now,budget:60,startTime:'10:00',breakMinutes:0});
  const block=s.dailyPlan.items[0]; block.locked=true;
  const plan=I.validatePlan(I.buildSchedule(s,{date:now,budget:10,startTime:'14:00'}));
  assert.equal(plan.items.find(x=>x.id===block.id).start,block.start);
  assert.ok(plan.conflicts.some(c=>c.a===block.id && c.b==='Available window'));
});

test('a durable block link prevents logging again after regeneration', () => {
  const s=baseState();
  s.dailyPlan=I.buildSchedule(s,{date:now,budget:60,startTime:'10:00',breakMinutes:0});
  const id=s.dailyPlan.items[0].id;
  const linked=I.logBlock({...s,entries:[{subject:'Math',topic:'Practice',date:now,confidence:4}]},now,id);
  linked.dailyPlan.items[0].logged=false;
  assert.throws(()=>I.logBlock(linked,now,id),/already logged/);
});
