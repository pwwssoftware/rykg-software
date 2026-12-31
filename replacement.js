import {doc,getDocs,collection,setDoc} from "./db.js";
import {NP,parseCell,keyName} from "./tt-core.js";

export async function replacement({res,D,db,me,esc,say,fail}){
 const edit=['admin','timetable'].some(r=>rolesOf(me).includes(r));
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
  if(a){bind();if(edit)send(a).catch(fail)}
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
  body.querySelector('#mk').onclick=()=>slots(date,dn,[...body.querySelectorAll('input:checked')].map(x=>x.value),saved);
  if(saved){slots(date,dn,saved.leave,saved);proforma(saved)}
 }

 // time of a period on that weekday
 const when=(p,dn)=>{let t=(dn===5?D.timings.startFri:D.timings.startMT).split(':').reduce((h,m)=>h*60+ +m,0);const f=x=>Math.floor(x/60)+':'+String(x%60).padStart(2,'0');
  for(const r of D.timings.rows){const len=+(dn===5?r.fr:r.mt)||0;if(r.label===String(p))return f(t)+'–'+f(t+len);t+=len}return ''};
 // fairest free teacher: fewest periods overall, then fewest today, then the one who covered longest ago
 const lastDate=(t,date)=>all.reduce((d,a)=>a.date!==date&&a.date>d&&a.slots.some(x=>x.sub===t)?a.date:d,'');
 const best=(list,n,today,date)=>[...list].sort((a,b)=>(n[a]||0)-(n[b]||0)||(today[a]||0)-(today[b]||0)||lastDate(a,date).localeCompare(lastDate(b,date))||a.localeCompare(b))[0]||'';

 function slots(date,dn,leave,saved){
  if(!leave.length)return say('Tick the teachers on leave');
  const away=new Set(leave.map(keyName)),busy=Array.from({length:NP},()=>new Set()),list=[];
  const last=dn===5&&D.timings.rows.some(r=>r.label===String(NP)&&(r.fr===null||r.fr===''))?NP-1:NP;
  D.classes.forEach(c=>{for(let p=0;p<last;p++)parseCell(c.cells[p]).forEach(e=>{if(!e.teacher||dn<e.from||dn>e.to)return;busy[p].add(keyName(e.teacher));
   if(away.has(keyName(e.teacher)))list.push({p:p+1,cls:c.name+'|A',subject:e.subject,absent:e.teacher,sub:'',declined:[]})})});
  list.sort((a,b)=>a.p-b.p);
  const n=counts(date),today={},taken=Array.from({length:NP},()=>new Set());
  const free=x=>D.teachers.map(t=>t.short).filter(t=>!away.has(keyName(t))&&!busy[x.p-1].has(keyName(t)));
  const give=(x,t)=>{x.sub=t;if(t){taken[x.p-1].add(t);n[t]=(n[t]||0)+1;today[t]=(today[t]||0)+1}};
  list.forEach(x=>{const old=saved?.slots.find(o=>o.p===x.p&&o.cls===x.cls&&o.absent===x.absent);if(old){x.declined=old.declined||[];give(x,old.sub)}});
  // periods with the fewest free teachers are filled first
  list.filter(x=>!x.sub).sort((a,b)=>free(a).length-free(b).length).forEach(x=>give(x,best(free(x).filter(t=>!taken[x.p-1].has(t)&&!x.declined.includes(t)),n,today,date)));
  const box=body.querySelector('#sl');
  box.innerHTML=list.length?table(['Period','Class','Subject','On leave','Replacement (periods so far)','Not taken?'],list.map((x,i)=>[x.p,esc(cl(...x.cls.split('|'))),esc(x.subject),esc(x.absent),`<select data-i="${i}"><option value="">— none —</option>${free(x).map(t=>`<option value="${esc(t)}" ${t===x.sub?'selected':''}>${esc(t)} (${counts(date)[t]||0})</option>`).join('')}</select>${x.declined.length?`<br><small>Did not take: ${esc(x.declined.join(', '))}</small>`:''}`,`<button data-d="${i}">Give to next</button>`]))+`<p><label>Sheet heading <input id="ti" value="${esc(D.repTitle||'Replacement Periods')}"></label></p><p><label>Note printed on the sheet<br><input id="no" style="width:100%" value="${esc(D.repNote||'')}"></label></p><button class="go" id="sv">Save replacement sheet</button>`:'<p>These teachers have no periods on this day.</p>';
  if(!list.length)return;
  const read=()=>box.querySelectorAll('[data-i]').forEach(e=>list[e.dataset.i].sub=e.value);
  const save=async()=>{
   if(new Set(list.filter(x=>x.sub).map(x=>x.p+x.sub)).size!==list.filter(x=>x.sub).length)return say('One teacher is given two classes in the same period');
   const a={date,leave,slots:list,by:me.name};
   D.repTitle=box.querySelector('#ti').value.trim();D.repNote=box.querySelector('#no').value.trim();
   try{await setDoc(doc(db,'replacements',date),a);await setDoc(doc(db,'timetable','main'),D);const i=all.findIndex(o=>o.date===date);i<0?all.push(a):all[i]=a;say('Saved');slots(date,dn,leave,a);proforma(a)}catch(e){fail(e)}};
  box.querySelector('#sv').onclick=()=>{read();save()};
  box.querySelectorAll('[data-d]').forEach(b=>b.onclick=()=>{read();const x=list[b.dataset.d];if(!x.sub)return say('No teacher is assigned');
   x.declined.push(x.sub);const used=list.filter(o=>o!==x&&o.p===x.p).map(o=>o.sub),day={};list.forEach(o=>o!==x&&o.sub&&(day[o.sub]=(day[o.sub]||0)+1));
   const tot=counts(date);Object.entries(day).forEach(([t,v])=>tot[t]=(tot[t]||0)+v);
   x.sub=best(free(x).filter(t=>!used.includes(t)&&!x.declined.includes(t)),tot,day,date);
   say(x.sub?'Given to '+x.sub:'No other free teacher');save()});
 }

 // slip and WhatsApp message for each assigned teacher
 async function send(a){
  D.phones??={};
  try{const st=(await getDocs(collection(db,'staff'))).docs.map(d=>d.data()),w=v=>String(v).toLowerCase().replace(/\b(ms|mrs|miss|mr)\b\.?/g,'').split(/\s+/).filter(Boolean);
   D.teachers.forEach(t=>{const hit=st.filter(p=>w(t.short).every(k=>w(p.name).includes(k)));if(!D.phones[t.short]&&hit.length===1&&hit[0].phone)D.phones[t.short]=hit[0].phone})}catch{}
  const names=[...new Set(a.slots.map(x=>x.sub).filter(Boolean))],dn=new Date(a.date+'T12:00').getDay(),nice=a.date.split('-').reverse().join('.');
  const mine=t=>a.slots.filter(x=>x.sub===t),num=t=>{const d=String(D.phones[t]||'').split(/[\/,;&]/)[0].replace(/\D/g,'');return d.startsWith('0')?'92'+d.slice(1):d.length===10?'92'+d:d};
  const link=t=>'https://wa.me/'+num(t)+'?text='+encodeURIComponent(`${schoolName()}\nReplacement periods on ${nice}\nDear ${t}, please take:\n${mine(t).map(x=>`Period ${x.p} (${when(x.p,dn)}), Class ${cl(...x.cls.split('|'))}, ${x.subject}, in place of ${x.absent}`).join('\n')}\nPlease confirm. Thank you.`);
  out.insertAdjacentHTML('beforeend',`<div class="noprint"><h3>Send to assigned teachers</h3><p><a id="wall" class="go" target="_blank" rel="noopener"></a> <a id="wgrp" target="_blank" rel="noopener">One message for all (staff group)</a></p><p id="winfo"></p>${table(['Teacher','Periods','WhatsApp number','Send'],names.map((t,i)=>[esc(t),mine(t).map(x=>x.p).join(', '),`<input data-ph="${i}" value="${esc(D.phones[t]||'')}" inputmode="tel">`,`<a data-w="${i}" target="_blank" rel="noopener" href="${link(t)}">WhatsApp message</a> <button data-s="${i}">PDF slip</button>`]))}<div id="slip"></div></div>`);
  // WhatsApp opens one chat at a time, so this button moves to the next teacher after each tap
  let at=0;const all1=out.querySelector('#wall'),grp=out.querySelector('#wgrp');
  all1.style.cssText='display:inline-block;padding:8px 16px;border-radius:8px;background:#0d5c46;color:#fff;text-decoration:none';
  grp.href='https://wa.me/?text='+encodeURIComponent(`${schoolName()}\nReplacement periods on ${nice}\n\n${names.map(t=>`*${t}*\n${mine(t).map(x=>`Period ${x.p} (${when(x.p,dn)}), Class ${cl(...x.cls.split('|'))}, ${x.subject}, in place of ${x.absent}`).join('\n')}`).join('\n\n')}\n\nPlease confirm. Thank you.`);
  const queue=()=>names.filter(t=>num(t).length>=11);
  const step=()=>{const q=queue(),missing=names.filter(t=>!q.includes(t));if(at>q.length)at=0;
   if(at<q.length){all1.href=link(q[at]);all1.textContent=`Send to all: ${at+1} of ${q.length} – ${q[at]}`}else{all1.removeAttribute('href');all1.textContent=q.length?`All ${q.length} opened. Tap to start again`:'No WhatsApp numbers'}
   out.querySelector('#winfo').textContent=missing.length?'No valid number for: '+missing.join(', '):''};
  all1.onclick=()=>{const done=at>=queue().length;setTimeout(()=>{at=done?0:at+1;step()},0)};
  step();
  out.querySelectorAll('[data-ph]').forEach(e=>e.onchange=async()=>{const t=names[e.dataset.ph];D.phones[t]=e.value.trim();out.querySelector(`[data-w="${e.dataset.ph}"]`).href=link(t);at=0;step();try{await setDoc(doc(db,'timetable','main'),D)}catch(x){fail(x)}});
  out.querySelectorAll('[data-s]').forEach(b=>b.onclick=()=>{const t=names[b.dataset.s],box=out.querySelector('#slip');
   box.innerHTML=`<div style="background:#fff;color:#000;padding:8px">${banner('Replacement Slip – '+nice,'Teacher: '+t)}${table(['Period','Time','Class','Subject','In place of','Signature'],mine(t).map(x=>[x.p,when(x.p,dn),esc(cl(...x.cls.split('|'))),esc(x.subject),esc(x.absent),'']))}<p>${esc(D.repNote||'')}</p></div><button id="ss">Share PDF on WhatsApp</button>`;
   box.querySelector('#ss').onclick=e=>share(e.target,box.firstElementChild,'Replacement '+t+' '+nice,D.phones[t]);box.scrollIntoView()});
 }

 $('#rd').onchange=()=>day().catch(fail);
 $('#rec').onclick=()=>{const mo=$('#rm').value,n={};all.filter(a=>a.date.startsWith(mo)).forEach(a=>a.slots.forEach(s=>s.sub&&(n[s.sub]??=[]).push(a.date.slice(8)+' (P'+s.p+')')));
  body.innerHTML='';const tot=counts('');
  out.innerHTML=`<div class="ttp" style="background:#fff;color:#000">${banner('Replacement Record',mo)}${table(['Teacher','This month','Total so far','Dates (period)'],D.teachers.map(t=>t.short).sort((a,b)=>(n[b]?.length||0)-(n[a]?.length||0)).map(t=>[esc(t),n[t]?.length||0,tot[t]||0,esc((n[t]||[]).join(', '))]))}</div>${tools}`;bind()};
 await day();
}
