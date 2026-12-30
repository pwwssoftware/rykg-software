// Groups / combinations per class, and each student's one-time choice
import {doc,getDoc,getDocs,setDoc,collection,query,where} from "./db.js";

const list=v=>String(v||'').split(',').map(x=>x.trim()).filter(Boolean);
function starter(classes){
 const out=[],add=(cls,name,comp,el='',pick=0)=>out.push({id:cls+'-'+name,cls,name,comp:list(comp),el:list(el),pick,active:true});
 for(const c of ['9','10']){const base='Eng, Urdu, Isl (C), P.S, T.Q';
  add(c,'Science',base+', Math, Phy, Che','Bio, Comp.',1);
  add(c,'Arts',base,'Math, G. Sci, Comp., Civics, Education, H.Eco, Isl (E), Geo & Hist.',4)}
 for(const [c,x] of [['1st Year','Isl (C)'],['2nd Year','P.S']]){const base='Eng, Urdu, T.Q, '+x;
  add(c,'Pre-Medical',base+', Phy, Che, Bio');add(c,'Pre-Engineering',base+', Math, Phy, Che');
  add(c,'General Science',base+', Math','Phy, Statistics, Comp., Eco.',2);
  add(c,'Arts',base,'Civics, Education, Eco., Isl (E), Sociology, H.Eco, Lib. Science, Health & Physical Edu., Statistics, Comp.',3)}
 return out.filter(g=>classes.includes(g.cls));
}

