/* A single versioned browser record keeps all workspace data consistent. */
(function(){
 const key='studysprint.v1',C=window.StudyCore,P=window.StudyPlusCore,I=window.StudyIntelligence,T=window.StudyToolkitCore,defaults=()=>({entries:[],goalHours:10,...P.defaults(),...I.defaults(),...T.defaults()});
 function validate(parsed){if(!parsed||!Array.isArray(parsed.entries)||parsed.entries.length>10000)throw Error('Invalid session list.');const ids=new Set();const entries=parsed.entries.map(e=>{if(typeof e.id!=='string'||!e.id||e.id.length>120||ids.has(e.id))throw Error('Invalid session ID.');ids.add(e.id);return {...C.validateSession(e),...(typeof e.planLink==="string" && e.planLink.length<=1024?{planLink:e.planLink}:{}),id:e.id,createdAt:Number.isFinite(e.createdAt)?e.createdAt:0};});return {entries,goalHours:C.validateGoal(parsed.goalHours),...P.validate(parsed),...I.validate(parsed),...T.validate(parsed)};}
 function read(){try{const raw=localStorage.getItem(key);return {data:raw?validate(JSON.parse(raw)):defaults(),warning:''};}catch{return {data:defaults(),warning:'Saved data could not be read. Storage may be blocked or damaged.'};}}
 function write(data){let text;try{text=JSON.stringify(data);}catch{throw Error('Could not prepare your data for saving.');}try{localStorage.setItem(key,text);}catch(e){const quota=e&&(e.name==='QuotaExceededError'||e.code===22||e.code===1014);throw Error(quota?'Browser storage is full. Free space or delete an older backup in Settings, then retry. You can export saved data from Settings.':'Could not save. Check browser storage permissions and free space, then retry.');}}
 function theme(){try{const t=localStorage.getItem('studysprint.theme');return I.themes.includes(t)?t:'light';}catch{return 'light';}}
 function saveTheme(value){try{localStorage.setItem('studysprint.theme',value);return true;}catch{return false;}}
 window.StudyStorage={read,write,validate,defaults,theme,saveTheme};
})();
