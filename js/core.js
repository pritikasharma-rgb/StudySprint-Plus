/* Pure date, validation and calculation functions. Shared with Node tests. */
(function (root) {
  'use strict';
  const pad = n => String(n).padStart(2,'0');
  const dateKey = d => `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
  function validDate(s) {
    if(typeof s!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
    const d = new Date(s+'T12:00:00');
    return Number.isFinite(d.getTime()) && dateKey(d)===s;
  }
  function shift(key, days) { const d=new Date(key+'T12:00:00'); d.setDate(d.getDate()+days); return dateKey(d); }
  function dayGap(from,to) { return Math.round((Date.parse(to+'T00:00:00Z')-Date.parse(from+'T00:00:00Z'))/86400000); }
  const today = () => dateKey(new Date());
  const tidy = s => typeof s==='string'?s.trim().replace(/\s+/g,' '):'';
  const subjectKey = s => tidy(s).toLowerCase();
  function validateSession(raw, now=today()) {
    const subject=tidy(raw.subject), topic=tidy(raw.topic), date=raw.date;
    const minutes=Number(raw.minutes), confidence=Number(raw.confidence);
    if(!validDate(date)||date>now) throw Error('Choose a valid date, today or earlier.');
    if(!subject||subject.length>40) throw Error('Enter a subject (1–40 characters).');
    if(!topic||topic.length>100) throw Error('Enter a topic (1–100 characters).');
    if(!Number.isInteger(minutes)||minutes<1||minutes>1440) throw Error('Enter a whole number of minutes from 1 to 1440.');
    if(!Number.isInteger(confidence)||confidence<1||confidence>5) throw Error('Choose a confidence rating from 1 to 5.');
    return {date,subject,topic,minutes,confidence};
  }
  function validateGoal(raw) { const n=Number(raw); if(!Number.isFinite(n)||n<0.5||n>168||!Number.isInteger(n*2)) throw Error('Enter a goal from 0.5 to 168 hours, in half-hour steps.'); return n; }
  const sorted = entries => [...entries].sort((a,b)=>b.date.localeCompare(a.date)||(b.createdAt||0)-(a.createdAt||0)||String(b.id).localeCompare(String(a.id)));
  function groups(entries) {
    const map=new Map();
    for(const e of sorted(entries)) {const key=subjectKey(e.subject);const g=map.get(key)||{key,name:e.subject,minutes:0,confidenceSum:0,count:0,lastDate:e.date};g.minutes+=e.minutes;g.confidenceSum+=e.confidence;g.count++;map.set(key,g);}
    return [...map.values()].map(g=>({...g,average:g.confidenceSum/g.count}));
  }
  function summary(entries, goalHours, now=today()) {
    const days=Array.from({length:7},(_,i)=>shift(now,i-6)); const weekly=entries.filter(e=>e.date>=days[0]&&e.date<=now);
    const daily=days.map(date=>({date,minutes:weekly.filter(e=>e.date===date).reduce((s,e)=>s+e.minutes,0)}));
    const total=daily.reduce((s,d)=>s+d.minutes,0), goalMinutes=goalHours*60;
    const allSubjects=groups(entries.filter(e=>e.date<=now));
    const ranked=[...allSubjects].sort((a,b)=>a.average-b.average||a.name.localeCompare(b.name));
    const weakest=ranked.length?ranked.filter(g=>Math.abs(g.average-ranked[0].average)<1e-9):[];
    const overdue=allSubjects.map(g=>({...g,gap:dayGap(g.lastDate,now)})).filter(g=>g.gap>=3).sort((a,b)=>b.gap-a.gap||a.name.localeCompare(b.name));
    return {days,daily,weekly,total,goalMinutes,percent:total/goalMinutes*100,remaining:Math.max(0,goalMinutes-total),activeDays:daily.filter(d=>d.minutes>0).length,weakest,overdue,allSubjects:ranked,weeklySubjects:groups(weekly).sort((a,b)=>b.minutes-a.minutes||a.name.localeCompare(b.name))};
  }
  function filterEntries(entries,{search='',subject='',from='',to=''}={}) {
    const q=tidy(search).toLowerCase();return sorted(entries.filter(e=>(!subject||subjectKey(e.subject)===subject)&&(!from||e.date>=from)&&(!to||e.date<=to)&&(!q||`${e.subject} ${e.topic}`.toLowerCase().includes(q))));
  }
  function duration(minutes) {const h=Math.floor(minutes/60),m=minutes%60;return h?`${h}h${m?` ${m}m`:''}`:`${m}m`;}
  function sampleEntries(now=today()) {return [
    [0,'Mathematics','Polynomials - factorisation practice',60,3],
    [0,'Science','Cell - structure and organelles',45,2],
    [1,'English','The Fun They Had - reading and questions',50,4],
    [1,'Social Science','India - Size and Location - map work',35,3],
    [2,'Mathematics','Number System - irrational numbers',70,4],
    [3,'Science','Motion - numericals',55,3],
    [4,'Social Science','The French Revolution - causes',60,3],
    [5,'Mathematics','Linear Equations in Two Variables - graphs',65,3],
    [6,'English','The Road Not Taken - poem',40,4],
    [10,'Hindi','दुख का अधिकार - पाठ पठन',45,2]
  ].map(([ago,subject,topic,minutes,confidence],i)=>({id:`sample-${now}-${i}`,createdAt:Date.now()-i,date:shift(now,-ago),subject,topic,minutes,confidence}));}
  const api={dateKey,validDate,shift,dayGap,today,tidy,subjectKey,validateSession,validateGoal,sorted,groups,summary,filterEntries,duration,sampleEntries};
  if(typeof module!=='undefined'&&module.exports) module.exports=api; else root.StudyCore=api;
})(globalThis);
