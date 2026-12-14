/* Guided steps point to the same views and controls used during ordinary study. */
(function () {
  'use strict';
  const $ = id => document.getElementById(id);
  const groups = {
    Today: [
      ['overview', '#stats', 'Welcome to StudySprint+', 'Start here to see your study time, weekly goal and confidence. This walkthrough uses your workspace. You can skip it or press Escape to pause.'],
      ['daily', '#plan-form', 'Your daily budget', 'Choose a time window and breaks. The planner ranks tasks, revisions and chapters around timetable commitments. Edit a free block, lock its time or opt into a reminder.']
    ],
    Planner: [
      ['calendar', '#cal-next', 'Explore the calendar', 'Try the next-month arrow. It changes the month on screen and leaves your tasks and exams untouched.', true],
      ['planner', '#task-filter', 'Filter your tasks', 'Try switching between open, completed and all tasks.', true]
    ],
    Study: [
      ['sessions', '#search', 'Find a study session', 'Try typing a subject or topic. The history list filters as you type.', true],
      ['focus', '#timer-display', 'Focus room', 'Check the time remaining here. You control when the timer starts and when a finished session is logged.']
    ],
    Revision: [
      ['revision', '#revision-filter', 'Explore your review queue', 'Use the filter to narrow the list of topics. Review dates come from your logged confidence.', true],
      ['flashcards', '#card-search', 'Find a flashcard', 'Search your card library without changing review dates.', true]
    ],
    Progress: [
      ['analytics', '#analytics-range', 'Compare study periods', 'Try a different time range to see how your study totals change.', true],
      ['reports', '#report-body .report-head', 'Read your report', 'Your academic report brings study time, confidence and upcoming exams together for printing.']
    ],
    Toolkit: [
      ['toolkit', '#tool-tabs', 'Your study toolkit', 'Find notes, formulas, mistakes, resources, timetable, subjects and the marks calculator here.'],
      ['toolkit', '#tool-search', 'Find a toolkit record', 'Try a keyword to filter the current library.', true]
    ],
    Settings: [
      ['settings', '#backup-meta', 'Keep a recovery copy', 'Settings lists local recovery snapshots here. Export JSON when you need a copy outside this browser.'],
      ['settings', '#theme-select', 'Appearance', 'The appearance selector offers seven themes. Your choice is stored on this device.'],
      ['settings', '#reminder-bell', 'Reminders', 'Task-linked blocks use the calendar task’s reminders. Other study blocks have an optional reminder in the timeline. Use the bell to review due alerts, snooze, or enable browser notifications. Alarms work while this app is open.']
    ]
  };
  const tracks = {Workspace:Object.values(groups).map(steps => steps[0]), ...groups};
  const key = 'studysprint.walkthrough.v1';
  const dialog = $('tour-dialog'), ring = $('tour-ring');
  let records = {}, active = null, target = null, navigate, origin, opener, frame, deepLink = '';
  let disabled = [], previousValue, observer;
  const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));

  function save(status) {
    records[active.name] = {step:active.step, status};
    try { localStorage.setItem(key, JSON.stringify(records)); $('tour-storage').hidden = true; }
    catch { $('tour-storage').hidden = false; }
  }
  function controls() {
    const record = records.Workspace;
    const unfinished = record && ['paused','active','skipped'].includes(record.status);
    $('tour-resume').hidden = !unfinished;
    $('welcome-strip').hidden = !!record && record.status !== 'paused' && record.status !== 'active';
    $('tour-open').hidden = !unfinished;
    $('welcome-fresh').hidden = unfinished;
    $('welcome-strip').querySelector('strong').textContent = unfinished ? 'Continue your walkthrough' : 'Welcome to StudySprint+';
    $('welcome-strip').querySelector('p').textContent = unfinished
      ? 'Pick up where you left off, or dismiss this introduction and resume from Help.'
      : 'Try fictional CBSE Class 9 records, or start fresh with an optional interactive tutorial.';
    $('tour-open').textContent = unfinished ? 'Resume walkthrough' : 'Take tour';
    for (const button of $('page-tours').children) {
      const status = records[button.dataset.guide]?.status;
      button.textContent = (status === 'paused' || status === 'active' ? 'Resume ' : '') + button.dataset.guide;
    }
  }
  function route(hash) {
    history.replaceState(history.state, '', location.pathname + location.search + hash);
    navigate();
  }
  function unlock() {
    observer?.disconnect();
    for (const el of disabled) el.inert = false;
    disabled = [];
    if (target && previousValue !== undefined && target.value !== previousValue) {
      target.value = previousValue;
      target.dispatchEvent(new Event(target.tagName === 'SELECT' ? 'change' : 'input', {bubbles:true}));
    }
    target = null;
    previousValue = undefined;
  }
  // Leave only the tooltip and the explicitly safe practice control interactive.
  function isolate(node, allowed) {
    for (const el of node.children) {
      if (allowed.includes(el) || el.tagName === 'SCRIPT' || el.inert) continue;
      if (allowed.some(child => el.contains(child))) isolate(el, allowed);
      else { el.inert = true; disabled.push(el); }
    }
  }
  function position() {
    if (!active) return;
    const view = window.visualViewport;
    const left = view?.offsetLeft || 0, top = view?.offsetTop || 0;
    const width = view?.width || innerWidth, height = view?.height || innerHeight;
    dialog.style.maxHeight = Math.max(1, height-16)+'px';
    dialog.style.maxWidth = Math.max(1, width-16)+'px';
    dialog.style.overflowY = dialog.scrollHeight > height-16 ? 'auto' : '';
    const box = target?.getBoundingClientRect();
    const visible = box && box.width && box.height && box.bottom > top && box.top < top + height;
    ring.hidden = !visible;
    dialog.dataset.side = '';
    let x = left + (width-dialog.offsetWidth)/2, y = top + (height-dialog.offsetHeight)/2;
    if (visible) {
      Object.assign(ring.style,{left:box.left-4+'px',top:box.top-4+'px',width:box.width+8+'px',height:box.height+8+'px'});
      const center = box.left + box.width/2;
      x = clamp(center-dialog.offsetWidth/2,left+8,left+width-dialog.offsetWidth-8);
      const below = top+height-box.bottom, above = box.top-top;
      const side = below >= dialog.offsetHeight+26 || below >= above ? 'below' : 'above';
      y = side === 'below' ? box.bottom+18 : box.top-dialog.offsetHeight-18;
      dialog.dataset.side = side;
      dialog.style.setProperty('--arrow-x', clamp(center-x,16,dialog.offsetWidth-16)+'px');
    }
    dialog.style.left = x+'px';
    dialog.style.top = clamp(y,top+8,top+height-dialog.offsetHeight-8)+'px';
  }
  function queuePosition() { cancelAnimationFrame(frame); frame=requestAnimationFrame(position); }
  function draw() {
    unlock();
    document.documentElement.classList.add('tour-active');
    $('welcome-strip').hidden = true;
    const steps = tracks[active.name];
    const [page, selector, title, copy, practice] = steps[active.step];
    route('#'+page);
    const found = document.querySelector(selector);
    document.querySelector('.sidebar').classList.toggle('tour-reveal', !!found?.closest('.sidebar'));
    target = found?.getClientRects().length ? found : null;
    if (target && practice && 'value' in target) previousValue = target.value;
    $('tour-step').textContent = active.name+' walkthrough · '+(active.step+1)+' of '+steps.length;
    $('tour-title').textContent = title;
    $('tour-copy').textContent = copy + (target ? '' : ' This control is hidden in the current layout. You can continue.');
    $('tour-back').disabled = active.step === 0;
    $('tour-next').textContent = active.step+1 === steps.length ? 'Finish' : 'Next';
    dialog.open = true;
    target?.scrollIntoView({block:'center',inline:'nearest',behavior:'instant'});
    isolate(document.body, practice && target ? [dialog, ring, target] : [dialog, ring]);
    if (observer) { observer.observe(dialog); if (target) observer.observe(target); }
    save('active');
    position();
    $('tour-title').focus({preventScroll:true});
  }
  function start(name='Workspace', resume=false) {
    if (active) return;
    origin = (deepLink && name==='Workspace' && !records.Workspace && !resume) ? deepLink : location.hash;
    deepLink = '';
    opener = document.activeElement;
    active = {name,step:resume ? records[name]?.step || 0 : 0};
    draw();
  }
  function close(status) {
    save(status);
    active = null;
    unlock();
    document.querySelector('.sidebar').classList.remove('tour-reveal');
    document.documentElement.classList.remove('tour-active');
    ring.hidden = true;
    dialog.open = false;
    route(origin);
    controls();
    (opener?.getClientRects().length && opener !== document.body ? opener : $('main')).focus({preventScroll:true});
  }
  function init(options) {
    navigate = options.navigate;
    const entryHash = location.hash;
    try {
      const raw = JSON.parse(localStorage.getItem(key) || '{}');
      for (const [name, steps] of Object.entries(tracks)) {
        const r = raw?.[name];
        if (r && ['active','paused','skipped','completed'].includes(r.status) && Number.isInteger(r.step) && r.step >= 0 && r.step < steps.length) records[name] = r;
      }
    } catch { /* Storage can be unavailable on first launch. */ }
    if (!records.Workspace && options.legacySeen) {
      records.Workspace = {status:'completed',step:0};
      try { localStorage.setItem(key, JSON.stringify(records)); } catch { /* Honor the legacy preference in memory. */ }
    }
    if (window.ResizeObserver) observer = new ResizeObserver(queuePosition);
    for (const name of Object.keys(groups)) {
      const button = document.createElement('button');
      button.className = 'btn secondary'; button.dataset.guide = name;
      button.onclick = () => start(name, ['active','paused'].includes(records[name]?.status));
      $('page-tours').append(button);
    }
    document.querySelectorAll('[data-tour]').forEach(button => button.onclick = () => start());
    $('tour-open').onclick = $('tour-resume').onclick = () => start('Workspace', true);
    $('tour-dismiss').onclick = () => { active={name:'Workspace',step:records.Workspace?.step || 0}; save('skipped'); active=null; controls(); };
    $('welcome-fresh').onclick = () => start();
    $('welcome-sample').onclick = options.loadDemo;
    $('tour-pause').onclick = () => close('paused');
    $('tour-skip').onclick = () => close('skipped');
    $('tour-back').onclick = () => { active.step--; draw(); };
    $('tour-next').onclick = () => {
      if (active.step+1 === tracks[active.name].length) close('completed');
      else { active.step++; draw(); }
    };
    document.addEventListener('keydown', e => {
      if (!active) return;
      if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); close('paused'); }
      else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase()==='k') { e.preventDefault(); e.stopImmediatePropagation(); }
      else if (e.key === 'Tab') {
        const items = [...dialog.querySelectorAll('button:not(:disabled)')];
        if (target && tracks[active.name][active.step][4]) items.unshift(target);
        const index = items.indexOf(document.activeElement);
        e.preventDefault();
        const next = index < 0 ? (e.shiftKey ? items.length-1 : 0) : (index + (e.shiftKey ? -1 : 1) + items.length) % items.length;
        items[next].focus();
      }
    }, true);
    document.addEventListener('submit', e => { if (active) { e.preventDefault(); e.stopImmediatePropagation(); } },true);
    for (const event of ['resize','scroll']) {
      window.addEventListener(event, () => { if (active) queuePosition(); },true);
      window.visualViewport?.addEventListener(event, () => { if (active) queuePosition(); });
    }
    window.addEventListener('hashchange', () => { if (active) {origin=location.hash; close('paused');} });
    deepLink = (!records.Workspace && entryHash && entryHash !== '#overview') ? entryHash : '';
    controls();
    if (!records.Workspace) route('#overview');
  }
  window.StudyTour = {init};
})();
