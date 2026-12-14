/* Data-reliability smoke: migration, corrupted storage, backup restore, import validation.
   Usage: python -m http.server 8123  then  node tests/ui-data-smoke.js [url]  (requires jsdom) */
let JSDOM;
try { ({ JSDOM } = require('jsdom')); } catch {
  console.log('skip: jsdom is not installed. Run `npm i --no-save jsdom` to enable this check.');
  process.exit(0);
}
const URL_BASE = process.argv[2] || 'http://127.0.0.1:8123/';
const logs = [], problems = [];
const check = (l, ok, d = '') => { if (!ok) problems.push(`FAIL ${l}${d ? ' — ' + d : ''}`); else logs.push(`ok ${l}`); };

async function boot(seed) {
  const html = await (await fetch(URL_BASE + 'index.html')).text();
  const sources = [...html.matchAll(/<script defer src="([^"]+)"><\/script>/g)].map(m => m[1]);
  const dom = new JSDOM(html.replace(/<script defer src="[^"]+"><\/script>/g, ''), {
    url: URL_BASE + 'index.html', runScripts: 'dangerously', pretendToBeVisual: true,
    beforeParse(w) {
      w.matchMedia = () => ({ matches: false, addEventListener() { }, removeEventListener() { }, addListener() { }, removeListener() { } });
      w.print = () => { }; w.scrollTo = () => { };
      w.HTMLElement.prototype.showModal = function () { this.open = true; this.setAttribute('open', ''); };
      w.HTMLElement.prototype.close = function () { this.open = false; this.removeAttribute('open'); };
      w.Element.prototype.scrollIntoView = function () { };
      w.addEventListener('error', e => problems.push('error: ' + (e.error?.stack || e.message)));
      w.console.warn = () => { }; w.console.error = () => { };
    }
  });
  if (seed !== undefined) dom.window.localStorage.setItem('studysprint.v1', seed);
  const doc = dom.window.document;
  for (const src of sources) {
    const el = doc.createElement('script');
    el.textContent = await (await fetch(URL_BASE + src)).text();
    doc.body.append(el);
  }
  await new Promise(r => setTimeout(r, 150));
  if (doc.getElementById('tour-dialog').open) doc.getElementById('tour-skip').click();
  return dom;
}

