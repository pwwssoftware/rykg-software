// Step-by-step exam screen for admin and exam branch
import {doc,getDocs,collection,query,where,writeBatch} from "./db.js";
const STEPS=['Exam rules','Classes','Date sheet','Subjects','Marks','Results'];
const key=e=>e.name+' | '+e.session;
const COLORS=['#1d4ed8','#7c3aed','#0f766e','#b45309','#be185d','#15803d'];
const ICONS=['⚙️','🏫','🗓️','📚','✏️','🏆'];
const CSS=`.xf-tabs{display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:8px;margin:10px 0 0}
.xf-tabs button{border:2px solid var(--k);background:#fff;color:var(--k);font-weight:700;border-radius:10px;padding:10px 6px}
.xf-tabs button.on{background:var(--k);color:#fff;box-shadow:0 4px 10px #0003}
.xf-title{background:var(--k);color:#fff;border-radius:10px;padding:10px 14px;font-size:17px;font-weight:700}
.xf-panel{border-top:6px solid var(--k)}
.xf-sel{border:2px solid var(--k);border-radius:8px;padding:8px;min-width:220px;font-weight:600}
.xf-sub{display:flex;gap:6px;flex-wrap:wrap;margin:10px 0;border-bottom:3px solid var(--k)}
.xf-sub button{border:1px solid var(--k);border-bottom:0;border-radius:8px 8px 0 0;background:#fff;color:var(--k)}
.xf-sub button.on{background:var(--k);color:#fff}
.xf-card{border:1px solid #ddd;border-left:6px solid var(--k);border-radius:8px;padding:8px 12px;margin:10px 0}`;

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
  m.innerHTML=`<style>${CSS}</style><div style="--k:${COLORS[step]}"><div class="box noprint"><p><button data-home>← All exams</button> <b>${esc(k)}</b></p><div class="xf-tabs">${STEPS.map((t,i)=>`<button data-step="${i}" style="--k:${COLORS[i]}" class="${i===step?'on':''}">${ICONS[i]}<br>${i+1}. ${t}</button>`).join('')}</div></div><div class="box noprint xf-panel"><div class="xf-title">${ICONS[step]} ${STEPS[step]}</div><div id="body"></div></div><div class="box noprint xf-panel" id="act"></div><div class="box" id="res"></div><p class="noprint">${step?'<button data-go="-1">← Back</button> ':''}${step<5?'<button class="go" data-go="1">Next →</button>':''}</p></div>`;
  $('[data-home]').onclick=list;
  m.querySelectorAll('[data-step]').forEach(b=>b.onclick=()=>open(k,+b.dataset.step));
  m.querySelectorAll('[data-go]').forEach(b=>b.onclick=()=>open(k,step+ +b.dataset.go));
  const body=$('#body'),act=$('#act');act.hidden=true;
  const pick=(label,fn,box=body)=>{box.insertAdjacentHTML('beforeend',`<p>${label}</p><select class="xf-sel" data-c><option value="">Choose a class ▾</option>${l.map((e,i)=>`<option value="${i}">${esc(name(e))}${e.locked?' 🔒':''}</option>`).join('')}</select>`);
   box.querySelector('[data-c]').onchange=ev=>{const e=l[ev.target.value];if(e)fn(e)}};
  const subtabs=(names,fns)=>{body.innerHTML=`<div class="xf-sub">${names.map((t,i)=>`<button data-t="${i}">${t}</button>`).join('')}</div><div data-pane></div>`;
   const go=i=>{body.querySelectorAll('[data-t]').forEach((x,j)=>x.classList.toggle('on',i===j));m.querySelectorAll('details.box').forEach(x=>x.remove());act.hidden=true;act.innerHTML='';$('#res').innerHTML='';const p=body.querySelector('[data-pane]');p.innerHTML='';fns[i](p)};
   body.querySelectorAll('[data-t]').forEach(b=>b.onclick=()=>go(+b.dataset.t));go(0)};
  const settings=part=>import('./examsetup.js').then(x=>x.setupBox($('#res'),{db,all:l,esc,say,fail,part,done:async()=>{const d=await getDocs(collection(db,'exams'));all.splice(0,all.length,...d.docs.map(examData));open(k,step)}})).catch(fail);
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
  if(step===2)subtabs(['Import date sheet','Total marks','Print papers'],[
   p=>import('./datesheet.js').then(x=>x.importBox(p,{db,S,all,k,esc,say,fail,addClasses:c.addClasses,done:()=>open(k,3)})).catch(fail),
   ()=>{m.querySelector('#body').insertAdjacentHTML('beforeend','<style data-tm>details.box th:nth-child(n+3),details.box td:nth-child(n+3){display:none}</style>');settings('sheet')},
   p=>pick('Date sheet, roll number slips, attendance sheet and award list.',e=>show(e,['aw','at','ds','sl']),p)]);
  if(step===3){
   body.innerHTML='<p><button data-grp>Subject groups (Science, Arts …)</button></p>';
   body.querySelector('[data-grp]').onclick=()=>import('./groups.js').then(x=>x.groups($('#res'),{db,S,esc,say,fail})).catch(fail);
   pick('✏️ Subjects come from the imported date sheet. Choose a class only if you need to change, add or remove one, then press Save setup.',e=>c.edit(e).then(()=>$('#res').scrollIntoView()).catch(fail));
  }
  if(step===4)marks(k,l,body).catch(fail);
  if(step===5)subtabs(['Class result','Reports','School summary'],[
   p=>pick('Result statement, result cards, promotion and lock.',e=>show(e,['st','cd','pm','lk']),p),
   ()=>c.reports(),
   ()=>c.summary(k).catch(fail)]);
 }

 async function marks(k,l,body){
  body.textContent='Loading…';
  const got=await Promise.all(l.map(e=>getDocs(query(collection(db,'examMarks'),where('examId','==',e.id)))));
  if(!body.isConnected)return;
  body.innerHTML=`<p>✓ = marks saved (number of students). Press a subject to enter or change marks.</p><select class="xf-sel" data-f><option value="">All classes ▾</option>${l.map((e,i)=>`<option value="${i}">${esc(name(e))}</option>`).join('')}</select>`+l.map((e,i)=>{const n={};got[i].forEach(d=>n[d.data().subject]=Object.values(d.data().marks||{}).filter(v=>v!=='').length);
   return`<div class="xf-card" data-card="${i}"><b>${esc(name(e))}</b>${e.locked?' 🔒':''}<br>${e.papers.map((p,j)=>`<button data-e="${i}" data-p="${j}" class="${n[p.s]?'go':''}">${n[p.s]?'✓ ':''}${esc(p.s)}${n[p.s]?` (${n[p.s]})`:''}</button>`).join(' ')}</div>`}).join('');
  body.querySelector('[data-f]').onchange=ev=>body.querySelectorAll('[data-card]').forEach(x=>x.hidden=!!ev.target.value&&x.dataset.card!==ev.target.value);
  body.querySelectorAll('[data-e]').forEach(b=>b.onclick=()=>{const e=l[b.dataset.e];c.entry(e,e.papers[b.dataset.p].s).then(()=>$('#res').scrollIntoView()).catch(fail)});
 }
 list();
}
