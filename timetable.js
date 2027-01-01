import {doc,getDoc,setDoc} from "./db.js";
import {parseCell,NP,buildTT,toMin,fmtT,DEF} from "./tt-core.js";

export async function timetable(m,{db,S,me,esc,say,fail}){
 const edit=['admin','timetable'].some(r=>rolesOf(me).includes(r)),ref=doc(db,'timetable','main');
 m.innerHTML='<div class="box load">Loading…</div>';
 const snap=await getDoc(ref),D=snap.exists()?snap.data():structuredClone(DEF);D.holidays??=[];
 const save=async()=>{try{await setDoc(ref,D);say('Saved');draw()}catch(x){fail(x)}};
 const P=Array.from({length:NP},(_,i)=>i+1);
 const times=()=>{let a=toMin(D.timings.startMT),b=toMin(D.timings.startFri);return D.timings.rows.map(r=>{const o={label:r.label,mt:fmtT(a)+' – '+fmtT(a+(+r.mt||0)),fr:'—'};a+=+r.mt||0;if(r.fr!==null&&r.fr!==''){o.fr=fmtT(b)+' – '+fmtT(b+ +r.fr);b+=+r.fr}return o})};
 const br=v=>esc(v).replace(/\n/g,'<br>');
 const table=(head,rows)=>`<table class="tt"><tr>${head.map(h=>`<th>${br(h)}</th>`).join('')}</tr>${rows.map(r=>`<tr>${r.map(v=>`<td>${br(v)}</td>`).join('')}</tr>`).join('')}</table>`;
 const sheet=(title,body)=>`<div class="ttp">${banner(title,D.timings.title+' | Monday to Saturday')}${body}</div>`;
 const classRows=c=>times().map(t=>[t.label,t.mt,t.fr,/^\d/.test(t.label)?c.cells[t.label-1]||'':t.label]);
 const classSheet=c=>sheet(`Class ${c.name} – Incharge: ${c.incharge||''}`,table(['Period','Mon–Thu, Sat','Friday','Subject (days): Teacher'],classRows(c).map(r=>[...r.slice(0,3),String(r[3]).split(/,(?![^(]*\))/).map(x=>x.trim().replace(/ /g,'\u00a0').replace(/-/g,'\u2011')).join(' \u2003')]))).replace('class="ttp"','class="ttp cs"');

 // master sheet in the school's printed format
 const lines=v=>esc(v).split(/,(?![^(]*\))|\n/).map(x=>x.trim()).join('<br>');
 function master(kind,tt,T=times().filter(t=>/^\d/.test(t.label)),from=0,to,part=''){
  const isC=kind==='mc';
  const rows=isC?D.classes.map(c=>[c.name,c.incharge||'',...T.map(t=>lines(c.cells[t.label-1]||''))])
   :tt.rows.map(r=>[r.t.short,String(r.free),...T.map(t=>esc(r.cells[t.label-1]||'').replace(/\n/g,'<br>'))]);
  const slim=part&&isC; // two-page class sheet: in-charge goes under the class name, so period columns are wider
  return `<div class="ms${part?' big':''}${slim?' slim':''}">${banner((isC?'Class':'Teacher')+' Time Table – Session '+(D.session||'2026-27')+part,D.timings.title)}
  <table><thead><tr><th rowspan="3">Sr.</th><th rowspan="3">${isC?'CLASS':'TEACHER'}</th>${slim?'':`<th rowspan="3">${isC?'Class In-charge':'Free'}</th>`}${T.map(t=>`<th>Period ${esc(t.label)}</th>`).join('')}</tr>
  <tr>${T.map(t=>`<th>${t.mt.replace(' – ',' to ')}</th>`).join('')}</tr><tr>${T.map(t=>`<th>${t.fr==='—'?'----- to -----':t.fr.replace(' – ',' to ')}</th>`).join('')}</tr></thead>
  <tbody>${rows.slice(from,to).map((r,i)=>`<tr><td>${from+i+1}</td><td><b>${esc(r[0])}</b>${slim?'<br><small>'+esc(r[1])+'</small></td>':'</td><td>'+esc(r[1])+'</td>'}${r.slice(2).map(v=>`<td>${v}</td>`).join('')}</tr>`).join('')}
  ${isC&&!(to<rows.length)?`<tr class="fp"><td colspan="${slim?2:3}"><b>Free Periods</b></td>${T.map(t=>{const f=tt.freeLists[t.label-1];return`<td>${esc([...f.full,...f.part].join(', '))}</td>`}).join('')}</tr>`:''}</tbody></table>
  <small>${D.timings.programme?'Assembly: '+esc(D.timings.programme)+'. ':''}Time rows: first = Monday to Thursday and Saturday, second = Friday. (1-3) / (4-6) after a subject = days of the week it applies to.</small></div>`;
 }

 // the same master sheet on two pages: half the periods, or half the classes / teachers, on each
 function twoPages(kind,tt){
  const T=times().filter(t=>/^\d/.test(t.label)),n=Math.ceil((kind==='mc'?D.classes.length:tt.rows.length)/2);
  return `<style>@page{size:A4 landscape;margin:7mm}</style><div class="msw">${[[0,n,1],[n,undefined,2]].map(([a,b,p])=>master(kind,tt,T,a,b,` (Page ${p} of 2)`)).join('')}</div>`;
 }
 // largest font that still keeps each page on one A4 sheet
 const fit=root=>root.querySelectorAll('.ms.big').forEach(s=>{let f=20;s.style.fontSize=f+'px';while(f>9&&s.offsetHeight>710)s.style.fontSize=(f-=.5)+'px'});
 // class sheet shown in the classroom: the largest letters that still fit one landscape A4 page
 const fitClass=root=>root.querySelectorAll('.ttp.cs').forEach(s=>{const w=s.style.width,t=s.querySelector('.tt');s.classList.add('pdf');s.style.width='1060px';s.style.height='auto';
  const rows=[...t.rows].slice(1),n=rows.length;let f=40,top=0,max=0;rows.forEach(r=>r.style.height='');
  for(;;f-=.5){s.style.setProperty('--f',f+'px');top=t.rows[0].getBoundingClientRect().bottom-s.getBoundingClientRect().top;max=Math.max(...rows.map(r=>r.getBoundingClientRect().height));
   if(f<=12||(top+max*n<=712&&t.offsetWidth<=s.clientWidth+1))break}
  const each=Math.max(Math.floor((712-top)/n),Math.ceil(max));rows.forEach(r=>r.style.height=each+'px'); // every row the same height
  s.classList.remove('pdf');s.style.width=w;s.style.height=''});

 function draw(){
  const tt=buildTT(D.classes,D.teachers);
  // subject and class in their own columns; each line of one matches the same line of the other
  const pair=cell=>{const l=String(cell).split('\n').map(x=>{const i=x.indexOf(' - ');return i<0?[x,'']:[x.slice(0,i),x.slice(i+3)]});return[l.map(x=>x[0]).join('\n'),l.map(x=>x[1]).join('\n')]};
  const teacherSheet=r=>sheet(`Teacher: ${r.t.short} – Free periods: ${r.free}`,table(['Period','Mon–Thu, Sat','Friday','Subject','Class'],times().map(t=>[t.label,t.mt,t.fr,...(/^\d/.test(t.label)?pair(r.cells[t.label-1]||'Free'):[t.label,''])])));
  // teachers see only their own periods
  if(!edit&&['teacher','classteacher'].some(r=>rolesOf(me).includes(r))){
   const mine=D.teachers.filter(t=>me.emp&&t.emp===me.emp).map(t=>t.short),own=tt.rows.filter(r=>mine.includes(r.t.short));
   m.innerHTML=`<style>.tt{width:100%;border-collapse:collapse}.tt th,.tt td{border:1px solid #555;padding:3px 5px;font-size:13px;text-align:center}.tt th{background:#e7f2ee}.ttp{background:#fff;color:#000}</style><div class="box noprint"><button id="pr">Print / PDF</button></div><div class="box" id="res">${own.map(teacherSheet).join('')||'Your time table is not linked yet. Ask the admin to link your name to your Staff record.'}</div>`;
   m.querySelector('#pr').onclick=()=>print();return;
  }
  const warn=[...tt.clash.map(c=>`Clash: ${c.teacher}, period ${c.period}, day ${c.day}: ${c.a} and ${c.b}`),...tt.unknown.map(u=>`Unknown teacher "${u.teacher}" in ${u.cls}, period ${u.period}`)];
  m.innerHTML=`<style>.tt{width:100%;border-collapse:collapse;margin-top:6px}.tt th,.tt td{border:1px solid #555;padding:3px 5px;font-size:12px;line-height:1.35;text-align:center}.tt th{background:#e7f2ee}.ttp{background:#fff;color:#000}.ttp+.ttp{break-before:page}.cs .tt{table-layout:fixed;width:calc(100% - 2px)}.cs .tt th,.cs .tt td{font-size:15px}.cs .tt th:nth-child(1){width:11%}.cs .tt th:nth-child(2),.cs .tt th:nth-child(3){width:17%}.cs .tt th:nth-child(4){width:55%}.cs .tt td:nth-child(4){text-align:left;padding-left:12px}.cs.pdf{height:720px;display:flex;flex-direction:column}.cs.pdf .tt{flex:1}.cs.pdf .tt th,.cs.pdf .tt td{font-size:var(--f,16px);font-weight:700;line-height:1.15;padding:1px 6px}.cs.pdf .bn>div{font-size:0}.cs.pdf .bn h1{font-size:38px!important;line-height:1.15;margin:0}.cs.pdf .bn .t{font-size:19px!important}.cs.pdf .bn small{font-size:14px}@media print{.cs .tt th,.cs .tt td{font-size:var(--f,16px);font-weight:700;line-height:1.15;padding:1px 6px}.cs .bn>div{font-size:0}.cs .bn h1{font-size:38px!important;line-height:1.15;margin:0}.cs .bn .t{font-size:19px!important}.cs .bn small{font-size:14px}.cs{height:192mm;display:flex;flex-direction:column;overflow:hidden}.cs .tt{flex:1}.box:has(.cs){border:0;padding:0;margin:0;box-shadow:none}main:has(.cs){padding:0;margin:0;max-width:none}}@page{size:A4 landscape;margin:7mm}.ms{background:#fff;color:#000;width:1060px;font:9px/1.2 Arial,sans-serif}.mh{text-align:center;font-size:13px;margin-bottom:4px}.ms table{width:100%;border-collapse:collapse;table-layout:fixed}.ms th,.ms td{border:1px solid #000;padding:2px;text-align:center;vertical-align:middle;overflow-wrap:break-word}.ms th{background:#e7f2ee}.ms thead tr:first-child th:nth-child(1){width:24px}.ms thead tr:first-child th:nth-child(2){width:62px}.ms thead tr:first-child th:nth-child(3){width:72px}.ms tr{break-inside:avoid}.fp td{font-size:8px}.msw{width:1060px}.ms+.ms{break-before:page;page-break-before:always;margin-top:24px}.ms.slim thead tr:first-child th:nth-child(3){width:auto}.ms.big .fp td{font-size:.7em}.ms.big thead tr:first-child th:nth-child(1){width:28px}.ms.big thead tr:first-child th:nth-child(2){width:84px}.ms.big:not(.slim) thead tr:first-child th:nth-child(3){width:92px}.ms.big th,.ms.big td{padding:2px}@media print{.ms+.ms{margin-top:0}}@media print{.ms{width:100%}}</style>
  <div class="box noprint"><select id="v"><option value="class">Class time table</option><option value="teacher">Teacher time table</option><option value="mc">Master sheet – classes</option><option value="mt">Master sheet – teachers</option><option value="free">Free periods</option></select> <select id="w"></select> <select id="pg"><option value="1">One page</option><option value="2">Two pages, big font (landscape)</option></select>
  <p><button class="go" id="rep">Teacher replacement</button> <button id="pr">Print / PDF</button> <button id="xl">Export Excel</button> <button id="sh">Share on WhatsApp</button>${edit?' <button id="ec">Edit class</button> <button id="es">Timings, teachers & holidays</button>':''}</p>${edit&&warn.length?`<p style="color:#b00000">${warn.slice(0,15).map(esc).join('<br>')}</p>`:''}</div><div class="box" id="res"></div>`;
  const $=s=>m.querySelector(s),res=$('#res');
  const pick=()=>{const v=$('#v').value;$('#w').hidden=!['class','teacher'].includes(v);$('#pg').hidden=!['mc','mt'].includes(v);$('#w').innerHTML=(v==='class'?D.classes.map(c=>c.name):D.teachers.map(t=>t.short)).map((n,i)=>`<option value="${i}">${esc(n)}</option>`).join('')+(['class','teacher'].includes(v)?'<option value="all">All</option>':'');show()};
  const show=()=>{const v=$('#v').value,w=$('#w').value;
   const some=(list,f)=>(w==='all'?list:[list[w]]).filter(Boolean).map(f).join('');
   res.innerHTML=v==='class'?some(D.classes,classSheet):v==='teacher'?some(tt.rows,teacherSheet):
    v==='mc'||v==='mt'?($('#pg').value==='1'?master(v,tt):twoPages(v,tt)):
    sheet('Free Periods',table(['Period','Free all week','Free on some days (1 = Monday)'],tt.freeLists.map((f,i)=>[i+1,f.full.join(', '),f.part.join(', ')])));
   fit(res);fitClass(res)};
  $('#v').onchange=pick;$('#w').onchange=$('#pg').onchange=show;pick();
  $('#rep').onclick=()=>import('./replacement.js').then(x=>x.replacement({res,D,db,me,esc,say,fail})).catch(fail);
  $('#pr').onclick=()=>print();
  $('#xl').onclick=()=>{const wb=XLSX.utils.book_new();res.querySelectorAll('table').forEach((t,i)=>XLSX.utils.book_append_sheet(wb,XLSX.utils.table_to_sheet(t,{raw:true}),'Sheet'+(i+1)));XLSX.writeFile(wb,'timetable.xlsx')};
  $('#sh').onclick=e=>res.querySelector('.ms')?share(e.target,res.querySelector('.msw')||res.querySelector('.ms'),'Master time table',null,true):$('#w').value==='all'?say('Choose one class or teacher'):share(e.target,res.querySelector('.ttp'),'Time table',null,true);
  if(edit){$('#ec').onclick=()=>editClass(0);$('#es').onclick=settings}
 }

 // edit one class with drop-down lists; a period that is not changed keeps its saved text exactly
 function editClass(i){
  const c=D.classes[i]||{name:'',incharge:'',cells:[]},res=m.querySelector('#res');
  const uniq=a=>[...new Set(a.filter(Boolean))],list=v=>String(v||'').split(',').map(x=>x.trim()).filter(Boolean);
  const opts=(a,v,first)=>`<option value="">${first}</option>`+uniq([...a,v]).map(x=>`<option value="${esc(x)}" ${x===v?'selected':''}>${esc(x)}</option>`).join('');
  // names from Settings
  const classes=S.classes.flatMap(x=>{const k=list(x.sections);return k.length>1?k.map(y=>x.name+' '+y):[x.name]});
  const set=String(S.classSubjects||'').split('\n').flatMap(l=>l.includes(':')?list(l.slice(l.indexOf(':')+1)):[]);
  const subjects=uniq(set.length?set:['Eng','Urdu','Math','G. Sci','Comp.','Isl (C)','Isl (E)','P.S','Geo & Hist.','Phy','Che','Bio','G.K','N.Q','T.Q','H.Eco','Civics','Education','Eco.','Statistics']);
  const teachers=D.teachers.map(t=>t.short);
  const parts=txt=>parseCell(txt).map(e=>{const x=e.subject.match(/^(.*?)\s*\(\s*(\d\s*-\s*\d)\s*\)$/);return{s:x?x[1]:e.subject,d:x?x[2].replace(/\s/g,''):'',t:e.teacher}});
  const row=(e={s:'',d:'',t:''})=>`<div data-e><select data-s aria-label="Subject">${opts(subjects,e.s,'Subject')}</select><select data-d aria-label="Days">${opts(['1-3','4-6'],e.d,'All days')}</select><select data-t aria-label="Teacher">${opts(teachers,e.t,'Teacher')}</select><button type="button" data-x title="Remove">✕</button></div>`;
  res.innerHTML=`<style>.cw{display:grid;grid-template-columns:minmax(0,3fr) minmax(0,2fr);gap:16px;align-items:start}.pv{position:sticky;top:8px;max-height:92vh;overflow:auto}.pv table{width:100%;border-collapse:collapse}.pv th,.pv td{border:1px solid #8886;padding:5px;font-size:13px;text-align:left;vertical-align:top}@media(max-width:1000px){.cw{grid-template-columns:1fr}.pv{position:static;max-height:none}}.ce{display:block}.ce .top,.ce [data-e],.ce .head{display:grid;gap:8px;align-items:center}
  .ce .top{grid-template-columns:repeat(3,minmax(0,1fr));margin-bottom:12px}.ce .top label{display:block;margin:0}
  .ce [data-e],.ce .head{grid-template-columns:minmax(0,2fr) minmax(0,1fr) minmax(0,2fr) 40px;margin:0 0 6px}
  .ce select{width:100%;min-width:0;height:40px;margin:0;box-sizing:border-box}
  .ce [data-p]{display:grid;grid-template-columns:80px minmax(0,1fr);gap:8px;padding:10px 0;border-top:1px solid #8884}
  .ce [data-p]>b{line-height:40px}.ce [data-x]{width:40px;height:40px;padding:0;margin:0}
  .ce .now{margin-top:6px;font-size:13px;opacity:.75;overflow-wrap:anywhere}
  .ce .head{margin-left:88px;font-weight:bold}.ce .acts{display:flex;gap:8px;margin-top:12px}
  @media(max-width:600px){.ce .top{grid-template-columns:1fr}.ce .head{display:none}.ce [data-p]{grid-template-columns:1fr}.ce [data-p]>b{line-height:1.5}.ce [data-e]{grid-template-columns:minmax(0,1fr) minmax(0,1fr) 40px}.ce [data-s]{grid-column:1/-1}}</style>
  <div class="cw"><form class="ce"><div class="top"><label>Edit which class <select id="ci">${D.classes.map((x,j)=>`<option value="${j}" ${j===i?'selected':''}>${esc(x.name)}</option>`).join('')}<option value="${D.classes.length}" ${i===D.classes.length?'selected':''}>+ New class</option></select></label>
  <label>Name <select id="cn" required>${opts(classes,c.name,'Select class')}</select></label> <label>Incharge <select id="in">${opts(teachers,c.incharge,'Select teacher')}</select></label></div>
  <div class="head"><span>Subject</span><span>Days</span><span>Teacher</span><span></span></div>
  ${P.map(p=>{const l=parts(c.cells[p-1]);return`<div data-p="${p-1}"><b>Period ${p}</b><div><div data-l>${(l.length?l:[undefined]).map(row).join('')}</div><button type="button" data-add>+ Add subject</button><div class="now">Current: ${esc(c.cells[p-1]||'Free')}</div></div></div>`}).join('')}<div class="acts"><button class="go">Save class</button><button type="button" id="del">Delete class</button></div></form><aside class="pv noprint"></aside></div>`;
  const changed=new Set(),mark=el=>{const p=el.closest('[data-p]');if(p)changed.add(+p.dataset.p)};
  const form=res.querySelector('form');
  form.onchange=e=>mark(e.target);
  form.onclick=e=>{const b=e.target.closest('button');if(!b)return;
   if(b.dataset.add!==undefined)b.previousElementSibling.insertAdjacentHTML('beforeend',row());
   else if(b.dataset.x!==undefined){mark(b);b.closest('[data-e]').remove()}};
  // live preview of the selected class, including changes not saved yet
  const entry=r=>{const v=k=>r.querySelector(k).value,sub=v('[data-s]'),d=v('[data-d]'),t=v('[data-t]');return sub?sub+(d?` (${d})`:'')+(t?`: ${t}`:''):''};
  const preview=()=>{const name=res.querySelector('#cn').value,inch=res.querySelector('#in').value;
   res.querySelector('.pv').innerHTML=`<h3>Preview: ${esc(name||'New class')}</h3><p>Incharge: ${esc(inch||'-')}</p><table><tr><th>Period</th><th>Subject (days): Teacher</th></tr>${P.map(p=>{const txt=changed.has(p-1)?[...form.querySelectorAll(`[data-p="${p-1}"] [data-e]`)].map(entry).filter(Boolean).join(', '):c.cells[p-1]||'';
    return`<tr><td>${p}</td><td>${parseCell(txt).map(x=>esc(x.raw)).join('<br>')||'Free'}</td></tr>`}).join('')}</table>${changed.size?'<p><b>Not saved yet</b> – click Save class.</p>':''}`};
  form.addEventListener('change',preview);form.addEventListener('click',preview);preview();
  res.querySelector('#ci').onchange=e=>editClass(+e.target.value);
  form.onsubmit=e=>{e.preventDefault();
   const cells=[...c.cells];
   for(let p=0;p<NP;p++){if(!changed.has(p)){cells[p]??='';continue}
    const out=[];
    for(const r of form.querySelectorAll(`[data-p="${p}"] [data-e]`)){const v=k=>r.querySelector(k).value,sub=v('[data-s]'),d=v('[data-d]'),t=v('[data-t]');
     if(!sub){if(d||t)return say(`Period ${p+1}: select a subject`);continue}
     out.push(sub+(d?` (${d})`:'')+(t?`: ${t}`:''))}
    cells[p]=out.join(', ')}
   D.classes[i]={...c,name:res.querySelector('#cn').value,incharge:res.querySelector('#in').value,cells};save()};
  res.querySelector('#del').onclick=async()=>{if(D.classes[i]&&await ask('Delete this class?',{danger:true})){D.classes.splice(i,1);save()}};
 }
 function settings(){
  const res=m.querySelector('#res'),T=D.timings,fr=v=>v??'';
  const inp=(l,id,v,type='text')=>`<label>${l}<input id="${id}" type="${type}" value="${esc(v)}" style="width:100%"></label>`;
  res.innerHTML=`<form><h3>Change timings</h3>${inp('Title','tl',T.title)}<div class="two">${inp('Assembly start (Mon–Thu, Sat)','s1',T.startMT,'time')}${inp('Assembly start (Friday)','s2',T.startFri,'time')}</div>${inp('Assembly programme','ap',T.programme??'Tilwat Quran Pak, Naat, Teacher address, National Anthem')}
  ${T.rows.map((r,i)=>{const n=/^\d/.test(r.label)?'Period '+r.label:r.label;return`<div class="two">${inp(esc(n)+' – Mon–Thu, Sat (min)','m'+i,r.mt,'number')}${inp('Friday (min, blank = none)','f'+i,fr(r.fr),'number')}</div>`}).join('')}
  <button class="go">Save timings</button><p><small>Start and end times are worked out automatically from the minutes.</small></p></form>
  <form id="o"><label>Teachers, one per line<textarea id="th" rows="12">${esc(D.teachers.map(t=>t.short).join('\n'))}</textarea></label><label>Government holidays (yyyy-mm-dd, one per line)<textarea id="ho" rows="4">${esc(D.holidays.join('\n'))}</textarea></label><button class="go">Save teachers & holidays</button></form><div id="lk">Loading staff…</div><style>.two{display:grid;grid-template-columns:1fr 1fr;gap:8px}form label{display:block}textarea{width:100%}</style>`;
  const v=id=>res.querySelector('#'+id).value,lines=id=>v(id).split('\n').map(x=>x.trim()).filter(Boolean);
  res.querySelector('form').onsubmit=e=>{e.preventDefault();D.timings={...T,title:v('tl'),startMT:v('s1'),startFri:v('s2'),programme:v('ap'),rows:T.rows.map((r,i)=>({label:r.label,mt:+v('m'+i)||0,fr:v('f'+i)===''?null:+v('f'+i)}))};save()};
  res.querySelector('#o').onsubmit=e=>{e.preventDefault();D.teachers=lines('th').map(n=>D.teachers.find(t=>t.short===n)||{short:n});D.holidays=lines('ho');save()};
  import('./ttlink.js').then(x=>x.linkForm(res.querySelector('#lk'),{D,db,esc,say,fail,done:draw})).catch(fail);
 }
 draw();
}