(async () => {
  // 1. Legacy v1.7 record (no v2 fields) migrates with defaults, keeping entries.
  const legacy = JSON.stringify({ version: 4, goalHours: 6, entries: [{ id: 'legacy-1', date: '2026-12-01', subject: 'Physics', topic: 'Legacy topic', minutes: 45, confidence: 4, createdAt: 1 }] });
  const a = await boot(legacy);
  const st = a.window.StudyStorage.read();
  check('legacy entries preserved', st.data.entries.length === 1 && st.data.entries[0].topic === 'Legacy topic');
  check('legacy goal preserved', st.data.goalHours === 6);
  check('missing modules filled with defaults', Array.isArray(st.data.chapters) && Array.isArray(st.data.toolRecords) && st.data.layout.order.length === 6);
  check('legacy history visible in UI', a.window.document.getElementById('all-sessions').textContent.includes('Legacy topic'));

  // 2. Corrupted JSON falls back to a clean workspace and warns.
  const b = await boot('{not valid json');
  const st2 = b.window.StudyStorage.read();
  check('corrupted storage falls back to defaults', st2.data.entries.length === 0 && st2.warning.length > 0);
  check('app still boots with corrupted storage', b.window.document.getElementById('stats').textContent.length > 0);

  // 3. Restore a snapshot through the settings UI.
  const c = await boot();
  const doc = c.window.document;
  const log = (topic) => {
    const f = doc.getElementById('session-form');
    f.elements.subject.value = 'Chemistry';
    f.elements.topic.value = topic;
    f.elements.minutes.value = '20';
    f.elements.date.value = c.window.StudyCore.today();
    f.elements.confidence.value = '3';
    f.dispatchEvent(new c.window.Event('submit', { bubbles: true, cancelable: true }));
  };
  log('First kept topic');
  check('no snapshot for an empty workspace', c.window.StudyBackup.list().length === 0);
  log('Restorable');
  check('session logged before restore', c.window.StudyCore.sorted(c.window.StudyStorage.read().data.entries)[0]?.topic === 'Restorable');
  const snapshotCount = c.window.StudyBackup.list().length;
  check('snapshot taken before the second commit', snapshotCount >= 1);
  c.window.location.hash = '#settings';
  c.window.dispatchEvent(new c.window.Event('hashchange'));
  const restoreBtn = doc.querySelector('[data-backup-restore]');
  check('restore control rendered', Boolean(restoreBtn));
  restoreBtn.click();
  check('restore asks for confirmation', doc.getElementById('confirm-dialog').open === true);
  doc.getElementById('confirm-action').click();
  const restored = c.window.StudyStorage.read().data.entries;
  check('restore reverts to snapshot', restored.length === 1 && restored[0].topic === 'First kept topic', `${restored.length} entries`);
  check('restore itself is backed up', c.window.StudyBackup.list().some(x => x.note === 'Before restore'));

  // 4. Import validation rejects malformed records instead of writing them.
  const v = c.window.StudyStorage.validate;
  const rejects = [
    { entries: 'nope', goalHours: 10 },
    { entries: [{ id: 'x', date: '2026-12-09', subject: '', topic: 't', minutes: 10, confidence: 3 }], goalHours: 10 },
    { entries: [{ id: 'x', date: '2026-12-09', subject: 'S', topic: 't', minutes: 10, confidence: 9 }], goalHours: 10 },
    { entries: [], goalHours: 9999 },
    { entries: [], goalHours: 10, timer: { mode: 'focus', focus: 25, rest: 5, status: 'running', remaining: 1500, end: 0 } }
  ];
  let rejected = 0;
  for (const payload of rejects) { try { v(payload); } catch { rejected++; } }
  check('all malformed imports rejected', rejected === rejects.length, `${rejected}/${rejects.length}`);

  // 5. A failed safety snapshot blocks the destructive action and offers an export instead.
  const d = await boot();
  const ddoc = d.window.document;
  const dform = ddoc.getElementById('session-form');
  dform.elements.subject.value = 'Physics';
  dform.elements.topic.value = 'Keep me safe';
  dform.elements.minutes.value = '25';
  dform.elements.date.value = d.window.StudyCore.today();
  dform.elements.confidence.value = '4';
  dform.dispatchEvent(new d.window.Event('submit', { bubbles: true, cancelable: true }));
  d.window.location.hash = '#settings';
  d.window.dispatchEvent(new d.window.Event('hashchange'));
  const keptBefore = d.window.StudyStorage.read().data.entries.length;
  const proto = d.window.Storage.prototype, realSetItem = proto.setItem;
  proto.setItem = function (k, v) {
    if (k === 'studysprint.backups.v1') throw new d.window.DOMException('quota', 'QuotaExceededError');
    return realSetItem.call(this, k, v);
  };
  ddoc.getElementById('reset-button').click();
  ddoc.getElementById('confirm-action').click();
  check('quota failure opens the safety-backup dialog', ddoc.getElementById('confirm-title').textContent === 'Safety backup failed');
  check('failed backup offers a manual export', ddoc.getElementById('confirm-action').textContent === 'Export JSON');
  check('destructive action did not run without a backup', d.window.StudyStorage.read().data.entries.length === keptBefore);
  ddoc.querySelector('#confirm-dialog [data-close]').click();
  check('cancelling backs out safely', ddoc.getElementById('confirm-dialog').open === false && d.window.StudyStorage.read().data.entries.length === keptBefore);
  proto.setItem = realSetItem;
  d.window.location.hash = '#overview';
  d.window.dispatchEvent(new d.window.Event('hashchange'));
  d.window.StudyBackup.protect(d.window.StudyStorage.read().data, 'Before test reset', () => { });
  check('backup path recovers once storage allows writes', d.window.StudyBackup.list().some(x => x.note === 'Before test reset'));

  await checkWriteFailures(await boot());
  await checkPreferenceBackups();
  await checkScheduleReliability();
  const large = await boot(JSON.stringify({entries:[],goalHours:10,toolRecords:
    Array.from({length:25}, (_, i) => ({kind:'note',id:'large-'+i,subject:'Physics',title:'Note '+i,body:'x'.repeat(12000)}))}));
  const lw = large.window, original = lw.localStorage.getItem('studysprint.v1');
  lw.document.getElementById('reset-button').click();
  lw.document.getElementById('confirm-action').click();
  check('oversized valid workspace blocks reset and explains recovery', lw.localStorage.getItem('studysprint.v1') === original &&
    lw.document.getElementById('confirm-action').textContent === 'Export JSON' &&
    /reduce/i.test(lw.document.getElementById('confirm-text').textContent));
  lw.close();
  console.log(logs.join('\n'));
  if (problems.length) { console.log('\nPROBLEMS:\n' + problems.join('\n')); process.exit(1); }
  console.log('\nData reliability smoke: ' + logs.length + ' checks passed');
  process.exit(0);
})().catch(e => { console.error('harness failed:', e); process.exit(1); });

