/* Event handlers and app state. No backend or account. */
(function () {
  'use strict';const C=window.StudyCore,S=window.StudyStorage,R=window.StudyRender,P=window.StudyPlusCore,X=window.StudyPlus,E=window.StudyExperience,I=window.StudyIntelligence,T=window.StudyToolkit,Bk=window.StudyBackup,Rp=window.StudyReport,PW=window.StudyPWA,$=id=>document.getElementById(id);
  const initial=S.read();let state=initial.data,editId=null,confirmAction=null,toastTimer,sessionAfter=null;
  const sections = {
    today: {overview:'Overview', daily:'Daily plan'},
    planner: {planner:'Tasks', exams:'Exams', calendar:'Calendar', timetable:'Timetable'},
    study: {sessions:'Sessions', focus:'Focus room', syllabus:'Syllabus'},
    revision: {revision:'Review queue', flashcards:'Flashcards'},
    progress: {analytics:'Analytics', insights:'Insights', reports:'Reports'},
    toolkit: {toolkit:'Toolkit'}, settings: {settings:'Settings'}, help: {help:'Help'}
  };
  const aliases = {today:'overview', study:'sessions', progress:'analytics'};
  const sharedViews = {calendar:'planner', exams:'planner', timetable:'toolkit'};
  const routeLinks = Object.values(sections).flatMap(section => Object.entries(section));
  function toast(message){clearTimeout(toastTimer);$('toast').textContent=message;$('toast').hidden=false;toastTimer=setTimeout(()=>$('toast').hidden=true,4500);}
  function render(){R.render(state);X.render(state);E.render(state);T.render(state);Bk.render(state);Rp.render(state);window.StudyReminders?.sync();}
  // A failed write throws to the originating form or action before any success effects.
  function commit(next){
    const validated = S.validate(T.normalise(next));
    S.write(validated);
    Bk.capture(state);
    state = validated;
    render();
  }
  function remove(bucket,id){const record=state[bucket].find(x=>x.id===id);if(!record)return;commit({...state,[bucket]:state[bucket].filter(x=>x.id!==id)});E.offerUndo(bucket,record);}
  function replace(next){commit(next);E.clearUndo();}
  function attempt(fn){try{fn();return true;}catch(e){toast(e.message||'Something went wrong.');return false;}}
  function exportJson(){const blob=new Blob([JSON.stringify({version:5,...state},null,2)],{type:'application/json'});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download=`studysprint-${C.today()}.json`;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);toast('Export created.');}
  function protect(note,action){Bk.protect(state,note,action);}
  function navigate(){
    const hash = location.hash.slice(1);
    if (hash === 'main') { $('main').focus(); return; }
    const requested = Object.hasOwn(aliases, hash) ? aliases[hash] : hash;
    const section = Object.keys(sections).find(key => Object.hasOwn(sections[key], requested)) || 'today';
    const tabs = sections[section];
    const route = Object.hasOwn(tabs, requested) ? requested : 'overview';
    const page = sharedViews[route] || route;
    document.querySelectorAll('.page').forEach(view => { view.hidden = view.id !== page; });
    document.querySelectorAll('[data-nav]').forEach(link => {
      if (link.dataset.nav === section) link.setAttribute('aria-current','page');
      else link.removeAttribute('aria-current');
    });
    const bar = $('section-tabs');
    if (bar.dataset.section !== section) {
      bar.dataset.section = section;
      bar.innerHTML = Object.entries(tabs).map(([key,label]) => `<a href="#${key}">${label}</a>`).join('');
    }
    bar.hidden = Object.keys(tabs).length === 1;
    for (const link of bar.children) {
      if (link.hash === '#' + route) link.setAttribute('aria-current','page');
      else link.removeAttribute('aria-current');
    }
    if (route === 'overview' && $('planner').dataset.tab !== route) {
      document.querySelectorAll('#overview .fill').forEach(fill => fill.classList.add('grow'));
    }
    $('planner').dataset.tab = route;
    T.onNavigate(page);
    $('toolkit-title').textContent = route === 'timetable' ? 'Weekly timetable' : 'Toolkit';
    if (route === 'timetable') T.selectTab('timetable');
    else if (page === 'toolkit' && $('tool-tabs').querySelector('[data-tool-tab="timetable"][aria-pressed="true"]')) T.selectTab('note');
    if (page === 'reports') Rp.render(state);
    if (page === 'settings') Bk.render(state);
    const destination = document.querySelector(`[data-nav="${section}"]`).textContent.trim();
    $('crumb').textContent = destination;
    document.title = (bar.hidden ? destination : destination + ' / ' + tabs[route]) + ' — StudySprint+';
    window.scrollTo(0,0);
  }
  function applyTheme(theme){document.documentElement.dataset.theme=theme;$('theme-select').value=theme;const button=$('theme-toggle');button.innerHTML=`<i data-icon="${['dark','midnight'].includes(theme)?'sun':'moon'}"></i>`;button.setAttribute('aria-label',`Switch to ${['dark','midnight'].includes(theme)?'light':'dark'} theme`);window.paintIcons(button);E.paintThemes(theme);}
  function setTheme(theme){applyTheme(theme);if(!S.saveTheme(theme))toast('Theme changed for this visit; browser storage is unavailable.');}
  function openSession(id=null,prefill=null,after=null){sessionAfter=after;const form=$('session-form');form.reset();editId=id;$('session-error').textContent='';$('entry-date').max=C.today();$('entry-date').value=C.today();$('session-dialog-title').textContent=id?'Edit session':'Log a session';if(id){const e=state.entries.find(x=>x.id===id);if(!e)return;for(const k of ['date','subject','topic','minutes','confidence'])form.elements[k].value=String(e[k]);}if(prefill)for(const [k,v] of Object.entries(prefill))if(form.elements[k])form.elements[k].value=String(v);$('session-dialog').showModal();}
  function openGoal(){const form=$('goal-form');form.elements.hours.value=state.goalHours;$('goal-error').textContent='';$('goal-dialog').showModal();}
  function confirm(title,text,action,label='Confirm',danger=false){$('confirm-title').textContent=title;$('confirm-text').textContent=text;$('confirm-action').textContent=label;$('confirm-action').className=`btn ${danger?'danger':'primary'}`;confirmAction=action;if(!$('confirm-dialog').open)$('confirm-dialog').showModal();}
  function loadDemo(){const load=()=>protect('Before sample data',()=>{const entries=C.sampleEntries();replace({...state,entries,...P.demo(),chapters:I.demo(),dailyPlan:null,...T.demo()});document.getElementById('tour-dismiss')?.click();toast('Fictional sample workspace loaded.');});if(Bk.hasContent(state))confirm('Replace your workspace with samples?' ,'This replaces sessions, tasks, exams, cards, chapters, daily plan, toolkit and timer with fictional samples. Your weekly goal stays the same.',load,'Load samples');else attempt(load);}
  function clearFilters(){for(const id of ['search','subject-filter','from-filter','to-filter'])$(id).value='';R.history(state);}
  document.addEventListener('click',event=>{const button=event.target.closest('button');if(!button)return;if(button.hasAttribute('data-add'))openSession();else if(button.hasAttribute('data-goal'))openGoal();else if(button.dataset.edit)openSession(button.dataset.edit);else if(button.dataset.delete){const id=button.dataset.delete;const e=state.entries.find(x=>x.id===id);if(e)confirm('Delete session?',`Remove “${e.topic}” from your study history?`,()=>{remove("entries",id);toast('Session deleted.');},'Delete',true);}else if(button.dataset.close)$(button.dataset.close).close();else if(button.hasAttribute('data-demo')||button.id==='demo-button')loadDemo();});
  $('session-form').addEventListener('submit',event=>{event.preventDefault();try{const raw=Object.fromEntries(new FormData(event.target));const e=C.validateSession(raw);const previous=state.entries.find(x=>x.id===editId);const canonical=state.entries.find(x=>x.id!==editId&&C.subjectKey(x.subject)===C.subjectKey(e.subject));if(canonical)e.subject=canonical.subject;const id=previous?.id||(globalThis.crypto?.randomUUID?.()||`${Date.now()}-${Math.random().toString(36).slice(2)}`);const next={...previous,...e,id,createdAt:previous?.createdAt||Date.now()};const base={...state,entries:previous?state.entries.map(x=>x.id===id?next:x):[...state.entries,next]};commit(sessionAfter?sessionAfter(base):base);$('session-dialog').close();toast(previous?'Session updated.':'Session saved.');}catch(e){$('session-error').textContent=e.message;}});
  $('goal-form').addEventListener('submit',event=>{event.preventDefault();try{const goalHours=C.validateGoal(event.target.elements.hours.value);commit({...state,goalHours});$('goal-dialog').close();toast('Weekly goal updated.');}catch(e){$('goal-error').textContent=e.message;}});
  const confirmDialog = $('confirm-dialog');
  $('confirm-action').addEventListener('click', () => {
    const action = confirmAction;
    if (!action) return;
    try {
      action();
      // A failed safety backup replaces the confirmation with an export option.
      if (confirmAction === action) {
        confirmAction = null;
        confirmDialog.close();
      }
    } catch (error) {
      $('confirm-text').textContent = error.message;
      toast(error.message);
    }
  });
  confirmDialog.addEventListener('close', () => { if (!confirmDialog.open) confirmAction = null; });
  $('reset-button').addEventListener('click',()=>confirm('Reset workspace?','All study and toolkit records will be removed. Your goal, layout and timer reset; theme stays unchanged. A backup snapshot is kept first.',()=>protect('Before reset',()=>{replace(S.defaults());clearFilters();toast('Workspace reset.');}),'Reset',true));
  $('export-button').addEventListener('click',exportJson);
  $('theme-toggle').addEventListener('click',()=>setTheme(['dark','midnight'].includes(document.documentElement.dataset.theme)?'light':'dark'));$('theme-select').addEventListener('change',e=>setTheme(e.target.value));
  for(const id of ['search','subject-filter','from-filter','to-filter'])$(id).addEventListener(id==='search'?'input':'change',()=>R.history(state));$('clear-filters').addEventListener('click',clearFilters);
  window.addEventListener('hashchange',navigate);
  let lastDate=C.today();function updateDate(){const now=C.today();$('today-date').textContent=R.fmtDate(now,{weekday:'long',month:'long',day:'numeric'});$('today-label').textContent=R.fmtDate(now,{weekday:'short',month:'short',day:'numeric'});if(now!==lastDate){lastDate=now;render();}}
  window.addEventListener('focus',updateDate);setInterval(updateDate,60000);
  window.addEventListener('storage',e=>{if(e.key==='studysprint.v1'||e.key===null){const result=S.read();if(!result.warning){state=result.data;E.clearUndo();render();}else toast(result.warning);}if(e.key==='studysprint.theme'||e.key===null)applyTheme(S.theme());});
  document.querySelector('.skip').addEventListener('click', event => {event.preventDefault(); $('main').focus();});
  const autoHide = $('auto-hide');
  const sidebar = $('workspace-sidebar');
  const reveal = $('sidebar-show');
  function showSidebar(open) {
    sidebar.classList.toggle('is-open', open);
    reveal.setAttribute('aria-expanded', String(open));
  }
  reveal.onclick = () => {
    const open = !sidebar.classList.contains('is-open');
    showSidebar(open);
    if (open) (sidebar.querySelector('[aria-current]') || sidebar.querySelector('.nav-link')).focus({preventScroll:true});
  };
  sidebar.addEventListener('click', event => {
    if (event.target.closest('a')) showSidebar(false);
  });
  sidebar.addEventListener('pointerleave', () => sidebar.classList.remove('dismissed'));
  document.addEventListener('pointerdown', event => {
    if (!sidebar.contains(event.target) && !reveal.contains(event.target)) showSidebar(false);
  });
  document.addEventListener('focusin', event => {
    if (!sidebar.contains(event.target) && event.target !== reveal) showSidebar(false);
  });
  document.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || !reveal.getClientRects().length || document.querySelector('dialog[open]')) return;
    if (!sidebar.matches(':hover, :focus-within, .is-open')) return;
    showSidebar(false);
    if (sidebar.matches(':hover')) sidebar.classList.add('dismissed');
    reveal.focus({preventScroll:true});
  });
  function syncAutoHide() {
    showSidebar(false);
    sidebar.classList.remove('dismissed');
    const enabled = document.documentElement.classList.contains('auto-hide');
    autoHide.setAttribute('aria-pressed', String(enabled));
    autoHide.title = enabled ? 'Pin sidebar' : 'Unpin and auto-hide sidebar';
    autoHide.setAttribute('aria-label', autoHide.title);
  }
  syncAutoHide();
  autoHide.onclick = () => {
    const enabled = document.documentElement.classList.toggle('auto-hide');
    syncAutoHide();
    try {
      localStorage.setItem('studysprint.sidebar.autoHide', enabled ? '1' : '0');
    } catch {
      toast('Sidebar preference applies only until reload.');
      return;
    }
    if (enabled) toast('Move to the left edge to show the sidebar.');
  };

  const bridge={routeLinks,getState:()=>state,commit,replace,remove,toast,confirm,openSession,openGoal,attempt,setTheme,loadDemo,exportJson,protect};X.init(bridge);E.init(bridge);T.init(bridge);Bk.init(bridge);Rp.init(bridge);PW.init(bridge);window.StudyReminders?.init(bridge);applyTheme(S.theme());updateDate();render();navigate();window.StudyTour.init({navigate, legacySeen:state.layout.tourSeen, loadDemo});if(initial.warning)toast(initial.warning);
})();
