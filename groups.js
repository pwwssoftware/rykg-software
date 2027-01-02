import {SUBJECTS} from "./tests.js";
// Groups / combinations per class, and each student's one-time choice
import {doc,getDoc,getDocs,setDoc,collection,query,where} from "./db.js";

const list=v=>String(v||'').split(',').map(x=>x.trim()).filter(Boolean);
function starter(classes){
 const out=[],add=(cls,name,comp,el)=>out.push({id:cls+'-'+name,cls,name,comp:list(comp),el:list(el),active:true});
 for(const c of ['9','10']){const base='Eng, Urdu, Isl (C), P.S, T.Q',sci=base+', Math, Phy, Che';
  add(c,'Science (Biology)',sci,'Bio');add(c,'Science (Computer)',sci,'Comp.');add(c,'Arts',base,'G. Sci, Comp., Civics, Education')}
 for(const [c,x] of [['1st Year','Isl (C)'],['2nd Year','P.S']]){const base='Eng, Urdu, T.Q, '+x;
  add(c,'Pre-Medical',base,'Phy, Che, Bio');add(c,'Pre-Engineering',base,'Math, Phy, Che');
  add(c,'General Science',base,'Math, Statistics, Comp.');add(c,'Arts',base,'Civics, Education, Eco.')}
 return out.filter(g=>classes.includes(g.cls));
}
// old groups that still offer a choice must be edited once
const old=g=>g.pick>0&&g.el.length>g.pick;

