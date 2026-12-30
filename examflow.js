// Step-by-step exam screen for admin and exam branch
import {doc,getDocs,collection,query,where,writeBatch} from "./db.js";
const STEPS=['Exam rules','Classes','Subjects','Date sheet','Marks','Results'];
const key=e=>e.name+' | '+e.session;

export function flow(m,c){
 const {db,S,all,esc,say,fail}=c;
 const slots=S.classes.flatMap(x=>x.sections.split(',').map(s=>s.trim()).filter(Boolean).map(s=>x.name+'|'+s));
 const rank=e=>slots.indexOf(e.cls+'|'+e.sec);
 const of=k=>all.filter(e=>key(e)===k).sort((a,b)=>rank(a)-rank(b));
 const name=e=>'Class '+cl(e.cls,e.sec);
 const $=s=>m.querySelector(s);

 function list(){
  const terms=[...new Set(all.map(key))];
  m.innerHTML=`<div class="box noprint"><p><button class="go" data-new>New exam</button></p>${terms.map((k,i)=>{const h=of(k).every(e=>e.hidden);
   return`<div style="display:flex;gap:8px;align-items:flex-start;margin:8px 0"><button data-open="${i}" style="flex:1;text-align:left" ${h?'disabled':''}><b>${esc(k)}</b> – ${of(k).length} classes${h?' (hidden)':''}</button><details><summary aria-label="More">⋮</summary><button data-hide="${i}">${h?'Show':'Hide'}</button> <button class="go danger" data-del="${i}">Delete</button></details></div>`}).join('')||'<p>No exam yet. Press “New exam”.</p>'}</div><div id="res" class="box"></div>`;
  $('[data-new]').onclick=newExam;
  m.querySelectorAll('[data-open]').forEach(b=>b.onclick=()=>{const k=terms[b.dataset.open];let n=0;try{n=+localStorage.getItem('xs_'+k)||0}catch{}open(k,n)});
  m.querySelectorAll('[data-hide]').forEach(b=>b.onclick=async()=>{const l=of(terms[b.dataset.hide]),hidden=!l.every(e=>e.hidden),w=writeBatch(db);
   l.forEach(e=>w.set(doc(db,'exams',e.id),{hidden},{merge:true}));try{await w.commit();l.forEach(e=>e.hidden=hidden);list()}catch(x){fail(x)}});
  m.querySelectorAll('[data-del]').forEach(b=>b.onclick=()=>remove(of(terms[b.dataset.del]),terms[b.dataset.del],list));
 }

 async function remove(l,label,then){
  if(await ask(`Permanently delete ${label} with all its marks? Type DELETE to confirm.`,{input:true,danger:true})!=='DELETE')return;
  try{for(const e of l){const marks=(await getDocs(query(collection(db,'examMarks'),where('examId','==',e.id)))).docs;
    for(let i=0;i<marks.length;i+=100){const w=writeBatch(db);marks.slice(i,i+100).forEach(d=>w.delete(d.ref));await w.commit()}
    const w=writeBatch(db);w.delete(doc(db,'exams',e.id));await w.commit();all.splice(all.indexOf(e),1)}
   say('Deleted')}catch(x){fail(x)}
  then();
 }

 function newExam(){
  $('#res').innerHTML=`<p><label>Exam <select data-n>${c.NAMES.map(n=>`<option>${n}</option>`).join('')}</select></label> <label>Session <input data-s value="${esc(S.year)}"></label> <button class="go" data-next>Next: choose classes</button></p>`;
  $('[data-next]').onclick=()=>{const n=$('[data-n]').value,s=$('[data-s]').value.trim();if(!s)return say('Enter the session');
   open(n+' | '+s,of(n+' | '+s).length?0:1)};
 }

 function open(k,step){
  const l=of(k).filter(e=>!e.hidden);
  if(!l.length)step=1;
  try{localStorage.setItem('xs_'+k,step)}catch{}
  m.innerHTML=`<div class="box noprint"><p><button data-home>← All exams</button> <b>${esc(k)}</b></p><p style="display:flex;flex-wrap:wrap;gap:6px">${STEPS.map((t,i)=>`<button data-step="${i}" class="${i===step?'go':''}">${i+1}. ${t}</button>`).join('')}</p></div><div class="box noprint" id="body"></div><div class="box noprint" id="act"></div><div class="box" id="res"></div><p class="noprint">${step?'<button data-go="-1">← Back</button> ':''}${step<5?'<button class="go" data-go="1">Next →</button>':''}</p>`;
  $('[data-home]').onclick=list;
  m.querySelectorAll('[data-step]').forEach(b=>b.onclick=()=>open(k,+b.dataset.step));
  m.querySelectorAll('[data-go]').forEach(b=>b.onclick=()=>open(k,step+ +b.dataset.go));
  const body=$('#body'),act=$('#act');act.hidden=true;
  const pick=(label,fn)=>{body.insertAdjacentHTML('beforeend',`<p>${label}</p><p>${l.map((e,i)=>`<button data-c="${i}">${esc(name(e))}${e.locked?' 🔒':''}</button>`).join(' ')}</p>`);
   body.querySelectorAll('[data-c]').forEach(b=>b.onclick=()=>{body.querySelectorAll('[data-c]').forEach(x=>x.classList.toggle('go',x===b));fn(l[b.dataset.c])})};
  const settings=part=>import('./examsetup.js').then(x=>x.setupBox($('#res'),{db,all:l,esc,say,fail,part,done:async()=>{const d=await getDocs(collection(db,'exams'));all.splice(0,all.length,...d.docs.map(x=>({id:x.id,...x.data()})));open(k,step)}})).catch(fail);
  const show=(e,keep)=>{act.hidden=false;$('#res').innerHTML='';c.actions(e,keep)};

  if(step===0){body.textContent='Set marks entry dates and pass rules for this exam.';settings('rules')}
  if(step===1){
   const [n,session]=k.split(' | '),have=of(k);
   body.innerHTML=`<p>Tick the classes taking this exam.</p><p><label><input type="checkbox" data-all> All classes</label></p><p>${slots.map(s=>{const e=have.find(x=>x.cls+'|'+x.sec===s);return`<label style="display:inline-block;margin-right:14px"><input type="checkbox" value="${esc(s)}" ${e?'checked disabled':''}> ${esc(cl(...s.split('|')))}</label>`}).join('')}</p><button class="go" data-add>Add ticked classes</button> <select data-rm><option value="">Remove a class…</option>${have.map((e,i)=>`<option value="${i}">${esc(name(e))}</option>`).join('')}</select>`;
   body.querySelector('[data-all]').onchange=ev=>body.querySelectorAll('[value]:not(:disabled)[type=checkbox]').forEach(x=>x.checked=ev.target.checked);
   body.querySelector('[data-add]').onclick=async()=>{try{
     const made=await c.addClasses(n,session,[...body.querySelectorAll('[type=checkbox][value]:checked:not(:disabled)')].map(x=>x.value));
     if(!made)return say('Tick a new class');say(made+' added');open(k,2)}catch(x){fail(x)}};
   body.querySelector('[data-rm]').onchange=ev=>{const e=have[ev.target.value];if(e)remove([e],`${k}, ${name(e)}`,()=>open(k,1))};
  }
  if(step===2){
   body.innerHTML='<p><button data-grp>Subject groups (Science, Arts …)</button></p>';
   body.querySelector('[data-grp]').onclick=()=>import('./groups.js').then(x=>x.groups($('#res'),{db,S,esc,say,fail})).catch(fail);
   pick('Choose a class to set its subjects, teachers and class incharge.',e=>c.edit(e).catch(fail));
  }
  if(step===3){
   pick('Print for one class: date sheet, roll number slips, attendance sheet, award list.',e=>show(e,['aw','at','ds','sl']));
   settings('sheet');
  }
  if(step===4)marks(k,l,body).catch(fail);
  if(step===5){
   body.innerHTML='<p><button data-rep>Reports</button> <button data-sum>School summary</button></p>';
   body.querySelector('[data-rep]').onclick=()=>{act.hidden=true;c.reports()};
   body.querySelector('[data-sum]').onclick=()=>{act.hidden=true;c.summary(k).catch(fail)};
   pick('Choose a class for its result.',e=>show(e,['st','cd','pm','lk']));
  }
 }

 async function marks(k,l,body){
  body.textContent='Loading…';
  const got=await Promise.all(l.map(e=>getDocs(query(collection(db,'examMarks'),where('examId','==',e.id)))));
  if(!body.isConnected)return;
  body.innerHTML='<p>✓ = marks saved (number of students). Press a subject to enter or change marks.</p>'+l.map((e,i)=>{const n={};got[i].forEach(d=>n[d.data().subject]=Object.values(d.data().marks||{}).filter(v=>v!=='').length);
   return`<p><b>${esc(name(e))}</b>${e.locked?' 🔒':''}<br>${e.papers.map((p,j)=>`<button data-e="${i}" data-p="${j}" class="${n[p.s]?'go':''}">${n[p.s]?'✓ ':''}${esc(p.s)}${n[p.s]?` (${n[p.s]})`:''}</button>`).join(' ')}</p>`}).join('');
  body.querySelectorAll('[data-e]').forEach(b=>b.onclick=()=>{const e=l[b.dataset.e];c.entry(e,e.papers[b.dataset.p].s).then(()=>$('#res').scrollIntoView()).catch(fail)});
 }
 list();
}
