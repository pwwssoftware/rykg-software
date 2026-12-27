import {doc,getDoc,setDoc} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import {NP,buildTT,toMin,fmtT,DEF} from "./tt-core.js";

export async function timetable(m,{db,me,esc,say,fail}){
 const edit=['admin','timetable'].includes(me.role),ref=doc(db,'timetable','main');
 m.innerHTML='<div class="box">Loading…</div>';
 const snap=await getDoc(ref),D=snap.exists()?snap.data():structuredClone(DEF);D.holidays??=[];
 const save=async()=>{try{await setDoc(ref,D);say('Saved');draw()}catch(x){fail(x)}};
 const P=Array.from({length:NP},(_,i)=>i+1);
 const times=()=>{let a=toMin(D.timings.startMT),b=toMin(D.timings.startFri);return D.timings.rows.map(r=>{const o={label:r.label,mt:fmtT(a)+' – '+fmtT(a+(+r.mt||0)),fr:'—'};a+=+r.mt||0;if(r.fr!==null&&r.fr!==''){o.fr=fmtT(b)+' – '+fmtT(b+ +r.fr);b+=+r.fr}return o})};
 const br=v=>esc(v).replace(/\n/g,'<br>');
 const table=(head,rows)=>`<table class="tt"><tr>${head.map(h=>`<th>${br(h)}</th>`).join('')}</tr>${rows.map(r=>`<tr>${r.map(v=>`<td>${br(v)}</td>`).join('')}</tr>`).join('')}</table>`;
 const sheet=(title,body)=>`<div class="ttp"><div style="text-align:center"><b>${esc(schoolName())}</b><br>${esc(title)} | ${esc(D.timings.title)} | Monday to Saturday</div>${body}</div>`;
 const classRows=c=>times().map(t=>[t.label,t.mt,t.fr,/^\d/.test(t.label)?c.cells[t.label-1]||'':t.label]);
 const classSheet=c=>sheet(`Class ${c.name} – Incharge: ${c.incharge||''}`,table(['Period','Mon–Thu, Sat','Friday','Subject (days): Teacher'],classRows(c)));

 // master sheet in the school's printed format
 const lines=v=>esc(v).split(/,(?![^(]*\))|\n/).map(x=>x.trim()).join('<br>');
 function master(kind,tt){
  const T=times().filter(t=>/^\d/.test(t.label)),isC=kind==='mc';
  const rows=isC?D.classes.map(c=>[c.name,c.incharge||'',...T.map(t=>lines(c.cells[t.label-1]||''))])
   :tt.rows.map(r=>[r.t.short,String(r.free),...T.map(t=>esc(r.cells[t.label-1]||'').replace(/\n/g,'<br>'))]);
  return `<div class="ms"><div class="mh"><b>${esc(schoolName())}</b><br>Rahim Yar Khan<br><b>${isC?'CLASS':'TEACHER'} TIME TABLE SESSION ${esc(D.session||'2026-27')}</b></div>
  <table><thead><tr><th rowspan="3">Sr.</th><th rowspan="3">${isC?'CLASS':'TEACHER'}</th><th rowspan="3">${isC?'Class In-charge':'Free'}</th>${T.map(t=>`<th>Period ${esc(t.label)}</th>`).join('')}</tr>
  <tr>${T.map(t=>`<th>${t.mt.replace(' – ',' to ')}</th>`).join('')}</tr><tr>${T.map(t=>`<th>${t.fr==='—'?'----- to -----':t.fr.replace(' – ',' to ')}</th>`).join('')}</tr></thead>
  <tbody>${rows.map((r,i)=>`<tr><td>${i+1}</td><td><b>${esc(r[0])}</b></td><td>${esc(r[1])}</td>${r.slice(2).map(v=>`<td>${v}</td>`).join('')}</tr>`).join('')}
  ${isC?`<tr class="fp"><td colspan="3"><b>Free Periods</b></td>${T.map(t=>{const f=tt.freeLists[t.label-1];return`<td>${esc([...f.full,...f.part].join(', '))}</td>`}).join('')}</tr>`:''}</tbody></table>
  <small>Time rows: first = Monday to Thursday and Saturday, second = Friday. (1-3) / (4-6) after a subject = days of the week it applies to.</small></div>`;
 }

 function draw(){
  const tt=buildTT(D.classes,D.teachers);
  const teacherSheet=r=>sheet(`Teacher: ${r.t.short} – Free periods: ${r.free}`,table(['Period','Mon–Thu, Sat','Friday','Subject – Class'],times().map(t=>[t.label,t.mt,t.fr,/^\d/.test(t.label)?r.cells[t.label-1]||'Free':t.label])));
  const warn=[...tt.clash.map(c=>`Clash: ${c.teacher}, period ${c.period}, day ${c.day}: ${c.a} and ${c.b}`),...tt.unknown.map(u=>`Unknown teacher "${u.teacher}" in ${u.cls}, period ${u.period}`)];
  m.innerHTML=`<style>.tt{width:100%;border-collapse:collapse;margin-top:6px}.tt th,.tt td{border:1px solid #555;padding:3px 5px;font-size:12px;line-height:1.35;text-align:center}.tt th{background:#e7f2ee}.ttp{background:#fff;color:#000}.ttp+.ttp{break-before:page}@page{size:A4 landscape;margin:7mm}.ms{background:#fff;color:#000;width:1060px;font:9px/1.2 Arial,sans-serif}.mh{text-align:center;font-size:13px;margin-bottom:4px}.ms table{width:100%;border-collapse:collapse;table-layout:fixed}.ms th,.ms td{border:1px solid #000;padding:2px;text-align:center;vertical-align:middle;overflow-wrap:break-word}.ms th{background:#e7f2ee}.ms thead tr:first-child th:nth-child(1){width:24px}.ms thead tr:first-child th:nth-child(2){width:62px}.ms thead tr:first-child th:nth-child(3){width:72px}.ms tr{break-inside:avoid}.fp td{font-size:8px}@media print{.ms{width:100%}}</style>
  <div class="box noprint"><select id="v"><option value="class">Class time table</option><option value="teacher">Teacher time table</option><option value="mc">Master sheet – classes</option><option value="mt">Master sheet – teachers</option><option value="free">Free periods</option></select> <select id="w"></select>
  <p><button id="pr">Print / PDF</button> <button id="xl">Export Excel</button> <button id="sh">Share on WhatsApp</button>${edit?' <button id="ec">Edit class</button> <button id="es">Timings, teachers & holidays</button>':''}</p>${edit&&warn.length?`<p style="color:#b00000">${warn.slice(0,15).map(esc).join('<br>')}</p>`:''}</div><div class="box" id="res"></div>`;
  const $=s=>m.querySelector(s),res=$('#res');
  const pick=()=>{const v=$('#v').value;$('#w').hidden=!['class','teacher'].includes(v);$('#w').innerHTML=(v==='class'?D.classes.map(c=>c.name):D.teachers.map(t=>t.short)).map((n,i)=>`<option value="${i}">${esc(n)}</option>`).join('')+(['class','teacher'].includes(v)?'<option value="all">All</option>':'');show()};
  const show=()=>{const v=$('#v').value,w=$('#w').value;
   const some=(list,f)=>(w==='all'?list:[list[w]]).filter(Boolean).map(f).join('');
   res.innerHTML=v==='class'?some(D.classes,classSheet):v==='teacher'?some(tt.rows,teacherSheet):
    v==='mc'||v==='mt'?master(v,tt):
    sheet('Free Periods',table(['Period','Free all week','Free on some days (1 = Monday)'],tt.freeLists.map((f,i)=>[i+1,f.full.join(', '),f.part.join(', ')])))};
  $('#v').onchange=pick;$('#w').onchange=show;pick();
  $('#pr').onclick=()=>print();
  $('#xl').onclick=()=>{const wb=XLSX.utils.book_new();res.querySelectorAll('table').forEach((t,i)=>XLSX.utils.book_append_sheet(wb,XLSX.utils.table_to_sheet(t,{raw:true}),'Sheet'+(i+1)));XLSX.writeFile(wb,'timetable.xlsx')};
  $('#sh').onclick=e=>res.querySelector('.ms')?share(e.target,res.querySelector('.ms'),'Master time table',null,true):$('#w').value==='all'?say('Choose one class or teacher'):share(e.target,res.querySelector('.ttp'),'Time table',null,true);
  if(edit){$('#ec').onclick=()=>editClass(0);$('#es').onclick=settings}
 }

 function editClass(i){
  const c=D.classes[i]||{name:'',incharge:'',cells:[]},res=m.querySelector('#res');
  res.innerHTML=`<form><label>Class <select id="ci">${D.classes.map((x,j)=>`<option value="${j}" ${j===i?'selected':''}>${esc(x.name)}</option>`).join('')}<option value="${D.classes.length}" ${i===D.classes.length?'selected':''}>+ New class</option></select></label>
  <p>Format: <b>Eng: Shazia</b>. For certain days: <b>Math (1-3): Madiha, Bio (4-6): Yasmeen</b></p><label>Name <input id="cn" value="${esc(c.name)}" required></label> <label>Incharge <input id="in" value="${esc(c.incharge)}"></label>
  ${P.map(p=>`<p>Period ${p}<input data-p="${p-1}" style="width:100%" value="${esc(c.cells[p-1]||'')}"></p>`).join('')}<button class="go">Save class</button> <button type="button" id="del">Delete class</button></form>`;
  res.querySelector('#ci').onchange=e=>editClass(+e.target.value);
  res.querySelector('form').onsubmit=e=>{e.preventDefault();D.classes[i]={...c,name:res.querySelector('#cn').value.trim(),incharge:res.querySelector('#in').value.trim(),cells:[...res.querySelectorAll('[data-p]')].map(x=>x.value.trim())};save()};
  res.querySelector('#del').onclick=()=>{if(D.classes[i]&&confirm('Delete this class?')){D.classes.splice(i,1);save()}};
 }
 function settings(){
  const res=m.querySelector('#res'),T=D.timings;
  res.innerHTML=`<form><label>Title <input id="tl" value="${esc(T.title)}"></label> <label>Start Mon–Thu, Sat <input id="s1" type="time" value="${esc(T.startMT)}"></label> <label>Start Friday <input id="s2" type="time" value="${esc(T.startFri)}"></label>
  <p>Each line: period, minutes (Mon–Thu, Sat), minutes (Friday; blank = none)</p><textarea id="rw" rows="11">${esc(T.rows.map(r=>[r.label,r.mt,r.fr??''].join(', ')).join('\n'))}</textarea>
  <p>Teachers, one per line (renaming one does not change class cells)</p><textarea id="th" rows="12">${esc(D.teachers.map(t=>t.short).join('\n'))}</textarea>
  <p>Government holidays, e.g. a Saturday off (yyyy-mm-dd, one per line)</p><textarea id="ho" rows="5">${esc(D.holidays.join('\n'))}</textarea><p><button class="go">Save</button></p></form>`;
  res.querySelector('form').onsubmit=e=>{e.preventDefault();const lines=id=>res.querySelector(id).value.split('\n').map(x=>x.trim()).filter(Boolean),v=id=>res.querySelector(id).value;
   D.timings={...T,title:v('#tl'),startMT:v('#s1'),startFri:v('#s2'),rows:lines('#rw').map(l=>{const[label,mt,fr]=l.split(',').map(x=>x.trim());return{label,mt:+mt||0,fr:fr?+fr:null}})};
   D.teachers=lines('#th').map(n=>D.teachers.find(t=>t.short===n)||{short:n});D.holidays=lines('#ho');save()};
 }
 draw();
}
