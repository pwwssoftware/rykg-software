// Links time table teachers to Staff records (Personal ID), and reads a teacher's subjects from the time table
import {doc,getDoc,getDocs,collection,writeBatch} from "./db.js";
import {keyName,parseCell,DEF} from "./tt-core.js";

const bare=s=>keyName(s).replace(/\b(ms|mrs|miss|mr)\b\.?/g,' ').replace(/\s+/g,' ').trim();
const words=s=>bare(s).split(' ').filter(Boolean);
// , : ( ) have a special meaning inside a time table period, so they cannot be part of a name
const clean=s=>String(s||'').replace(/[,:()\n]/g,' ').replace(/\s+/g,' ').trim();

// rename = Map(keyName(old name) -> full name); changes periods, in-charges and saved phone numbers
export function renameTeachers(D,rename){
 const to=n=>rename.get(keyName(n))??n;
 const inch=new Map([...rename].map(([k,v])=>[bare(k),v]));
 D.classes.forEach(c=>{
  c.cells=Array.from(c.cells,x=>String(x||'').split(/([,\n](?![^(]*\)))/).map(part=>part.replace(/^([^:]*:\s*)(.*?)(\s*)$/,(m,a,name,z)=>a+to(name)+z)).join(''));
  if(c.incharge)c.incharge=inch.get(bare(c.incharge))??c.incharge});
 if(D.phones)D.phones=Object.fromEntries(Object.entries(D.phones).map(([k,v])=>[to(k),v]));
}

export async function linkForm(box,{D,db,esc,say,fail,done}){
 let staff;
 try{staff=(await getDocs(collection(db,'staff'))).docs.map(d=>d.data()).filter(p=>p.emp&&p.name).sort((a,b)=>a.name.localeCompare(b.name))}
 catch(x){box.innerHTML='<p>Staff records could not be opened. Ask the admin to do this step.</p>';return}
 // pre-select only when exactly one staff member matches
 const guess=t=>{if(t.emp)return t.emp;const w=words(t.short),hit=staff.filter(p=>w.every(k=>words(p.name).includes(k)));return w.length&&hit.length===1?hit[0].emp:''};
 box.innerHTML=`<h3>Full names from Staff</h3><p>Check each name. Saving writes the full name in the whole time table.</p>${D.teachers.map((t,i)=>{const g=guess(t);return `<label>${esc(t.short)}${g?'':' – <b>please choose</b>'}<select data-l="${i}" style="width:100%"><option value="">Not linked</option>${staff.map(p=>`<option value="${esc(p.emp)}" ${p.emp===g?'selected':''}>${esc(p.name)} (${esc(p.emp)})</option>`).join('')}</select></label>`}).join('')}<button type="button" class="go" data-save>Save full names</button>`;
 box.querySelector('[data-save]').onclick=async()=>{
  const chosen=[...box.querySelectorAll('[data-l]')].map(s=>staff.find(p=>p.emp===s.value));
  const emps=chosen.filter(Boolean).map(p=>p.emp);
  if(new Set(emps).size!==emps.length)return say('One staff member is chosen for two teachers');
  const names=D.teachers.map((t,i)=>{const p=chosen[i];if(!p)return t.short;
   const n=clean(p.name),twin=chosen.some((q,j)=>j!==i&&q&&keyName(clean(q.name))===keyName(n));return twin?n+' '+p.emp:n});
  if(new Set(names.map(keyName)).size!==names.length)return say('Two teachers would get the same name');
  if(!await ask(`Write the full names of ${emps.length} teachers in the time table?`))return;
  try{
   const rename=new Map(D.teachers.map((t,i)=>[keyName(t.short),names[i]])),to=n=>rename.get(keyName(n))??n;
   const next=structuredClone(D);renameTeachers(next,rename);
   next.teachers=next.teachers.map((t,i)=>({...t,short:names[i],...(chosen[i]?{emp:chosen[i].emp}:{})}));
   if(chosen.some((p,i)=>!p&&D.teachers[i].emp))next.teachers.forEach((t,i)=>{if(!chosen[i])delete t.emp});
   // old replacement sheets use the names too, so the monthly count stays together
   const b=writeBatch(db);b.set(doc(db,'timetable','main'),next);
   (await getDocs(collection(db,'replacements'))).docs.forEach(d=>{const a=d.data();
    b.set(d.ref,{...a,leave:(a.leave||[]).map(to),slots:(a.slots||[]).map(s=>({...s,absent:to(s.absent),sub:s.sub?to(s.sub):'',declined:(s.declined||[]).map(to)}))})});
   await b.commit();Object.assign(D,next);say('Full names saved');done();
  }catch(x){fail(x)}
 };
}