export async function groups(m,{db,S,esc,say,fail}){
 const ref=doc(db,'groups','setup'),D=(await getDoc(ref)).data()||{on:[],list:[]},classes=S.classes.map(c=>c.name);
 const exams=(await getDocs(collection(db,'exams'))).docs.map(d=>({cls:d.data().cls,papers:d.data().papers||[]}));
 const save=async()=>{await setDoc(ref,D);say('Saved')};
 const choiceDocs=async()=>(await getDocs(collection(db,'groups'))).docs.filter(d=>d.id!=='setup').map(d=>d.data());
 const draw=()=>{
  m.innerHTML=`<div class="box"><h3>Classes with groups</h3>${classes.map(c=>`<label style="display:inline-block;margin-right:12px"><input type="checkbox" data-on="${esc(c)}" ${D.on.includes(c)?'checked':''}> ${esc(c)}</label>`).join('')}
  ${D.list.length?'':'<p><button class="go" data-start>Add the usual groups (9, 10, 1st and 2nd Year)</button></p>'}</div>
  <div class="box"><h3>Groups</h3><table><tr><th>Class</th><th>Group</th><th>Compulsory</th><th>Electives</th><th></th></tr>${D.list.map((g,i)=>`<tr><td>${esc(g.cls)}</td><td>${esc(g.name)}${g.active?'':' (closed)'}</td><td>${esc(g.comp.join(', '))}</td><td>${esc(g.el.join(', '))}${old(g)?'<br><b style="color:#c00">Edit: keep only this group’s subjects</b>':''}</td><td><button data-ed="${i}">Edit</button> <button data-cl="${i}">${g.active?'Close':'Open'}</button> <button data-del="${i}">Delete</button></td></tr>`).join('')}</table><p><button data-ed="-1">New group</button></p><div data-form></div></div>
  <div class="box"><h3>Students' choices</h3><select data-sec><option value="">Select class</option>${S.classes.filter(c=>D.on.includes(c.name)).flatMap(c=>list(c.sections).map(s=>`<option value="${esc(c.name+'|'+s)}">${esc(c.name+' - '+s)}</option>`)).join('')}</select><div data-st></div></div>`;
  m.querySelectorAll('[data-on]').forEach(x=>x.onchange=()=>{D.on=[...m.querySelectorAll('[data-on]:checked')].map(y=>y.dataset.on);save().then(draw).catch(fail)});
  const st=m.querySelector('[data-start]');if(st)st.onclick=()=>{D.list=starter(classes);D.on=[...new Set(D.list.map(g=>g.cls))];save().then(draw).catch(fail)};
  m.querySelectorAll('[data-cl]').forEach(b=>b.onclick=()=>{const g=D.list[b.dataset.cl];g.active=!g.active;save().then(draw).catch(fail)});
  m.querySelectorAll('[data-del]').forEach(b=>b.onclick=async()=>{try{const g=D.list[b.dataset.del];
   if((await choiceDocs()).some(d=>Object.values(d.map||{}).some(v=>v.g===g.id)))return say('Students are in this group. Close it instead.');
   if(!await ask(`Delete ${g.cls} ${g.name}?`,{danger:true}))return;D.list.splice(b.dataset.del,1);await save();draw()}catch(x){fail(x)}});
  m.querySelectorAll('[data-ed]').forEach(b=>b.onclick=()=>{const i=+b.dataset.ed,g=D.list[i]||{cls:classes[0],name:'',comp:[],el:[]},f=m.querySelector('[data-form]');
   f.innerHTML=`<form class="fgrid"><label>Class<select id="gc" ${i<0?'':'disabled'}>${classes.map(c=>`<option ${c===g.cls?'selected':''}>${esc(c)}</option>`).join('')}</select></label><label>Group name<input id="gn" required value="${esc(g.name)}"></label><div data-subs style="grid-column:1/-1;overflow-x:auto"></div><label>نیا مضمون (صرف اگر فہرست میں نہ ہو)<input id="nw"></label><button type="button" data-addsub>+ فہرست میں شامل کریں</button><button class="go">Save group</button></form>`;
   // subjects are ticked, not typed, so they are spelled the same as in the exam and date sheet
   const q=k=>f.querySelector(k),pick={comp:new Set(g.comp),el:new Set(g.el)},extra=[];
   const table=()=>{const inExam=[...new Set(exams.filter(e=>e.cls===q('#gc').value).flatMap(e=>e.papers.map(p=>p.s)))];
    // an older short form that means the same subject moves to the exam's spelling
    for(const set of Object.values(pick))for(const x of [...set]){const y=inExam.find(n=>subName(n)===subName(x));if(y&&y!==x){set.delete(x);set.add(y)}}
    const chosen=[...pick.comp,...pick.el],rows=[...new Set([...inExam,...chosen,...extra,...SUBJECTS])];
    q('[data-subs]').innerHTML=`<table><tr><th>Subject</th><th>لازمی / Compulsory</th><th>اختیاری / Elective</th></tr>${rows.map(n=>`<tr><td>${esc(n)}${inExam.length&&chosen.includes(n)&&!inExam.includes(n)?' <b style="color:#c00">امتحان میں نہیں</b>':''}</td>${['comp','el'].map(k=>`<td><input type="checkbox" data-k="${k}" value="${esc(n)}" ${pick[k].has(n)?'checked':''}></td>`).join('')}</tr>`).join('')}</table>`;
    q('[data-subs]').querySelectorAll('[data-k]').forEach(c=>c.onchange=()=>{const k=c.dataset.k,o=k==='comp'?'el':'comp';
     if(c.checked){pick[k].add(c.value);pick[o].delete(c.value)}else pick[k].delete(c.value);table()})};
   table();q('#gc').onchange=table;
   q('[data-addsub]').onclick=()=>{const t=subName(q('#nw').value);if(!t)return;extra.push(t);q('#nw').value='';table()};
   f.querySelector('form').onsubmit=e=>{e.preventDefault();
    const n={id:g.id||Date.now().toString(36),cls:q('#gc').value,name:q('#gn').value.trim(),comp:[...pick.comp],el:[...pick.el],active:g.active??true};
    if(!n.comp.length&&!n.el.length)return say('Tick at least one subject');
    if(i<0)D.list.push(n);else D.list[i]=n;save().then(draw).catch(fail)}});
  m.querySelector('[data-sec]').onchange=e=>students(e.target.value).catch(fail);
 };
 async function students(key){
  const box=m.querySelector('[data-st]');box.innerHTML='';if(!key)return;
  const [cls,sec]=key.split('|'),cref=doc(db,'groups',encodeURIComponent('choice_'+cls+'_'+sec));
  const [snap,old]=await Promise.all([getDocs(query(collection(db,'students'),where('cls','==',cls),where('sec','==',sec))),getDoc(cref)]);
  const rows=snap.docs.map(d=>({id:d.id,...d.data()})).sort(byStudent),map=old.data()?.map||{},gs=D.list.filter(g=>g.cls===cls);
  const options=(id,first)=>`<option value="">${first}</option>`+gs.filter(g=>g.active||id===g.id).map(g=>`<option value="${esc(g.id)}" ${id===g.id?'selected':''}>${esc(g.name)}</option>`).join('');
  box.innerHTML=`<p><label>Set the whole class to <select data-allg>${options('','—')}</select></label></p><table><tr><th>Roll</th><th>Name</th><th>Group</th><th>Subjects</th></tr>${rows.map(r=>`<tr data-id="${r.id}"><td>${esc(r.roll)}</td><td>${esc(r.name)}</td><td><select>${options(map[r.id]?.g,'—')}</select></td><td></td></tr>`).join('')}</table><button class="go">Save choices</button>`;
  const trs=[...box.querySelectorAll('[data-id]')],show=tr=>{const g=gs.find(x=>x.id===tr.querySelector('select').value);tr.cells[3].textContent=g?[...g.comp,...g.el].join(', '):''};
  trs.forEach(tr=>{tr.querySelector('select').onchange=()=>show(tr);show(tr)});
  box.querySelector('[data-allg]').onchange=e=>{if(e.target.value)trs.forEach(tr=>{tr.querySelector('select').value=e.target.value;show(tr)})};
  box.querySelector('.go').onclick=async()=>{const next={};trs.forEach(tr=>{const g=tr.querySelector('select').value;if(g)next[tr.dataset.id]={g}});
   try{await setDoc(cref,{cls,sec,map:next});Object.keys(map).forEach(k=>delete map[k]);Object.assign(map,next);say('Saved')}catch(x){fail(x)}};
 }
 draw();
}