function failWrites(w, key) {
  const proto = w.Storage.prototype, original = proto.setItem;
  proto.setItem = function (name, value) {
    if (name === key) throw new w.DOMException('quota', 'QuotaExceededError');
    original.call(this, name, value);
  };
  return () => { proto.setItem = original; };
}

async function checkWriteFailures(dom) {
  const w = dom.window, doc = w.document;
  const click = selector => doc.querySelector(selector).click();
  const raw = () => w.localStorage.getItem('studysprint.v1');
  const submit = form => form.dispatchEvent(new w.Event('submit', { bubbles: true, cancelable: true }));
  const today = w.StudyCore.today();
  const forms = [
    ['session', '.top-add', 'entries', {subject:'Physics', topic:'Motion', minutes:'25', date:today}, '[data-edit]', '[data-delete]'],
    ['plus', '[data-plus-add="task"]', 'tasks', {subject:'Physics', title:'Read', date:today}, '[data-plus-edit="task"]', '[data-plus-delete="task"]'],
    ['plus', '[data-plus-add="exam"]', 'exams', {subject:'Physics', title:'Quiz', date:today}, '[data-plus-edit="exam"]', '[data-plus-delete="exam"]'],
    ['plus', '[data-plus-add="card"]', 'cards', {subject:'Physics', question:'Unit?', answer:'Metre'}, '[data-plus-edit="card"]', '[data-plus-delete="card"]'],
    ['chapter', '#chapter-add', 'chapters', {subject:'Physics', topic:'Optics'}, '[data-chapter-edit]', '[data-chapter-delete]'],
    ['tool', '#tool-add', 'toolRecords', {subject:'Physics', title:'Light', body:'Study note'}, '[data-tool-edit]', '[data-tool-delete]']
  ];
  for (const [prefix, add, bucket, fields, edit, remove] of forms) {
    const form = doc.getElementById(prefix + '-form');
    click(add);
    for (const [key, value] of Object.entries(fields)) form.elements[key].value = value;
    for (const operation of ['create', 'edit']) {
      if (operation === 'edit') {
        click(edit);
        form.elements.subject.value = 'Chemistry';
      }
      const before = raw(), inputs = JSON.stringify([...new w.FormData(form)]);
      const recover = failWrites(w, 'studysprint.v1');
      submit(form);
      check(bucket + ' ' + operation + ' preserves draft and exposes write failure',
        form.closest('dialog').open && raw() === before && JSON.stringify([...new w.FormData(form)]) === inputs &&
        /storage/i.test(doc.getElementById(prefix + '-error').textContent));
      recover();
      submit(form);
      check(bucket + ' ' + operation + ' retries once', !form.closest('dialog').open &&
        JSON.parse(raw())[bucket].length === 1 && JSON.parse(raw())[bucket][0].subject === form.elements.subject.value);
    }
    const before = raw();
    let recover = failWrites(w, 'studysprint.v1');
    click(remove); click('#confirm-action');
    check(bucket + ' failed delete preserves record and undo state',
      raw() === before && doc.getElementById('undo-banner').hidden && /storage/i.test(doc.getElementById('toast').textContent));
    check(bucket + ' failed delete keeps confirmation available for retry', doc.getElementById('confirm-dialog').open);
    recover();
    click('#confirm-action');
    recover = failWrites(w, 'studysprint.v1');
    click('#undo-action');
    check(bucket + ' failed undo remains retryable', !doc.getElementById('undo-banner').hidden && !JSON.parse(raw())[bucket].length);
    recover(); click('#undo-action');
    check(bucket + ' undo retry restores one record', JSON.parse(raw())[bucket].length === 1);
  }
  click('#backup-now');
  w.location.hash = 'settings'; w.dispatchEvent(new w.Event('hashchange'));
  const history = w.StudyBackup.list().length, recover = failWrites(w, 'studysprint.backups.v1');
  click('[data-backup-delete]'); click('#confirm-action');
  check('failed snapshot deletion reports failure', w.StudyBackup.list().length === history &&
    /storage|could not/i.test(doc.getElementById('toast').textContent));
  recover();
  const before = raw(), allowWorkspace = failWrites(w, 'studysprint.v1');
  click('[data-goal]');
  const goal = doc.getElementById('goal-form');
  goal.elements.hours.value = '12';
  submit(goal);
  check('goal error retains editable hours', goal.closest('dialog').open &&
    goal.elements.hours.value === '12' && /storage/i.test(doc.getElementById('goal-error').textContent));
  click('[data-close="goal-dialog"]');
  const timer = doc.getElementById('timer-settings');
  timer.elements.focus.value = '45';
  submit(timer);
  check('timer configuration remains editable', timer.elements.focus.value === '45' &&
    /storage/i.test(doc.getElementById('timer-error').textContent));
  const plan = doc.getElementById('plan-form');
  plan.elements.budget.value = '45';
  submit(plan);
  check('plan generation retains budget on error', plan.elements.budget.value === '45' &&
    /storage/i.test(doc.getElementById('plan-error').textContent));
  const widget = doc.querySelector('[data-widget-visible]');
  widget.click();
  check('failed dashboard toggle reflects persisted setting', widget.checked);
  const status = doc.querySelector('[data-chapter-status]');
  const oldStatus = status.value;
  status.value = 'completed';
  status.dispatchEvent(new w.Event('change', { bubbles: true }));
  check('chapter selector reverts to saved status', status.value === oldStatus);
  click('#reveal-card'); click('[data-grade="good"]');
  check('failed grade keeps the answer and review count', doc.querySelector('[data-grade="good"]') &&
    doc.getElementById('review-summary').textContent.includes('0 reviewed'));
  for (const [name, button] of [['reset','#reset-button'], ['demo','#demo-button'], ['restore','[data-backup-restore]']]) {
    click(button); click('#confirm-action');
    check(name + ' reports failed workspace replacement', raw() === before &&
      /storage/i.test(doc.getElementById('toast').textContent));
    click('#confirm-dialog [data-close]');
  }
  check('failed preferences and actions preserve exact workspace', raw() === before);
  const imported = {...JSON.parse(before), version:5, goalHours:16};
  const fileInput = doc.getElementById('import-file');
  Object.defineProperty(fileInput, 'files', {value:[{size:1000, text:async () => JSON.stringify(imported)}]});
  await fileInput.onchange({target:fileInput});
  click('#confirm-action');
  check('failed import retains the original workspace and pending confirmation', raw() === before &&
    doc.getElementById('confirm-dialog').open && /storage/i.test(doc.getElementById('confirm-text').textContent));
  allowWorkspace();
  click('#confirm-action');
  check('pending import retries without selecting file again', JSON.parse(raw()).goalHours === 16 &&
    !doc.getElementById('confirm-dialog').open);
  click('[data-grade="good"]');
  check('grading retry schedules the card once', doc.getElementById('review-summary').textContent.includes('1 reviewed') &&
    JSON.parse(raw()).cards[0].level === 1);
  w.close();
}

