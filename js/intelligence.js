/* Pure planning rules. No external AI, network, or personal data. */
(function(root){
'use strict';const node=typeof module!=='undefined'&&module.exports,C=node?require('./core.js'):root.StudyCore,P=node?require('./plus-core.js'):root.StudyPlusCore;
const themes=['light','dark','midnight','mocha','ocean','paper','rosewood'];
const widgets=['stats','daily','charts','goal','shortcuts','recent'];
const statuses=['unstarted','learning','completed'];
const key=(s,t)=>JSON.stringify([C.subjectKey(s),C.subjectKey(t)]);
function text(v,max){const s=C.tidy(v);if(!s||s.length>max)throw Error(`Enter text of 1–${max} characters.`);return s;}
function integer(v,min,max){const n=Number(v);if(v===''||!Number.isInteger(n)||n<min||n>max)throw Error(`Enter a whole number from ${min} to ${max}.`);return n;}
function chapter(r){if(!statuses.includes(r.status))throw Error('Choose a chapter status.');return {subject:text(r.subject,40),topic:text(r.topic,100),status:r.status};}
function uniqueChapters(raw){const list=P.records(raw,chapter),seen=new Set();for(const x of list){const k=key(x.subject,x.topic);if(seen.has(k))throw Error('This chapter already exists.');seen.add(k);}return list;}
function layout(raw){const r=raw||{};const order=Array.isArray(r.order)?[...new Set(r.order.filter(x=>widgets.includes(x)))]:[];return {order:[...order,...widgets.filter(x=>!order.includes(x))],hidden:Array.isArray(r.hidden)?[...new Set(r.hidden.filter(x=>widgets.includes(x)))]:[],compact:r.compact===true,tourSeen:r.tourSeen===true};}
function planItem(r){
  const timed=r.start!=null||r.end!=null;
  const base={subject:text(r.subject,40),topic:text(r.topic,100),minutes:integer(r.minutes,timed?0:5,timed?1439:240),reason:text(r.reason,160),source:['task','revision','chapter','break','fixed','timetable'].includes(r.source)?r.source:'chapter',ref:text(r.ref||r.id||'plan-item',120),done:r.done===true};
  if(timed){base.start=timeStr(r.start);base.end=timeStr(r.end);if(mins(base.end)<=mins(base.start))throw Error('Plan item end must be after start.');base.minutes=mins(base.end)-mins(base.start);} 
  if(r.locked===true)base.locked=true;
  if(r.logged===true)base.logged=true;
  if(r.reminderOffsetMin!=null && r.reminderOffsetMin!=='') base.reminderOffsetMin=integer(r.reminderOffsetMin,0,240);
  if(r.kind)base.kind=['study','break','fixed'].includes(r.kind)?r.kind:base.kind;
  return base;
}
function timeStr(v){const s=C.tidy(v||'');if(!/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(s))throw Error('Choose a valid plan time.');return s;}
function mins(t){const p=timeStr(t).split(':').map(Number);return p[0]*60+p[1];}
function hm(m){m=Math.max(0,Math.min(1439,Math.round(m)));return String(Math.floor(m/60)).padStart(2,'0')+':'+String(m%60).padStart(2,'0');}
function validatePlan(raw){if(raw==null)return null;if(!C.validDate(raw.date))throw Error('Invalid plan date.');const budget=integer(raw.budget,0,720),items=P.records(raw.items??[],planItem,256);
  const total=items.filter(x=>!x.locked&&x.kind!=='fixed'&&x.kind!=='break'&&x.source!=='break').reduce((n,x)=>n+x.minutes,0);
  if(total>budget)throw Error('Plan exceeds available time.');
  const plan={date:raw.date,budget,items};
  if(Array.isArray(raw.unscheduled)) plan.unscheduled=raw.unscheduled.map(x=>({subject:text(x.subject,40),topic:text(x.topic,100),minutes:integer(x.minutes,1,240),reason:text(x.reason,160),source:['task','revision','chapter'].includes(x.source)?x.source:'chapter',ref:text(x.ref||x.id||'unscheduled',120)}));
  if(typeof raw.startTime==='string'&&raw.startTime)plan.startTime=timeStr(raw.startTime);
  if(typeof raw.endTime==='string'&&raw.endTime)plan.endTime=timeStr(raw.endTime);
  if(raw.breakMinutes!=null)plan.breakMinutes=integer(raw.breakMinutes,0,60);
  if(typeof raw.subject==='string')plan.subject=C.tidy(raw.subject).slice(0,40);
  if(typeof raw.mode==='string'&&['today','tomorrow'].includes(raw.mode))plan.mode=raw.mode;
  if(Array.isArray(raw.conflicts)) plan.conflicts=raw.conflicts.map(c=>({a:text(c.a,256),b:text(c.b,256)}));
  return plan;
}
const defaults=()=>({chapters:[],dailyPlan:null,layout:layout()});
function validate(r){return {chapters:uniqueChapters(r.chapters??[]),dailyPlan:validatePlan(r.dailyPlan??null),layout:layout(r.layout)};}
function mastery(s,now=C.today()) {const latest=new Map(P.revision(s.entries,now).map(r=>[key(r.subject,r.topic),r]));return s.chapters.map(c=>({...c,confidence:latest.get(key(c.subject,c.topic))?.confidence??null,lastDate:latest.get(key(c.subject,c.topic))?.date??null}));}
function upcoming(s,subject,now){return s.exams.filter(e=>C.subjectKey(e.subject)===C.subjectKey(subject)&&e.date>=now).sort((a,b)=>a.date.localeCompare(b.date))[0];}
function candidates(s,now=C.today(),subject=''){
 const list=[],seen=new Set(),match=x=>!subject||C.subjectKey(x)===C.subjectKey(subject);
 function add(x){if(!match(x.subject))return;const exam=upcoming(s,x.subject,now),gap=exam?C.dayGap(now,exam.date):Infinity;const bonus=gap<=7?Math.max(0,24-gap*3):0;list.push({...x,score:x.score+bonus,reason:x.reason+(gap<=7?` · Exam in ${gap}d`:'')});}
 for(const t of s.tasks){if(t.done||t.date>now)continue;
 const repeats=t.recurrence && t.recurrence!=='none';
 if(repeats && !(node?require('./reminder-core.js'):root.StudyReminderCore).occursOn(t,now))continue;add({subject:t.subject,topic:t.title,source:'task',ref:t.id,score:60+({high:20,normal:10,low:0}[t.priority])+(repeats?0:Math.min(10,C.dayGap(t.date,now))),minutes:25,reason:!repeats&&t.date<now?'Past-due task':`${t.priority[0].toUpperCase()+t.priority.slice(1)} priority task`});}
 for(const r of P.revision(s.entries,now)){if(r.overdue<0&&r.confidence>=3)continue;add({subject:r.subject,topic:r.topic,source:'revision',ref:r.id,score:45+(5-r.confidence)*9+Math.min(20,Math.max(0,r.overdue)),minutes:20,reason:r.overdue>=0?`Revision due${r.overdue?' · '+r.overdue+'d overdue':''}`:'Low confidence'});}
 for(const c of mastery(s,now)){if(c.status==='completed')continue;add({subject:c.subject,topic:c.topic,source:'chapter',ref:c.id,score:30+(c.status==='unstarted'?10:5)+(c.confidence===null?0:(5-c.confidence)*4),minutes:30,reason:c.status==='unstarted'?'Unstarted chapter':'Chapter in progress'});}
 return list.sort((a,b)=>b.score-a.score||a.subject.localeCompare(b.subject)||a.topic.localeCompare(b.topic)).filter(x=>{const k=key(x.subject,x.topic);if(seen.has(k))return false;seen.add(k);return true;});
}
function buildPlan(s,budget,now=C.today(),subject=''){budget=integer(budget,0,180);let left=budget;const items=[];for(const x of candidates(s,now,subject)){if(left<5)break;const minutes=Math.min(left,x.minutes);items.push({id:`plan-${items.length}-${x.source}`,subject:x.subject,topic:x.topic,minutes,reason:x.reason,source:x.source,ref:x.ref,done:false});left-=minutes;}return {date:now,budget,items};}

function overlaps(aStart,aEnd,bStart,bEnd){return aStart < bEnd && bStart < aEnd;}
function clamp(n,min,max){return Math.max(min,Math.min(max,n));}
function dayName(dateStr){return ['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'][new Date(dateStr+'T12:00:00').getDay()];}
function fixedBlocks(state,dateStr){
  const day=dayName(dateStr);const out=[];
  for(const r of (state.toolRecords||[])){
    if(!r||r.kind!=='timetable'||r.day!==day)continue;
    try{const start=mins(r.start),end=mins(r.end);if(end<=start)continue;out.push({id:'fixed-tt-'+r.id,subject:r.subject||'Timetable',topic:r.title||'Commitment',minutes:end-start,reason:'Fixed timetable commitment',source:'timetable',ref:r.id,done:false,start:hm(start),end:hm(end),locked:true,kind:'fixed'});}catch{}
  }
  return out.sort((a,b)=>mins(a.start)-mins(b.start));
}
function busyIntervals(fixed){const out=fixed.map(x=>({start:mins(x.start),end:mins(x.end)})).sort((a,b)=>a.start-b.start);const merged=[];for(const it of out){const last=merged[merged.length-1];if(last&&it.start<=last.end)last.end=Math.max(last.end,it.end);else merged.push({...it});}return merged;}
function buildSchedule(state,options={}){
  const now=C.today();
  const dayOpt=options.day==='tomorrow'?'tomorrow':'today';
  const date=options.date|| (dayOpt==='tomorrow'?C.shift(now,1):now);
  const budget=integer(options.budget??60,0,720);
  const startTime=timeStr(options.startTime||'16:00');
  const breakMinutes=integer(options.breakMinutes??5,0,60);
  const subject=typeof options.subject==='string'?options.subject:'';
  const prev=(state.dailyPlan&&state.dailyPlan.date===date)?state.dailyPlan:null;
  const prevById=new Map(((prev&&prev.items)||[]).map(it=>[it.id,it]));
  const lockedIds=new Set((options.lockedIds||[]).filter(Boolean));
  const windowStart=mins(startTime); const windowEnd=Math.min(1439,windowStart+budget);
  const fixed=fixedBlocks(state,date).filter(x=>overlaps(mins(x.start),mins(x.end),windowStart,windowEnd));
  // preserve locked study items from previous plan
  const locked=[]; if(prev){ for(const it of (prev.items||[])){ if(it.kind==="fixed" || it.source==="timetable") continue; if(!it.locked && !lockedIds.has(it.id)) continue; if(!it.start||!it.end) continue; try{ const s=mins(it.start),e=mins(it.end); if(e<=s) continue; locked.push({...it,start:hm(s),end:hm(e),locked:true,kind:it.kind||'study'});}catch{} } }
  // collect busy
  const busy=busyIntervals([...fixed,...locked]);
  // build free gaps inside window
  const gaps=[]; let cursor=windowStart;
  for(const b of busy){ if(b.end<=windowStart||b.start>=windowEnd) continue; const bs=clamp(b.start,windowStart,windowEnd); const be=clamp(b.end,windowStart,windowEnd); if(bs>cursor) gaps.push({start:cursor,end:bs}); cursor=Math.max(cursor,be); }
  if(cursor<windowEnd) gaps.push({start:cursor,end:windowEnd});
  // rank candidates
  const cand=candidates(state,date,subject).filter(x=>!locked.some(l=>l.ref===x.ref && l.source===x.source));
  // avoid duplicating fixed/locked subjects/topics? keep unique by ref+source
  const used=new Set(locked.map(l=>l.source+':'+l.ref));
  const items=[]; const unscheduled=[]; let gapIndex=0; let gapCursor=gaps.length?gaps[0].start:windowEnd;
  function ensureGap(){ while(gapIndex<gaps.length && gapCursor>=gaps[gapIndex].end){ gapIndex++; if(gapIndex<gaps.length) gapCursor=gaps[gapIndex].start; } return gapIndex<gaps.length; }
  for(const x of cand){ if(!ensureGap()) { unscheduled.push({subject:x.subject,topic:x.topic,minutes:x.minutes,reason:x.reason+' · No free slot',source:x.source,ref:x.ref}); continue; }
    const key=x.source+':'+x.ref; if(used.has(key)) continue; used.add(key);
    let placed=false;
    while(ensureGap()){
      const gap=gaps[gapIndex]; gapCursor=Math.max(gapCursor,gap.start);
      const available=gap.end-gapCursor;
      if(available<10){ gapIndex++; if(gapIndex<gaps.length) gapCursor=gaps[gapIndex].start; continue; }
      const minutes=Math.min(x.minutes,available);
      const start=gapCursor; const end=start+minutes;
      const stableId='plan|'+date+'|'+x.source+'|'+x.ref;
      const prior=prevById.get(stableId);
      items.push({id:stableId,subject:x.subject,topic:x.topic,minutes,reason:x.reason,source:x.source,ref:x.ref,done:prior?.done===true,logged:prior?.logged===true || (state.entries||[]).some(e=>e.planLink===JSON.stringify([date,stableId])),reminderOffsetMin:Number.isFinite(prior?.reminderOffsetMin)?prior.reminderOffsetMin:undefined,start:hm(start),end:hm(end),kind:'study'});
      gapCursor=end;
      // add break if there is room and more work might follow
      if(breakMinutes>0 && (gap.end-gapCursor) >= breakMinutes+10){
        const bStart=gapCursor; const bEnd=bStart+breakMinutes;
        items.push({id:'plan|'+date+'|break|'+bStart,subject:'Break',topic:'Short break',minutes:breakMinutes,reason:'Break preference',source:'break',ref:`break-${bStart}`,done:false,start:hm(bStart),end:hm(bEnd),kind:'break'});
        gapCursor=bEnd;
      }
      if(minutes < x.minutes){ unscheduled.push({subject:x.subject,topic:x.topic,minutes:x.minutes-minutes,reason:x.reason+' · Remaining time did not fit',source:x.source,ref:x.ref}); }
      placed=true; break;
    }
    if(!placed) unscheduled.push({subject:x.subject,topic:x.topic,minutes:x.minutes,reason:x.reason+' · No free slot',source:x.source,ref:x.ref});
  }
  // include locked and fixed in final list
  const all=[...fixed.filter(f=>!locked.some(l=>l.id===f.id)), ...locked, ...items].sort((a,b)=>mins(a.start)-mins(b.start)||a.id.localeCompare(b.id));
  // mark conflicts (overlaps) for explanation
  const conflicts = scheduleConflicts(all);
  for (const block of locked) {
    if (mins(block.start)<windowStart || mins(block.end)>windowEnd) conflicts.push({a:block.id,b:'Available window'});
  }
  return {date,budget,startTime:hm(windowStart),endTime:hm(windowEnd),breakMinutes,subject,items:all,unscheduled,conflicts};
}
function scheduleConflicts(items) {
  const timed = items.filter(x=>x.start && x.end).sort((a,b)=>a.start.localeCompare(b.start));
  const conflicts = [];
  for (let i=0;i<timed.length;i++) {
    for (let j=i+1;j<timed.length && timed[j].start<timed[i].end;j++) conflicts.push({a:timed[i].id,b:timed[j].id});
  }
  return conflicts;
}
function moveBlock(plan,id,start,state) {
  const block = plan?.items.find(x=>x.id===id);
  if (!block || block.locked || block.kind!=='study') throw Error('Choose an unlocked study block.');
  const begin = mins(start), end = begin+block.minutes;
  if (begin<mins(plan.startTime) || end>mins(plan.endTime)) throw Error('Keep the block inside the available window.');
  const obstacles = state ? [...plan.items,...fixedBlocks(state,plan.date)] : plan.items;
  const collision = obstacles.find(x=>x.id!==id && x.start && overlaps(begin,end,mins(x.start),mins(x.end)));
  if (collision) throw Error('Time overlaps '+collision.topic+' ('+collision.start+'–'+collision.end+').');
  const items = plan.items.map(x=>x.id===id?{...x,start,end:hm(end)}:x).sort((a,b)=>a.start.localeCompare(b.start));
  return {...plan,items,conflicts:[...scheduleConflicts(items),...(plan.conflicts||[]).filter(c=>c.b==='Available window')]};
}
function logBlock(base,date,id) {
  const plan = base.dailyPlan, block = plan?.items.find(x=>x.id===id);
  const link = JSON.stringify([date,id]);
  if (plan?.date!==date || !block || block.logged || base.entries.some(e=>e.planLink===link)) throw Error('Block already logged or schedule changed.');
  const entries = base.entries.slice();
  entries[entries.length-1] = {...entries[entries.length-1],planLink:link};
  return {...base,entries,dailyPlan:{...plan,items:plan.items.map(x=>x.id===id?{...x,logged:true,done:true}:x)}};
}
function demo(){return [
  {id:'demo-ch-1',subject:'Mathematics',topic:'Number System',status:'completed'},
  {id:'demo-ch-2',subject:'Mathematics',topic:'Introduction to Polynomials',status:'learning'},
  {id:'demo-ch-3',subject:'Mathematics',topic:'Linear Equations in Two Variables',status:'unstarted'},
  {id:'demo-ch-4',subject:'Science',topic:'Cell',status:'learning'},
  {id:'demo-ch-5',subject:'Science',topic:'Motion',status:'learning'},
  {id:'demo-ch-6',subject:'Science',topic:'Structure of an Atom',status:'unstarted'},
  {id:'demo-ch-7',subject:'Social Science',topic:'The French Revolution',status:'learning'},
  {id:'demo-ch-8',subject:'Social Science',topic:'India - Size and Location',status:'completed'},
  {id:'demo-ch-9',subject:'English',topic:'The Fun They Had (Beehive)',status:'completed'},
  {id:'demo-ch-10',subject:'Hindi',topic:'दुख का अधिकार (क्षितिज)',status:'unstarted'}
];}
const api={themes,widgets,statuses,defaults,validate,chapter,uniqueChapters,layout,mastery,candidates,buildPlan,buildSchedule,moveBlock,logBlock,validatePlan,demo};if(node)module.exports=api;else root.StudyIntelligence=api;
})(globalThis);
