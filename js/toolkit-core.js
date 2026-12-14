/* Pure student toolkit validation, shared with automated tests. */
(function(root){
'use strict';
const C=typeof module!=='undefined'&&module.exports?require('./core.js'):root.StudyCore;
const kinds=['note','formula','mistake','resource','timetable','subject'];
const days=['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'];
const standard=['Mathematics','Physics','Chemistry','English','Biology','Computer Science'];
const defaults=()=>({toolRecords:[]});
function text(v,max,label,optional=false){const s=typeof v==='string'?v.trim():'';if((!optional&&!s)||s.length>max)throw Error(`Enter ${label} (${optional?'0':'1'}–${max} characters).`);return s;}
function record(r){
 if(!r||!kinds.includes(r.kind))throw Error('Unknown toolkit record.');
 const kind=r.kind,title=text(r.title,100,'a title'),subject=kind==='subject'?title:text(r.subject,40,'a subject');
 if(subject.length>40)throw Error('Subject must be at most 40 characters.');
 const body=text(r.body,12000,'details',kind!=='note'&&kind!=='formula'&&kind!=='mistake');
 let url='',day='',start='',end='';
 if(kind==='resource'){try{const u=new URL(r.url);if(!['http:','https:'].includes(u.protocol)||u.username||u.password||u.href.length>2000)throw Error();url=u.href;}catch{throw Error('Enter a valid HTTP or HTTPS resource link.');}}
 if(kind==='timetable'){day=r.day;start=r.start;end=r.end;const clock=v=>typeof v==='string'&&/^([01]\d|2[0-3]):[0-5]\d$/.test(v);if(!days.includes(day)||!clock(start)||!clock(end)||start>=end)throw Error('Choose a weekday and an end time after the start.');}
 return {kind,title,subject,body,url,day,start,end};
}
function validate(s){const list=s.toolRecords??[];if(!Array.isArray(list)||list.length>2000)throw Error('Invalid toolkit list.');const ids=new Set(),names=new Set();return {toolRecords:list.map(r=>{if(typeof r?.id!=='string'||!r.id||r.id.length>120||ids.has(r.id))throw Error('Invalid toolkit ID.');ids.add(r.id);const a=record(r);if(a.kind==='subject'){const key=C.subjectKey(a.subject);if(names.has(key))throw Error('Duplicate subject.');names.add(key);}return {...a,id:r.id,updatedAt:Number.isFinite(r.updatedAt)?r.updatedAt:0};})};}
function subjects(s){const map=new Map();for(const row of [...(s.toolRecords||[]).filter(x=>x.kind==='subject'),...(s.entries||[]),...(s.tasks||[]),...(s.exams||[]),...(s.cards||[]),...(s.chapters||[]),...(s.toolRecords||[]),...standard.map(subject=>({subject}))]){const key=C.subjectKey(row.subject);if(key&&!map.has(key))map.set(key,C.tidy(row.subject));}return [...map.values()].sort((a,b)=>a.localeCompare(b));}
function canonical(s,name){return subjects(s).find(x=>C.subjectKey(x)===C.subjectKey(name))||C.tidy(name);}
function marks(rows){if(!rows.length)throw Error('Add at least one row.');let earned=0,max=0;for(const r of rows){const a=Number(r.earned),b=Number(r.max);if(String(r.earned).trim()===''||String(r.max).trim()===''||!Number.isFinite(a)||!Number.isFinite(b)||a<0||b<=0||a>b)throw Error('Each score must be between zero and its positive maximum.');earned+=a;max+=b;}return {earned,max,percent:earned/max*100};}
const api={kinds,days,defaults,record,validate,subjects,canonical,marks};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.StudyToolkitCore=api;
})(typeof window!=='undefined'?window:globalThis);