// time table spelling -> app subject
const ALIAS={chem:'Che',phyedu:'Health & Physical Edu.',stat:'Statistics',islelc:'Isl (E)',islelec:'Isl (E)',isl:'Isl (C)',librarysci:'Lib. Science',pakstd:'P.S'};
const flat=s=>String(s).toLowerCase().replace(/[^a-z0-9]/g,'');
const NUM={one:'1',two:'2',three:'3',four:'4',five:'5',six:'6',seven:'7',eight:'8',nine:'9',ten:'10',i:'1',ii:'2',iii:'3',iv:'4',v:'5',vi:'6',vii:'7',viii:'8',ix:'9',x:'10'};
const classKey=s=>{const k=flat(s).replace(/^(\d+)(st|nd|rd|th)$/,'$1');return NUM[k]||k};

// which app class and section a time table class name means
function place(name,S){
 let cls=S.classes.find(x=>classKey(x.name)===classKey(name)),sec='';
 const m=String(name).match(/^(.*?)[\s-]+([A-Za-z])$/);
 if(!cls&&m){cls=S.classes.find(x=>classKey(x.name)===classKey(m[1]));sec=m[2].toUpperCase()}
 const secs=cls?cls.sections.split(',').map(x=>x.trim()).filter(Boolean):[];
 sec=sec?secs.find(x=>x.toUpperCase()===sec):secs.length===1?secs[0]:'';
 return{cls,sec};
}

// class teacher and subject teachers of one class, for the exam's subjects (names = remembered date sheet spellings)
export function classTeachers(D,S,cls,sec,subjects,names={}){
 const std=s=>{const k=flat(s),v=names[k]&&names[k]!=='-'?names[k]:ALIAS[k]||s,f=flat(subName(v));
  return ['sst','sstudies','socialstudies'].includes(f)?'sst':f};
 // "Isl" without (C)/(E) means the class's only Islamiat paper
 const isl=subjects.filter(s=>/^isl/i.test(s)),find=raw=>subjects.find(s=>std(s)===std(raw))||(/^(isl|islamiy?at|islamicstudies)$/.test(flat(raw))&&isl.length===1?isl[0]:'');
 const found={};let incharge='';
 D.classes.forEach(c=>{
  const at=place(c.name,S);if(at.cls?.name!==cls||at.sec!==sec)return;
  incharge=c.incharge||incharge;
  Array.from(c.cells,x=>parseCell(x)).flat().forEach(e=>{if(!e.teacher)return;
   const raw=e.subject.replace(/\(\s*\d\s*-\s*\d\s*\)/g,'').trim(),whole=find(raw);
   (whole?[whole]:raw.split('/').map(find).filter(Boolean)).forEach(s=>(found[s]??=new Set()).add(e.teacher))})});
 return{incharge,teachers:Object.fromEntries(Object.entries(found).map(([s,t])=>[s,[...t].join(' / ')]))};
}

// returns null when this Personal ID is not linked in the time table
export async function fromTimetable(db,emp,S,subjects,pick){
 const snap=await getDoc(doc(db,'timetable','main')),D=snap.exists()?snap.data():DEF;
 let t=pick?D.teachers.find(x=>x.short===pick):D.teachers.find(x=>x.emp===emp);
 // not linked yet: accept the time table name only if exactly one unlinked teacher matches the Staff name
 if(!t){const p=(await getDoc(doc(db,'staff',encodeURIComponent(emp).replace(/\./g,'%2E')))).data(),full=words(p?.name||'');
  const hit=D.teachers.filter(x=>!x.emp&&words(x.short).length&&words(x.short).every(w=>full.includes(w)));if(hit.length===1)t=hit[0]}
 if(!t)return null;
 const teach=new Set(),missed=new Set(),incharge=[];
 D.classes.forEach(c=>{
  const{cls,sec}=place(c.name,S);
  const own=c.incharge&&bare(c.incharge)===bare(t.short);
  if(own){if(cls&&sec)incharge.push(cls.name+'|'+sec);else missed.add('In-charge of '+c.name)}
  Array.from(c.cells,x=>parseCell(x)).flat().filter(e=>keyName(e.teacher)===keyName(t.short)).forEach(e=>{
   const raw=e.subject.replace(/\(\s*\d\s*-\s*\d\s*\)/g,'').trim();
   if(!cls||!sec)return missed.add(c.name+' '+raw);
   const line=(S.classSubjects||'').split('\n').find(l=>l.split(':')[0].trim()===cls.name);
   const list=line?line.slice(line.indexOf(':')+1).split(',').map(x=>x.trim()).filter(Boolean):subjects;
   raw.split('/').forEach(part=>{const k=flat(part),j=list.find(x=>flat(x)===k)||list.find(x=>flat(x)===flat(ALIAS[k]||''));
    if(j)teach.add(cls.name+'|'+sec+'|'+j);else missed.add(c.name+' '+part.trim())})})});
 return{name:t.short,teach:[...teach],incharge,missed:[...missed]};
}