async function checkPreferenceBackups() {
  for (const [name, prefs] of Object.entries({
    goal: {goalHours: 7}, layout: {layout: {compact:true, tourSeen:true}},
    timer: {timer:{mode:'focus',focus:40,rest:5,status:'idle',remaining:2400,end:0,logged:false}},
    plan: {dailyPlan:{date:'2026-12-01',budget:30,items:[]}}
  })) {
    const dom = await boot(JSON.stringify({entries:[],goalHours:10,...prefs}));
    const w = dom.window, doc = w.document, original = w.StudyStorage.read().data;
    const reset = () => { doc.getElementById('reset-button').click(); doc.getElementById('confirm-action').click(); };
    const recover = failWrites(w, 'studysprint.backups.v1');
    reset();
    check(name + '-only reset blocked on backup failure', doc.getElementById('confirm-dialog').open &&
      JSON.stringify(w.StudyStorage.read().data) === JSON.stringify(original));
    recover();
    if (doc.getElementById('confirm-dialog').open) doc.querySelector('#confirm-dialog [data-close]').click();
    reset();
    check(name + '-only reset saves a restorable preimage', w.StudyBackup.list().some(s =>
      JSON.stringify(w.StudyStorage.validate(s.data)) === JSON.stringify(original)) &&
      JSON.stringify(w.StudyStorage.read().data) === JSON.stringify(w.StudyStorage.defaults()));
    w.location.hash = 'settings'; w.dispatchEvent(new w.Event('hashchange'));
    doc.querySelector('[data-backup-restore]').click(); doc.getElementById('confirm-action').click();
    check(name + '-only preferences restored from history', JSON.stringify(w.StudyStorage.read().data) === JSON.stringify(original));
    w.close();
  }
}

