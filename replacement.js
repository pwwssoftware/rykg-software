import {doc,getDocs,collection,setDoc} from "./db.js";
import {NP,parseCell,keyName} from "./tt-core.js";

export async function replacement({res,D,db,me,esc,say,fail}){
 const edit=['admin','timetable'].includes(me.role);
 res.innerHTML='<div class="load">Loading…</div>';
 const all=(await getDocs(collection(db,'replacements'))).docs.map(d=>d.data());
 const table=(h,rows)=>`<table class="grid-t" style="width:100%;border-collapse:collapse"><tr>${h.map(x=>`<th style="border:1px solid #777">${x}</th>`).join('')}</tr>${rows.map(r=>`<tr>${r.map(v=>`<td style="border:1px solid #777;padding:4px">${v}</td>`).join('')}</tr>`).join('')}</table>`;
 res.innerHTML=`<div class="noprint"><h3>Teacher replacement</h3><label>Date <input type="date" id="rd" value="${new Date().toLocaleDateString('en-CA')}"></label> <label>Record month <input type="month" id="rm" value="${new Date().toLocaleDateString('en-CA').slice(0,7)}"></label> <button id="rec">Show record</button></div><div id="rb"></div><div id="rs"></div>`;
 const $=s=>res.querySelector(s),body=$('#rb'),out=$('#rs');
 const tools='<p class="noprint"><button id="pp">Print / PDF</button> <button id="px">Export Excel</button> <button id="pw">Share on WhatsApp</button></p>';
 const bind=()=>{out.querySelector('#pp').onclick=()=>print();out.querySelector('#px').onclick=()=>XLSX.writeFile(XLSX.utils.table_to_book(out.querySelector('table'),{raw:true}),'replacement.xlsx');out.querySelector('#pw').onclick=e=>share(e.target,out.querySelector('.ttp'),'Replacement periods')};
 const counts=except=>{const n={};all.filter(a=>a.date!==except).forEach(a=>a.slots.forEach(s=>s.sub&&(n[s.sub]=(n[s.sub]||0)+1)));return n};

 function proforma(a){
  out.innerHTML=a?`<div class="ttp" style="background:#fff;color:#000">${banner(D.repTitle||'Replacement Periods',a.date.split('-').reverse().join('.')+' | Teachers on leave: '+a.leave.join(', '))}${table(['Period','Class','Subject','Teacher on leave','Replacement teacher','Signature'],a.slots.map(s=>[s.p,esc(cl(...s.cls.split('|'))),esc(s.subject),esc(s.absent),esc(s.sub||'—'),'']))}<p>${esc(D.repNote||'')}</p><p class="sg"><span>Time Table In-charge</span><span>Principal</span></p></div>${tools}`:'<p>No replacement sheet saved for this date.</p>';
  if(a)bind();
 }

 async function day(){
  const date=$('#rd').value;out.innerHTML='';body.innerHTML='';if(!date)return;
  const dn=new Date(date+'T12:00').getDay(),saved=all.find(a=>a.date===date);
  if(!dn||D.holidays.includes(date)){body.innerHTML='<p>This date is a Sunday or a government holiday.</p>';return}
  if(!edit){proforma(saved);return}
  // suggest teachers marked Absent / Leave in staff attendance (admin and office records)
  let marked=[];
  if(!saved)try{const[st,att]=await Promise.all([getDocs(collection(db,'staff')),getDocs(collection(db,'staffAttendance'))]);
   const off=new Set(att.docs.map(d=>d.data()).filter(a=>a.month===date.slice(0,7)&&['A','L'].includes(a.d?.[date.slice(8)])).map(a=>a.emp));
   const people=st.docs.map(d=>d.data()),words=s=>String(s).toLowerCase().replace(/\b(ms|mrs|miss|mr)\b\.?/g,'').split(/\s+/).filter(Boolean);
   marked=D.teachers.filter(t=>{const hit=people.filter(p=>words(t.short).every(w=>words(p.name).includes(w)));return hit.length===1&&off.has(hit[0].emp)}).map(t=>t.short)}catch{}
  const on=new Set(saved?saved.leave:marked);
  body.innerHTML=`<p class="noprint"><b>Teachers on leave</b> (ticked from attendance where the name matches; please check)</p><div class="noprint" style="display:flex;flex-wrap:wrap;gap:6px 16px">${D.teachers.map(t=>`<label><input type="checkbox" value="${esc(t.short)}" ${on.has(t.short)?'checked':''}> ${esc(t.short)}</label>`).join('')}</div><p class="noprint"><button class="go" id="mk">Find replacements</button></p><div id="sl" class="noprint"></div>`;
  body.querySelector('#mk').onclick=()=>slots(date,dn,[...body.querySelectorAll(':checked')].map(x=>x.value),saved);
  if(saved){slots(date,dn,saved.leave,saved);proforma(saved)}
 }

 function slots(date,dn,leave,saved){
  if(!leave.length)return say('Tick the teachers on leave');
  const away=new Set(leave.map(keyName)),busy=Array.from({length:NP},()=>new Set()),list=[];
  const last=dn===5&&D.timings.rows.some(r=>r.label===String(NP)&&(r.fr===null||r.fr===''))?NP-1:NP;
  D.classes.forEach(c=>{for(let p=0;p<last;p++)parseCell(c.cells[p]).forEach(e=>{if(!e.teacher||dn<e.from||dn>e.to)return;busy[p].add(keyName(e.teacher));
   if(away.has(keyName(e.teacher)))list.push({p:p+1,cls:c.name+'|A',subject:e.subject,absent:e.teacher,sub:''})})});
  list.sort((a,b)=>a.p-b.p);
  const n=counts(date),taken=Array.from({length:NP},()=>new Set()),free=s=>D.teachers.map(t=>t.short).filter(t=>!away.has(keyName(t))&&!busy[s.p-1].has(keyName(t)));
  list.forEach(s=>{const old=saved?.slots.find(x=>x.p===s.p&&x.cls===s.cls&&x.absent===s.absent);
   const pick=old?old.sub:free(s).filter(t=>!taken[s.p-1].has(t)).sort((a,b)=>(n[a]||0)-(n[b]||0))[0]||'';
   s.sub=pick;if(pick){taken[s.p-1].add(pick);n[pick]=(n[pick]||0)+1}});
  const box=body.querySelector('#sl');
  box.innerHTML=list.length?table(['Period','Class','Subject','On leave','Replacement (periods so far)'],list.map((s,i)=>[s.p,esc(cl(...s.cls.split('|'))),esc(s.subject),esc(s.absent),`<select data-i="${i}"><option value="">— none —</option>${free(s).map(t=>`<option value="${esc(t)}" ${t===s.sub?'selected':''}>${esc(t)} (${counts(date)[t]||0})</option>`).join('')}</select>`]))+`<p><label>Sheet heading <input id="ti" value="${esc(D.repTitle||'Replacement Periods')}"></label></p><p><label>Note printed on the sheet<br><input id="no" style="width:100%" value="${esc(D.repNote||'')}"></label></p><button class="go" id="sv">Save replacement sheet</button>`:'<p>These teachers have no periods on this day.</p>';
  if(!list.length)return;
  box.querySelector('#sv').onclick=async()=>{
   box.querySelectorAll('[data-i]').forEach(x=>list[x.dataset.i].sub=x.value);
   if(new Set(list.filter(s=>s.sub).map(s=>s.p+s.sub)).size!==list.filter(s=>s.sub).length)return say('One teacher is given two classes in the same period');
   const a={date,leave,slots:list,by:me.name};
   D.repTitle=box.querySelector('#ti').value.trim();D.repNote=box.querySelector('#no').value.trim();
   try{await setDoc(doc(db,'replacements',date),a);await setDoc(doc(db,'timetable','main'),D);const i=all.findIndex(x=>x.date===date);i<0?all.push(a):all[i]=a;say('Saved');proforma(a)}catch(x){fail(x)}};
 }

 $('#rd').onchange=()=>day().catch(fail);
 $('#rec').onclick=()=>{const mo=$('#rm').value,n={};all.filter(a=>a.date.startsWith(mo)).forEach(a=>a.slots.forEach(s=>s.sub&&(n[s.sub]??=[]).push(a.date.slice(8)+' (P'+s.p+')')));
  body.innerHTML='';out.innerHTML=`<div class="ttp" style="background:#fff;color:#000">${banner('Replacement Record',mo)}${table(['Teacher','Periods','Dates (period)'],D.teachers.map(t=>t.short).sort((a,b)=>(n[b]?.length||0)-(n[a]?.length||0)).map(t=>[esc(t),n[t]?.length||0,esc((n[t]||[]).join(', '))]))}</div>${tools}`;bind()};
 await day();
}
