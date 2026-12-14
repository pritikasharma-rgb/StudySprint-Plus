/* Pure logic for the planner, review queue, calendar and focus timer. */
(function(root){
  'use strict';
  const C=typeof module!=='undefined'&&module.exports?require('./core.js'):root.StudyCore;
  const text=(v,max,label)=>{const s=C.tidy(v);if(!s||s.length>max)throw Error(`Enter ${label} (1–${max} characters).`);return s;};
  const date=v=>{if(!C.validDate(v))throw Error('Choose a valid date.');return v;};
  const number=(v,min,max,label)=>{const n=Number(v);if(v===''||!Number.isInteger(n)||n<min||n>max)throw Error(`Enter ${label} from ${min} to ${max}.`);return n;};
  const pick=(v,options,label)=>{if(!options.includes(v))throw Error(`Choose a valid ${label}.`);return v;};
  const time=v=>{const s=C.tidy(v??'');if(!s)return '';if(!/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(s))throw Error('Choose a valid time (HH:MM).');return s;};
  const duration=(v,fallback=30)=>{const n=Number(v ?? fallback);if(!Number.isInteger(n)||n<5||n>240)throw Error('Enter duration from 5 to 240 minutes.');return n;};
  const recurrence=v=>pick(v??'none',['none','daily','weekdays','weekly'],'recurrence');
  const reminderOffsets=v=>{const raw=Array.isArray(v)?v:(C.tidy(v??'')?String(v).split(','):[]);if(raw.length>5)throw Error('Choose up to 5 reminders.');const allowed=[0,5,10,15,30,60,120,1440];const out=[];for(const x of raw){const n=Number(x);if(!Number.isInteger(n)||!allowed.includes(n))throw Error('Choose a valid reminder offset.');if(!out.includes(n))out.push(n);}return out.sort((a,b)=>a-b);};
  const id=()=>globalThis.crypto?.randomUUID?.()||`${Date.now()}-${Math.random().toString(36).slice(2)}`;
  const task=r=>({title:text(r.title,100,'a task'),subject:text(r.subject,40,'a subject'),date:date(r.date),priority:pick(r.priority,['low','normal','high'],'priority'),done:r.done===true,startTime:time(r.startTime),duration:duration(r.duration,30),recurrence:recurrence(r.recurrence),reminderOffsets:reminderOffsets(r.reminderOffsets)});
  const exam=r=>({title:text(r.title,100,'an exam name'),subject:text(r.subject,40,'a subject'),date:date(r.date)});
  const card=r=>({subject:text(r.subject,40,'a subject'),question:text(r.question,500,'a question'),answer:text(r.answer,800,'an answer'),due:date(r.due),level:number(r.level,0,5,'a review level')});
  const blankTimer=()=>({mode:'focus',focus:25,rest:5,status:'idle',remaining:1500,end:0,logged:false});
  function timer(raw){const r=raw||blankTimer();const mode=pick(r.mode,['focus','rest'],'timer mode'),focus=number(r.focus,1,120,'focus minutes'),rest=number(r.rest,1,60,'break minutes'),status=pick(r.status,['idle','running','paused','finished'],'timer status'),remaining=number(r.remaining,0,7200,'remaining seconds');const end=Number(r.end);if(!Number.isFinite(end)||end<0||remaining>(mode==='focus'?focus:rest)*60||status==='running'&&end===0)throw Error('Invalid timer.');const result={mode,focus,rest,status,remaining,end,logged:r.logged===true};
    if(r.blockLink) result.blockLink={id:text(r.blockLink.id,256,'schedule block'),date:date(r.blockLink.date),subject:text(r.blockLink.subject,40,'subject'),topic:text(r.blockLink.topic,100,'topic')};
    return result;}
  function timerLeft(t,now=Date.now()){return t.status==='running'?Math.max(0,Math.min((t.mode==='focus'?t.focus:t.rest)*60,Math.ceil((t.end-now)/1000))):t.remaining;}
  function timerAction(t,action,now=Date.now()){
    const left=timerLeft(t,now);if(action==='tick')return t.status==='running'&&!left?{...t,status:'finished',remaining:0,end:0}:t;
    if(action==='start'&&['idle','paused'].includes(t.status)&&left>0)return {...t,status:'running',end:now+left*1000};
    if(action==='pause'&&t.status==='running')return {...t,status:left?'paused':'finished',remaining:left,end:0};
    if(action==='reset'||action==='focus'||action==='rest'){const mode=action==='reset'?t.mode:action;const {blockLink,...reset}=t;return {...reset,mode,status:'idle',remaining:(mode==='focus'?t.focus:t.rest)*60,end:0,logged:false};}return t;
  }
  const reminderSettings=r=>{const x=r&&typeof r==='object'?r:{};const quietStart=time(x.quietStart ?? '22:00')||'22:00';const quietEnd=time(x.quietEnd ?? '07:00')||'07:00';return {enabled:x.enabled!==false,browser:pick(x.browser??'off',['off','on'],'browser notifications'),sound:x.sound===true,quietEnabled:x.quietEnabled===true,quietStart,quietEnd,snoozeMinutes:number(x.snoozeMinutes ?? 10,5,60,'snooze minutes'),dailySummary:x.dailySummary!==false};};
  const defaults=()=>({tasks:[],exams:[],cards:[],timer:blankTimer(),reminderSettings:reminderSettings({})});
  function records(raw,validator,maxIdLength=120){if(!Array.isArray(raw))throw Error('Invalid record list.');if(raw.length>10000)throw Error('Too many records.');const seen=new Set();return raw.map(r=>{if(typeof r.id!=='string'||!r.id||r.id.length>maxIdLength||seen.has(r.id))throw Error('Invalid or duplicate record ID.');seen.add(r.id);return {...validator(r),id:r.id};});}
  function validate(raw){if(!raw||typeof raw!=='object')throw Error('Invalid workspace.');return {tasks:records(raw.tasks??[],task),exams:records(raw.exams??[],exam),cards:records(raw.cards??[],card),timer:timer(raw.timer),reminderSettings:reminderSettings(raw.reminderSettings)};}
  function revision(entries,now=C.today()){
    const map=new Map();for(const e of C.sorted(entries.filter(e=>e.date<=now))){const key=JSON.stringify([C.subjectKey(e.subject),C.subjectKey(e.topic)]);if(!map.has(key))map.set(key,e);}
    return [...map.values()].map(e=>{const interval=[1,2,3,7,14][e.confidence-1];const due=C.shift(e.date,interval);return {...e,due,interval,overdue:C.dayGap(due,now)};}).sort((a,b)=>a.due.localeCompare(b.due)||a.confidence-b.confidence||a.topic.localeCompare(b.topic));
  }
  function review(c,grade,now=C.today()){if(!['again','good','easy'].includes(grade))throw Error('Invalid review.');const level=grade==='again'?0:Math.min(5,c.level+(grade==='easy'?2:1));const interval=grade==='again'?1:[1,2,4,7,14,30][level];return {...c,level,due:C.shift(now,interval)};}
  function streak(entries,now=C.today()){const dates=new Set(entries.filter(e=>e.date<=now).map(e=>e.date));let d=dates.has(now)?now:C.shift(now,-1),count=0;while(dates.has(d)){count++;d=C.shift(d,-1);}return count;}
  function calendar(month){const first=month+'-01';if(!C.validDate(first))throw Error('Invalid month.');const d=new Date(first+'T12:00:00');const offset=(d.getDay()+6)%7;return Array.from({length:42},(_,i)=>C.shift(first,i-offset));}
  function analytics(entries,days,now=C.today()){const keys=Array.from({length:days},(_,i)=>C.shift(now,i-days+1));const subset=entries.filter(e=>e.date>=keys[0]&&e.date<=now);const daily=keys.map(date=>({date,minutes:subset.filter(e=>e.date===date).reduce((n,e)=>n+e.minutes,0)}));const total=daily.reduce((n,d)=>n+d.minutes,0);return {daily,total,count:subset.length,active:daily.filter(d=>d.minutes>0).length,subjects:C.groups(subset).sort((a,b)=>b.minutes-a.minutes)};}
  function demo(now=C.today()){return {tasks:[
    {id:'demo-task-1',title:'Solve NCERT Ex 2.4 (Polynomials)',subject:'Mathematics',date:now,priority:'high',done:false,startTime:'17:00',duration:45,recurrence:'none',reminderOffsets:[5,30]},
    {id:'demo-task-2',title:'Revise Cell diagram and labels',subject:'Science',date:now,priority:'normal',done:false,startTime:'',duration:30,recurrence:'none',reminderOffsets:[]},
    {id:'demo-task-3',title:'Map work: India - states and capitals',subject:'Social Science',date:C.shift(now,1),priority:'normal',done:false,startTime:'09:00',duration:30,recurrence:'none',reminderOffsets:[60]},
    {id:'demo-task-4',title:'Read The Sound of Music (Part I)',subject:'English',date:C.shift(now,2),priority:'low',done:false,startTime:'',duration:30,recurrence:'none',reminderOffsets:[]},
    {id:'demo-task-5',title:'Hindi grammar - उपसर्ग और प्रत्यय अभ्यास',subject:'Hindi',date:C.shift(now,-1),priority:'normal',done:true,startTime:'',duration:30,recurrence:'none',reminderOffsets:[]},
    {id:'demo-task-6',title:'Practice linear equations word problems',subject:'Mathematics',date:C.shift(now,3),priority:'high',done:false,startTime:'',duration:30,recurrence:'none',reminderOffsets:[]}
  ],exams:[
    {id:'demo-exam-1',title:'Science Unit Test',subject:'Science',date:C.shift(now,7)},
    {id:'demo-exam-2',title:'Mathematics Periodic Assessment',subject:'Mathematics',date:C.shift(now,14)},
    {id:'demo-exam-3',title:'Social Science Class Test',subject:'Social Science',date:C.shift(now,21)}
  ],cards:[
    {id:'demo-card-1',subject:'Science',question:'Which organelle is called the powerhouse of the cell?',answer:'Mitochondria - they release energy through cellular respiration.',due:now,level:0},
    {id:'demo-card-2',subject:'Mathematics',question:'State the degree of the polynomial 4x³ − 2x² + 7.',answer:'3 (the highest power of x).',due:now,level:0},
    {id:'demo-card-3',subject:'Social Science',question:'In which year did the French Revolution begin?',answer:'1789.',due:now,level:0},
    {id:'demo-card-4',subject:'English',question:'Who wrote "The Road Not Taken"?',answer:'Robert Frost.',due:now,level:0}
  ],timer:blankTimer(),reminderSettings:reminderSettings({})};}
  const api={id,task,exam,card,timer,blankTimer,timerLeft,timerAction,defaults,validate,revision,review,streak,calendar,analytics,demo,records};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.StudyPlusCore=api;
})(globalThis);
