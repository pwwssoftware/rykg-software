import {doc,getDoc,getDocs,collection,query,where,setDoc,deleteDoc} from "./db.js";

export const SUBJECTS=['Eng','Urdu','Math','G. Sci','Comp.','Isl (C)','Isl (E)','P.S','Geo & Hist.','Phy','Che','Bio','G.K','N.Q','T.Q','Health & Physical Edu.','Sociology','Statistics','Lib. Science','Education','Civics','Eco.','H.Eco','Agri','Electricity','Wood Works'];
const TERMS=['1st Term','Mid Term','Annual','Pre-Board','December Test'];
const grade=p=>p>=80?'A+':p>=70?'A':p>=60?'B':p>=50?'C':p>=40?'D':'F';

export async function tests(m,{db,S,me,esc,say,fail}){
 const boss=['admin','exam'].some(r=>rolesOf(me).includes(r)),ref=collection(db,'tests'),teach=me.teach||[];
 if(!boss&&!teach.length){m.innerHTML='<div class="box">No subjects are assigned to you. Ask the admin.</div>';return}
 m.innerHTML='<div class="box load">Loading…</div>';
 const snaps=boss?[await getDocs(ref)]:await Promise.all(teach.map(k=>{const[c,s,j]=k.split('|');return getDocs(query(ref,where('cls','==',c),where('sec','==',s),where('subject','==',j)))}));
 const all=snaps.flatMap(s=>s.docs.map(d=>({id:d.id,...d.data()})));
 const subjectsFor=c=>{const line=(S.classSubjects||'').split('\n').find(l=>l.split(':')[0].trim()===c);return line?line.slice(line.indexOf(':')+1).split(',').map(x=>x.trim()).filter(Boolean):SUBJECTS};
 const slots=boss?S.classes.flatMap(c=>c.sections.split(',').map(x=>x.trim()).filter(Boolean).flatMap(s=>subjectsFor(c.name).map(j=>[c.name,s,j].join('|')))):teach;
 const label=k=>k.split('|').join(' – ');
 const opts=(a,first)=>`<option value="">${first}</option>`+a.map(x=>`<option value="${esc(x)}">${esc(label(x))}</option>`).join('');
 const table=(head,rows)=>`<table><tr>${head.map(h=>`<th>${h}</th>`).join('')}</tr>${rows.map(r=>`<tr>${r.map(v=>`<td>${esc(v)}</td>`).join('')}</tr>`).join('')}</table>`;
 const show=(title,html)=>{const box=m.querySelector('#res');box.innerHTML=`${banner(title)}${html}<p class="noprint"><button id="pr">Print / PDF</button> <button id="xl">Export Excel</button></p>`;
  chart(box.querySelector('table'));
  box.querySelector('#pr').onclick=()=>print();box.querySelector('#xl').onclick=()=>XLSX.writeFile(XLSX.utils.table_to_book(box.querySelector('table'),{raw:true}),'report.xlsx')};

 // admission numbers of students marked as left (or otherwise not Active) in a class
 const gone=async(cls,sec)=>{const snap=await getDocs(query(collection(db,'students'),where('cls','==',cls),where('sec','==',sec)));
  return new Set(snap.docs.map(d=>d.data()).filter(s=>(s.status||'Active')!=='Active').map(s=>String(s.adm)))};

 function home(){
  const month=new Date().toLocaleDateString('en-CA').slice(0,7);
  m.innerHTML=`<div class="box noprint"><label>Class <select id="tc"><option value="">Select class</option>${[...new Set(slots.map(k=>k.split('|').slice(0,2).join('|')))].map(k=>`<option value="${esc(k)}">${esc(cl(...k.split('|')))}</option>`).join('')}</select></label> <label>Subject <select id="tj"><option value="">Select subject</option></select></label> <button class="go" id="new">Enter marks</button> <button id="cs">Class test summary</button></div>
  <div class="box noprint"><label>Month <input type="month" id="mon" value="${month}"></label> <label>Term <select id="tr"><option value="">All terms</option>${TERMS.map(x=>`<option>${x}</option>`).join('')}</select></label> <label>Summary by <select id="by"><option value="subject">Subject</option><option value="class">Class</option><option value="byName">Teacher</option></select></label> <button id="list">Tests</button> <button id="sum">Summary</button> <button id="weak">Weak students</button> <button id="prog">Student progress</button></div><div class="box" id="res"></div>`;
  const $=s=>m.querySelector(s),inMonth=()=>all.filter(t=>t.date.startsWith($('#mon').value)&&(!$('#tr').value||t.term===$('#tr').value)).sort((a,b)=>b.date.localeCompare(a.date));
  $('#tc').onchange=()=>$('#tj').innerHTML='<option value="">Select subject</option>'+slots.filter(k=>k.startsWith($('#tc').value+'|')).map(k=>`<option>${esc(k.split('|')[2])}</option>`).join('');
  $('#new').onclick=()=>$('#tc').value&&$('#tj').value?entry($('#tc').value+'|'+$('#tj').value).catch(fail):say('Select a class and subject');
  $('#cs').onclick=()=>{const [cls,sec]=$('#tc').value.split('|'),subject=$('#tj').value;if(!cls)return say('Select a class');
   import('./testsummary.js').then(x=>x.classSummary($('#res'),{db,cls,sec,subject,tests:all,esc,say,fail})).catch(fail)};
  const listing=()=>{const l=inMonth();$('#res').innerHTML=`<p>${l.length} tests</p>`+l.map(t=>`<p><button data-t="${esc(t.id)}">${esc(t.date)} · ${esc(label([t.cls,t.sec,t.subject].join('|')))} · ${esc(t.type)}</button></p>`).join('');
   m.querySelectorAll('[data-t]').forEach(b=>b.onclick=()=>sheet(all.find(t=>t.id===b.dataset.t)))};
  $('#list').onclick=listing;
  $('#sum').onclick=()=>{const by=$('#by').value,g={};inMonth().forEach(t=>{const k=by==='class'?cl(t.cls,t.sec):t[by];g[k]??={n:0,p:[]};g[k].n++;Object.values(t.marks).forEach(x=>x.m!=='A'&&g[k].p.push(x.m/t.total*100))});
   show(`${$('#by').selectedOptions[0].text}-wise summary | ${$('#tr').value||'All terms'} | ${$('#mon').value||'All dates'}`,table([$('#by').selectedOptions[0].text,'Tests','Entries','Average %','Pass %'],Object.entries(g).map(([k,v])=>[k,v.n,v.p.length,v.p.length?(v.p.reduce((a,b)=>a+b,0)/v.p.length).toFixed(1):'-',v.p.length?(v.p.filter(x=>x>=40).length/v.p.length*100).toFixed(1):'-'])))};
  const totals=list=>{const o={};list.forEach(t=>Object.entries(t.marks).forEach(([adm,x])=>{if(x.m==='A')return;const k=[t.cls,t.sec,t.subject,adm].join('|');o[k]??={t,x,adm,got:0,max:0};o[k].got+=x.m;o[k].max+=t.total}));return Object.values(o)};
  $('#weak').onclick=async()=>{const left={};try{for(const t of inMonth())left[t.cls+'|'+t.sec]??=await gone(t.cls,t.sec)}catch(x){return fail(x)}
   show('Below 40% in '+$('#mon').value,table(['Class','Section','Subject','Roll','Name','%'],totals(inMonth()).filter(v=>v.got/v.max<0.4&&!left[v.t.cls+'|'+v.t.sec].has(v.adm)).map(v=>[v.t.cls,v.t.sec,v.t.subject,v.x.r,v.x.n,(v.got/v.max*100).toFixed(1)])))};
  $('#prog').onclick=async()=>{const q=await ask('Admission number',{input:true});if(!q)return;const l=all.filter(t=>t.marks[q.trim()]).sort((a,b)=>a.date.localeCompare(b.date));if(!l.length)return say('No tests found');
   show('Progress: '+l[0].marks[q.trim()].n,table(['Date','Subject','Type','Marks','Total','%'],l.map(t=>{const x=t.marks[q.trim()];return[t.date,t.subject,t.type,x.m,t.total,x.m==='A'?'-':(x.m/t.total*100).toFixed(1)]})))};
  listing();
 }

 async function sheet(t){
  let left=new Set();try{left=await gone(t.cls,t.sec)}catch(x){fail(x)}
  const rows=Object.entries(t.marks).filter(([adm])=>!left.has(adm)).map(e=>e[1]).sort((a,b)=>byStudent({name:a.n,roll:a.r},{name:b.n,roll:b.r}));
  const ranked=rows.filter(x=>x.m!=='A').map(x=>x.m).sort((a,b)=>b-a);
  show(`${label([t.cls,t.sec,t.subject].join('|'))} | ${t.term||''} ${t.type} test | ${t.date} | ${t.topic} | Total ${t.total} | Teacher: ${t.byName}`,
   table(['Roll','Name','Marks','%','Grade','Position','Result'],rows.map(x=>{if(x.m==='A')return[x.r,x.n,'Absent','-','-','-','Absent'];const p=x.m/t.total*100;return[x.r,x.n,x.m,p.toFixed(1),grade(p),ranked.indexOf(x.m)+1,p>=40?'Pass':'Fail']})));
  const box=m.querySelector('#res p.noprint');
  box.insertAdjacentHTML('beforeend',' <button id="ed">Edit</button> <button id="del">Delete</button>');
  box.querySelector('#ed').onclick=()=>entry([t.cls,t.sec,t.subject].join('|'),t).catch(fail);
  box.querySelector('#del').onclick=async()=>{if(!await ask('Delete this test?',{danger:true}))return;try{await deleteDoc(doc(db,'tests',t.id));all.splice(all.indexOf(t),1);home()}catch(x){fail(x)}};
 }

 async function entry(slot,t){
  const[cls,sec,subject]=slot.split('|');
  m.innerHTML='<div class="box load">Loading students…</div>';
  const snap=await getDocs(query(collection(db,'students'),where('cls','==',cls),where('sec','==',sec)));
  const ids=new Map(),all12=snap.docs.map(d=>{const s=d.data();ids.set(s,d.id);return s}).filter(s=>(s.status||'Active')==='Active').sort(byStudent);
  // group classes: only the students whose group has this subject
  let list=all12,note='';
  const G=(await getDoc(doc(db,'groups','setup'))).data();
  if(G?.on.includes(cls)){
   const map=(await getDoc(doc(db,'groups',encodeURIComponent('choice_'+cls+'_'+sec)))).data()?.map||{};
   const gs=G.list.filter(g=>g.cls===cls),has=g=>[...g.comp,...g.el].some(x=>subName(x)===subName(subject)),groupOf=s=>gs.find(g=>g.id===map[ids.get(s)]?.g);
   const some=gs.some(has)&&!gs.every(has),none=all12.filter(s=>!groupOf(s)).length;
   // students already marked in a saved test stay on it
   list=all12.filter(s=>{const g=groupOf(s);return t?.marks[s.adm]||(g?has(g):!some)});
   if(none&&some)note=`${none} student(s) have no group and may be missing. Ask the exam branch to set Students' choices.`;
  }
  m.innerHTML=`<form class="box"><h3>${esc(label(slot))}</h3>
  <label>Term<select id="te">${TERMS.map(x=>`<option ${t?.term===x?'selected':''}>${x}</option>`).join('')}</select></label>
  <label>Test type<select id="ty"><option>Weekly</option><option ${t?.type==='Monthly'?'selected':''}>Monthly</option></select></label>
  <label>Date<input type="date" id="dt" required value="${esc(t?.date||new Date().toLocaleDateString('en-CA'))}"></label>
  <label>Topic<input id="tp" value="${esc(t?.topic||'')}"></label>
  <label>Total marks<input type="number" id="tm" min="1" required value="${t?.total||''}"></label>
  <p>Enter marks, or A for absent.</p>${note?`<p style="color:#b00"><b>${esc(note)}</b></p>`:''}<table>${list.map((s,i)=>`<tr><td>${esc(s.roll)}</td><td>${esc(s.name)}</td><td><input data-i="${i}" size="5" required inputmode="decimal" value="${esc(t?.marks[s.adm]?.m??'')}"> <button type="button" data-ab="${i}" title="Absent">A</button></td></tr>`).join('')}</table>
  <p><button class="go" ${list.length?'':'disabled'}>Save test</button> <button type="button" id="no">Cancel</button></p></form>`;
  m.querySelector('#no').onclick=home;
  m.querySelector('form').onsubmit=async e=>{e.preventDefault();
   const v=id=>m.querySelector(id).value,total=+v('#tm'),marks={};
   for(const inp of m.querySelectorAll('[data-i]')){const s=list[inp.dataset.i],raw=inp.value.trim(),n=Number(raw),absent=raw.toUpperCase()==='A';
    if(!absent&&!(raw!==''&&n>=0&&n<=total))return say(`Roll ${s.roll}: enter 0 to ${total}, or A`);
    marks[s.adm]={n:s.name,r:s.roll||'',m:absent?'A':n}}
   const data={term:v('#te'),cls,sec,subject,type:v('#ty'),date:v('#dt'),topic:v('#tp'),total,marks,by:t?.by||me.id,byName:t?.byName||me.name};
   const r=t?doc(db,'tests',t.id):doc(ref);
   try{await setDoc(r,data);t?Object.assign(t,data):all.push({id:r.id,...data});say('Test saved');home();m.querySelector('#res').innerHTML='';sheet(t||all.at(-1))}catch(x){fail(x)}};
 }
 home();
}
document.addEventListener('click',e=>{const b=e.target.closest('button[data-ab]');if(!b)return;
 const all=[...b.form.querySelectorAll('input[data-i]')],i=all.findIndex(x=>x.dataset.i===b.dataset.ab),x=all[i];
 x.value=x.value.trim().toUpperCase()==='A'?'':'A';x.dispatchEvent(new Event('input',{bubbles:true}));
 (all[i+1]||b.form.querySelector('.go')).focus()});