async function checkScheduleReliability() {
  const dom = await boot(JSON.stringify({entries:[],goalHours:8, tasks:[{
    id:'legacy',title:'Read',subject:'Physics',date:'2026-12-01',priority:'normal',done:false
  }]}));
  const w = dom.window, doc = w.document, read = () => w.StudyStorage.read().data;
  const today = w.StudyCore.today();
  const legacy = read();
  check('old tasks migrate without enabling task alarms', legacy.tasks[0].startTime === '' && legacy.tasks[0].reminderOffsets.length === 0);
  const form = doc.getElementById('plan-form');
  const submit = () => form.dispatchEvent(new w.Event('submit',{bubbles:true,cancelable:true}));
  const raw = () => w.localStorage.getItem('studysprint.v1');
  const old = raw(), recover = failWrites(w,'studysprint.v1');
  submit();
  check('failed schedule generation preserves original workspace', raw() === old && /storage/i.test(doc.getElementById('plan-error').textContent));
  recover(); submit();
  const block = read().dailyPlan.items.find(x=>x.source==='task');
  check('schedule retry saves one linked task block', read().dailyPlan.date===today && block.ref==='legacy' && read().dailyPlan.items.filter(x=>x.source==='task').length===1);
  const beforeLock=raw(), retryLock=failWrites(w,'studysprint.v1');
  doc.querySelector('#plan-list [data-plan-lock]').click();
  check('failed lock leaves persisted block editable', raw()===beforeLock && !!doc.querySelector('#plan-list [data-plan-time]'));
  retryLock(); doc.querySelector('#plan-list [data-plan-lock]').click();
  const snapshot=read();
  check('locked schedule round-trips through the JSON validator',
    JSON.stringify(w.StudyStorage.validate(JSON.parse(JSON.stringify({version:5,...snapshot}))).dailyPlan)===JSON.stringify(snapshot.dailyPlan) &&
    snapshot.dailyPlan.items.find(x=>x.id===block.id).locked===true);
  doc.getElementById('reset-button').click(); doc.getElementById('confirm-action').click();
  w.location.hash='settings'; w.dispatchEvent(new w.Event('hashchange'));
  doc.querySelector('[data-backup-restore]').click(); doc.getElementById('confirm-action').click();
  check('restore recovers exact schedule and its linked source task', JSON.stringify(read())===JSON.stringify(snapshot));
  w.close();
}