export async function groups(m,{db,S,esc,say,fail}){
 const ref=doc(db,'groups','setup'),D=(await getDoc(ref)).data()||{on:[],list:[]},classes=S.classes.map(c=>c.name);
 const save=async()=>{await setDoc(ref,D);say('Saved')};
 const choiceDocs=async()=>(await getDocs(collection(db,'groups'))).docs.filter(d=>d.id!=='setup').map(d=>d.data());
 const draw=()=>{
  m.innerHTML=`<div class="box"><h3>Classes with groups</h3>${classes.map(c=>`<label style="display:inline-block;margin-right:12px"><input type="checkbox" data-on="${esc(c)}" ${D.on.includes(c)?'checked':''}> ${esc(c)}</label>`).join('')}
  ${D.list.length?'':'<p><button class="go" data-start>Add the usual groups (9, 10, 1st and 2nd Year)</button></p>'}</div>
  <div class="box"><h3>Groups</h3><table><tr><th>Class</th><th>Group</th><th>Compulsory</th><th>Electives</th><th></th></tr>${D.list.map((g,i)=>`<tr><td>${esc(g.cls)}</td><td>${esc(g.name)}${g.active?'':' (closed)'}</td><td>${esc(g.comp.join(', '))}</td><td>${g.pick?`Choose ${g.pick}: ${esc(g.el.join(', '))}`:''}</td><td><button data-ed="${i}">Edit</button> <button data-cl="${i}">${g.active?'Close':'Open'}</button> <button data-del="${i}">Delete</button></td></tr>`).join('')}</table><p><button data-ed="-1">New group</button></p><div data-form></div></div>
  <div class="box"><h3>Students' choices</h3><select data-sec><option value="">Select class</option>${S.classes.filter(c=>D.on.includes(c.name)).flatMap(c=>list(c.sections).map(s=>`<option value="${esc(c.name+'|'+s)}">${esc(c.name+' - '+s)}</option>`)).join('')}</select><div data-st></div></div>`;
  m.querySelectorAll('[data-on]').forEach(x=>x.onchange=()=>{D.on=[...m.querySelectorAll('[data-on]:checked')].map(y=>y.dataset.on);save().then(draw).catch(fail)});
  const st=m.querySelector('[data-start]');if(st)st.onclick=()=>{D.list=starter(classes);D.on=[...new Set(D.list.map(g=>g.cls))];save().then(draw).catch(fail)};
  m.querySelectorAll('[data-cl]').forEach(b=>b.onclick=()=>{const g=D.list[b.dataset.cl];g.active=!g.active;save().then(draw).catch(fail)});
  m.querySelectorAll('[data-del]').forEach(b=>b.onclick=async()=>{try{const g=D.list[b.dataset.del];
   if((await choiceDocs()).some(d=>Object.values(d.map||{}).some(v=>v.g===g.id)))return say('Students are in this group. Close it instead.');
   if(!await ask(`Delete ${g.cls} ${g.name}?`,{danger:true}))return;D.list.splice(b.dataset.del,1);await save();draw()}catch(x){fail(x)}});
  m.querySelectorAll('[data-ed]').forEach(b=>b.onclick=()=>{const i=+b.dataset.ed,g=D.list[i]||{cls:classes[0],name:'',comp:[],el:[],pick:0},f=m.querySelector('[data-form]');
   f.innerHTML=`<form class="fgrid"><label>Class<select id="gc" ${i<0?'':'disabled'}>${classes.map(c=>`<option ${c===g.cls?'selected':''}>${esc(c)}</option>`).join('')}</select></label><label>Group name<input id="gn" required value="${esc(g.name)}"></label><label>Compulsory subjects (commas)<input id="gm" value="${esc(g.comp.join(', '))}"></label><label>Elective subjects (commas)<input id="ge" value="${esc(g.el.join(', '))}"></label><label>How many electives each student takes<input id="gp" type="number" min="0" value="${g.pick}"></label><button class="go">Save group</button></form>`;
   f.querySelector('form').onsubmit=e=>{e.preventDefault();const v=k=>f.querySelector(k).value,el=list(v('#ge')),pick=+v('#gp');
    if(pick>el.length)return say('Not enough elective subjects');
    const n={id:g.id||Date.now().toString(36),cls:v('#gc'),name:v('#gn').trim(),comp:list(v('#gm')),el,pick,active:g.active??true};
    if(i<0)D.list.push(n);else D.list[i]=n;save().then(draw).catch(fail)}});
  m.querySelector('[data-sec]').onchange=e=>students(e.target.value).catch(fail);
 };
 async function students(key){
  const box=m.querySelector('[data-st]');box.innerHTML='';if(!key)return;
  const [cls,sec]=key.split('|'),cref=doc(db,'groups',encodeURIComponent('choice_'+cls+'_'+sec));
  const [snap,old]=await Promise.all([getDocs(query(collection(db,'students'),where('cls','==',cls),where('sec','==',sec))),getDoc(cref)]);
  const rows=snap.docs.map(d=>({id:d.id,...d.data()})).sort(byStudent),map=old.data()?.map||{},gs=D.list.filter(g=>g.cls===cls);
  box.innerHTML=`<table><tr><th>Roll</th><th>Name</th><th>Group</th><th>Electives</th></tr>${rows.map(r=>`<tr data-id="${r.id}"><td>${esc(r.roll)}</td><td>${esc(r.name)}</td><td><select><option value="">—</option>${gs.filter(g=>g.active||map[r.id]?.g===g.id).map(g=>`<option value="${esc(g.id)}" ${map[r.id]?.g===g.id?'selected':''}>${esc(g.name)}</option>`).join('')}</select></td><td></td></tr>`).join('')}</table><button class="go">Save choices</button>`;
  box.querySelectorAll('[data-id]').forEach(tr=>{const sel=tr.querySelector('select'),show=()=>{const g=gs.find(x=>x.id===sel.value),had=map[tr.dataset.id]?.e||[];
    tr.cells[3].innerHTML=g?.pick?g.el.map(s=>`<label style="display:inline-block;margin-right:8px"><input type="checkbox" value="${esc(s)}" ${had.includes(s)?'checked':''}>${esc(s)}</label>`).join(''):''};sel.onchange=show;show()});
  box.querySelector('.go').onclick=async()=>{const next={},bad=[];
   box.querySelectorAll('[data-id]').forEach(tr=>{const g=gs.find(x=>x.id===tr.querySelector('select').value);if(!g)return;
    const e=[...tr.querySelectorAll('input:checked')].map(x=>x.value);if(e.length!==g.pick)bad.push(tr.cells[1].textContent);next[tr.dataset.id]={g:g.id,e}});
   if(bad.length)return say('Wrong number of electives: '+bad.join(', '));
   try{await setDoc(cref,{cls,sec,map:next});Object.keys(map).forEach(k=>delete map[k]);Object.assign(map,next);say('Saved')}catch(x){fail(x)}};
 }
 draw();
}
