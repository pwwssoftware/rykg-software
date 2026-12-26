import {doc,getDoc,getDocs,collection,query,where,setDoc,writeBatch} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import {SUBJECTS} from "./tests.js";
const NAMES=['1st Term','Mid Term','Annual Examination','Pre-Board','December Test'];
const grade=p=>p>=80?'A+':p>=70?'A':p>=60?'B':p>=50?'C':p>=40?'D':'F';
const REMARK={'A+':'Excellent. Keep it up.',A:'Very good.',B:'Good. Can do better.',C:'Satisfactory. Needs more hard work.',D:'Needs improvement.',F:'Fail. Needs special attention.'};
const board=c=>/^(9|10|11|12|IX|X|XI|XII)$|Year/i.test(c);
const ord=n=>n+(n%100>10&&n%100<14?'th':['th','st','nd','rd'][n%10]||'th');

export async function exams(m,{db,S,me,esc,say,fail}){
 const boss=['admin','exam'].includes(me.role),ref=collection(db,'exams');
 m.innerHTML='<div class="box">Loading…</div>';
 const all=(await getDocs(ref)).docs.map(d=>({id:d.id,...d.data()}));
 const cache={};
 const roster=async e=>cache[e.cls+'|'+e.sec]??=(await getDocs(query(collection(db,'students'),where('cls','==',e.cls),where('sec','==',e.sec)))).docs.map(d=>d.data()).filter(s=>(s.status||'Active')==='Active').sort((a,b)=>(+a.roll||0)-(+b.roll||0));
 const mine=(e,s)=>boss||(me.teach||[]).includes(`${e.cls}|${e.sec}|${s}`);
 const table=(head,rows)=>`<table class="grid-t"><tr>${head.map(h=>`<th>${esc(h)}</th>`).join('')}</tr>${rows.map(r=>`<tr>${r.map(v=>`<td>${esc(v)}</td>`).join('')}</tr>`).join('')}</table>`;
 const head=(title,sub='')=>`<div style="text-align:center"><b>${esc(S.name)}</b><br>${esc(title)}<br>${esc(sub)}</div>`;
 const sign=(...a)=>`<p style="display:flex;justify-content:space-between;margin-top:32px">${a.map(x=>`<span>${x}</span>`).join('')}</p>`;
 const show=(html,wide)=>{const b=m.querySelector('#res');b.innerHTML=`<p class="noprint"><button id="pr">Print / PDF</button> <button id="xl">Export Excel</button></p><style>@page{size:A4 ${wide?'landscape':'portrait'};margin:10mm}.grid-t td,.grid-t th{border:1px solid #888;padding:2px 5px}.pg{break-after:page}@media print{body{font-size:12px}.box{padding:0}}</style>${html}`;
  b.querySelector('#pr').onclick=()=>print();b.querySelector('#xl').onclick=()=>{const t=b.querySelector('.grid-t');t?XLSX.writeFile(XLSX.utils.table_to_book(t,{raw:true}),'exam.xlsx'):say('Nothing to export')}};

 const CSS=`.rc,.rs{--t:#12483f;--g:#d99a22;-webkit-print-color-adjust:exact;print-color-adjust:exact;font-family:Georgia,"Noto Sans",serif;line-height:1.4;color:#17211f;background:#fff}
 .rc{border:5px double var(--t);outline:2px solid var(--g);outline-offset:-11px;padding:22px;margin:0 auto 16px;max-width:760px;break-inside:avoid;break-after:page}
 .rh{display:flex;align-items:center;gap:12px;text-align:center}.rh>div{flex:1}.rh img,.rh .ph{width:82px;height:100px;object-fit:contain}.rh h2{margin:0;color:var(--t);font-size:19px}.rh small{display:block}
 .band{background:var(--t);color:#fff;text-align:center;padding:6px;margin:10px 0;border-bottom:4px solid var(--g);font-weight:bold;letter-spacing:1px}
 .info{display:grid;grid-template-columns:1fr 1fr;gap:4px 18px}.info span{border-bottom:1px dotted #888}
 .rc table,.rs table{width:100%;border-collapse:collapse;margin-top:10px;font-size:13px}.rc th,.rs th{background:var(--t);color:#fff}.rc td,.rc th,.rs td,.rs th{border:1px solid #9aa;padding:4px 6px;text-align:center}
 .rc td:nth-child(2){text-align:left}.rc tr:nth-child(odd) td,.rs tr:nth-child(odd) td{background:#f1f5f4}.rc tr td.bad,.rs tr td.bad{background:#fde3e3;color:#a30000;font-weight:bold}
 .tiles{display:flex;gap:6px;margin:10px 0}.tiles div{flex:1;border:2px solid var(--t);border-top:6px solid var(--g);text-align:center;padding:6px}.tiles b{display:block;font-size:18px;color:var(--t)}
 .photo{float:right;width:80px;height:100px;object-fit:cover;margin-left:12px;border:1px solid #000}
 .bw .band,.rc.bw th,.rs.bw th{background:#fff;color:#000;border:2px solid #000}.rc.bw tr td,.rs.bw tr td{background:#fff;color:#000;border-color:#000}.bw tr td.bad{font-weight:bold;text-decoration:underline}
 .rc.bw2{border:0;outline:0}.bw2 .band{border-width:2px 0}.bw2 th,.bw2 td{border-width:0 0 1px!important}.bw2 .tiles div{border-width:2px 0 0}
 .rc.lh{border:0;outline:0;padding-left:14mm;padding-right:14mm}.lh .rh{display:none}
 @media print{.rc{margin:0 auto;min-height:260mm}.rc.lh{box-sizing:border-box;min-height:296mm;max-width:none}}`;
 const paint=()=>{const v=m.querySelector('#th')?.value||'#12483f,#d99a22',[t,g]=v.startsWith('bw')?['#000','#000']:v.split(',');m.querySelectorAll('.rc,.rs').forEach(x=>{x.style.setProperty('--t',t);x.style.setProperty('--g',g);if(v.startsWith('bw'))x.classList.add('bw',v)})};
 const two=()=>m.querySelector('#lg2')?.value==='2';
 const logo2=()=>two()&&S.logo2?.startsWith('data:image/')?`<img src="${esc(S.logo2)}" alt="">`:'<span class="ph"></span>';
 const logo=()=>S.logo?.startsWith('data:image/')?`<img src="${esc(S.logo)}" alt="">`:'<span class="ph"></span>';

 const ordered=rows=>m.querySelector('#so')?.value!=='pos'?rows:[...rows].sort((a,b)=>{const k=r=>r.result==='Pass'?0:r.result==='Fail'?1:2;return k(a)-k(b)||b.got-a.got});
 const idOf=a=>encodeURIComponent(a).replace(/\./g,'%2E');
 const year=x=>parseInt(x,10);

 async function promotion(e){
  const{rows,missing}=await results(e),b=m.querySelector('#res');
  if(missing)return say(`Enter all marks first (${missing} missing)`);
  const hist={};(await getDocs(collection(db,'studentHistory'))).forEach(d=>hist[d.id]=d.data().results||{});
  const before=r=>Object.entries(hist[idOf(r.s.adm)]||{}).find(([k])=>year(k)===year(e.session)-1)?.[1];
  const fails=rows.filter(r=>r.result==='Fail');
  b.innerHTML=`<h3>Check failed students</h3><p>Tick those who also failed last session. Saved results are ticked automatically.</p>${fails.map(r=>`<p><label><input type="checkbox" data-a="${esc(r.s.adm)}" ${before(r)?.result==='Fail'?'checked':''}> ${esc(r.s.roll+' – '+r.s.name)}</label></p>`).join('')||'<p>No failed students.</p>'}<button class="go" id="go">Save results and show sheet</button>`;
  b.querySelector('#go').onclick=async()=>{
   const twice=new Set([...b.querySelectorAll('[data-a]:checked')].map(x=>x.dataset.a));
   try{const batch=writeBatch(db);rows.forEach(r=>{const results={[e.session]:{cls:e.cls,result:r.result}};
     if(r.result==='Fail'&&twice.has(r.s.adm)&&!before(r))results[`${year(e.session)-1}`]={cls:e.cls,result:'Fail'};
     batch.set(doc(db,'studentHistory',idOf(r.s.adm)),{adm:r.s.adm,name:r.s.name,results},{merge:true})});await batch.commit()}catch(x){return fail(x)}
   const i=S.classes.findIndex(c=>c.name===e.cls),next=S.classes[i+1]?.name||'Passed out';
   const groups=[[`Promoted to ${next}`,rows.filter(r=>r.result==='Pass').sort((a,c)=>c.got-a.got)],[`Failed – to repeat ${e.cls}`,fails.filter(r=>!twice.has(r.s.adm))],['To be struck off – failed two sessions in a row',fails.filter(r=>twice.has(r.s.adm))]];
   show(head(`Promotion Sheet – ${e.session}`,`Class ${e.cls} ${e.sec}`)+`<table class="grid-t">${groups.map(([t,l])=>`<tr><th colspan="7">${esc(t)} (${l.length})</th></tr><tr>${['Sr.','Roll','Adm No','Student Name','Father Name','Marks','%'].map(h=>`<th>${h}</th>`).join('')}</tr>${l.map((r,n)=>`<tr>${[n+1,r.s.roll,r.s.adm,r.s.name,r.s.father,r.got+'/'+r.max,r.pc.toFixed(1)].map(v=>`<td>${esc(v)}</td>`).join('')}</tr>`).join('')}`).join('')}</table>`+sign('Class Teacher','Exam Incharge','Principal'));
  };
 }

 async function results(e){
  const [list,snap]=await Promise.all([roster(e),getDocs(query(collection(db,'examMarks'),where('examId','==',e.id)))]);
  const marks={};snap.forEach(d=>marks[d.data().subject]=d.data().marks);
  let missing=0;
  const rows=list.map(s=>{let got=0,max=0,failed=0,incomplete=false;
   const subs=e.papers.map(p=>{const v=marks[p.s]?.[s.adm];if(v===undefined||v===''){missing++;incomplete=true}const n=v==='A'?0:+v||0,pc=n/p.total*100;got+=n;max+=p.total;if(pc<e.pass)failed++;return{...p,v:v??'-',pc}});
   const pc=max?got/max*100:0,pass=!incomplete&&failed<=e.allow;
   return{s,subs,got,max,pc,result:incomplete?'Incomplete':pass?'Pass':'Fail',grade:pass?grade(pc):incomplete?'-':'F',pos:'-'}});
  const passed=rows.filter(r=>r.result==='Pass').map(r=>r.got).sort((a,b)=>b-a);
  rows.forEach(r=>{if(r.result==='Pass')r.pos=ord(passed.indexOf(r.got)+1)});
  return{rows,missing};
 }

 function home(){
  m.innerHTML=`<div class="box noprint">${boss?`<button class="go" id="new">New exam</button> <label>School summary <select id="sm"><option value="">Select exam</option>${[...new Set(all.map(e=>e.name+' | '+e.session))].map(x=>`<option>${esc(x)}</option>`).join('')}</select></label>`:''}
  <label>Class exam <select id="ex"><option value="">Select</option>${all.filter(e=>e.papers.some(p=>mine(e,p.s))).map(e=>`<option value="${esc(e.id)}">${esc(`${e.name} ${e.session} – ${e.cls} ${e.sec}${e.locked?' (locked)':''}`)}</option>`).join('')}</select></label><div id="act"></div></div><div class="box" id="res"></div>`;
  const $=s=>m.querySelector(s);
  if(boss){$('#new').onclick=create;$('#sm').onchange=()=>$('#sm').value&&summary($('#sm').value).catch(fail)}
  $('#ex').onchange=()=>{const e=all.find(x=>x.id===$('#ex').value);if(e)actions(e)};
 }
 function actions(e){
  const a=m.querySelector('#act');
  a.innerHTML=`<p><select id="sub">${e.papers.filter(p=>mine(e,p.s)).map(p=>`<option>${esc(p.s)}</option>`).join('')}</select> <button id="mk" class="go">Enter marks</button> <button id="aw">Award list</button></p>${boss?`<p><button id="st">Result statement</button> <button id="cd">Result cards</button> <select id="th"><option value="#12483f,#d99a22">Green &amp; gold</option><option value="#14315c,#c49a3a">Navy &amp; gold</option><option value="#6d1f33,#c9973f">Maroon &amp; gold</option><option value="bw1">Black &amp; white – classic</option><option value="bw2">Black &amp; white – minimal</option></select> <label>Logos <select id="lg2"><option value="1">One</option><option value="2">Two</option></select></label> <label><input type="checkbox" id="lh"> Letterhead paper</label> <label>Top and bottom space (mm) <input type="number" id="mm" value="45" min="0" max="80" style="width:70px"></label> <label>Statement order <select id="so"><option value="roll">Roll number</option><option value="pos">Position</option></select></label> ${e.name.startsWith('Annual')?'<button id="pm">Promotion sheet</button>':''} <button id="at">Attendance sheet</button> <button id="ds">Date sheet</button> <button id="sl">Roll no. slips</button> <button id="ed">Edit setup</button> <button id="lk">${e.locked?'Unlock':'Lock'} result</button></p>`:''}`;
  const on=(id,f)=>{const b=a.querySelector(id);if(b)b.onclick=()=>Promise.resolve(f()).catch(fail)};
  const paper=()=>e.papers.find(p=>p.s===a.querySelector('#sub').value);
  const title=`${e.name} ${e.session}`,cls=`Class ${e.cls} ${e.sec}`;
  const dated=e.papers.filter(p=>p.date);
  const sheetRows=()=>table(['Date','Time','Paper'],dated.map(p=>[p.date,p.time,p.s]));
  on('#mk',()=>entry(e,paper().s));
  on('#aw',async()=>{const l=await roster(e);show(head(`Award List of ${title}`,`${cls}   Subject: ${paper().s}   Total: ${paper().total}   Teacher: ________`)+table(['Roll No','Student Name','Father Name','Obj. Marks','Sub. Marks','Obt. Marks','Rechecked'],l.map(s=>[s.roll,s.name,s.father,'','','','']))+sign('Sub. Teacher','Checked by','Principal'))});
  on('#at',async()=>{const l=await roster(e);show(head(`${e.cls} Class Attendance Sheet – ${title}`,`${cls}   No. of Students: ${l.length}   Incharge: ${e.incharge}`)+table(['Roll No','Student Name','Father Name',...(dated.length?dated:e.papers).map(p=>`${p.s} ${p.date}`)],l.map(s=>[s.roll,s.name,s.father,...(dated.length?dated:e.papers).map(()=>'')])),true)});
  on('#ds',()=>show(head(`Date Sheet – ${title}`,cls)+sheetRows()+sign('Exam Incharge','Principal')));
  on('#sl',async()=>{const l=await roster(e);show(l.map((s,i)=>`<div style="border:1px solid #000;padding:8px;margin-bottom:10px;break-inside:avoid">${head('Roll Number Slip – '+title,cls)}<p>Roll No: <b>${esc(s.roll)}</b> &nbsp; Name: ${esc(s.name)} &nbsp; Father: ${esc(s.father)}</p>${sheetRows()}</div>`).join(''))});
  on('#st',async()=>{const{rows,missing}=await results(e);show(`<style>${CSS}</style>`+(missing?`<p class="noprint">⚠ ${missing} marks are not entered yet.</p>`:'')+`<div class="rs"><div class="rh">${logo()}<div><h2>${esc(S.name)}</h2></div>${logo2()}</div><div class="band">${esc(e.cls)} CLASS RESULT STATEMENT – ${esc(title.toUpperCase())}</div><p>Section: <b>${esc(e.sec)}</b> &nbsp; Class Teacher: <b>${esc(e.incharge)}</b> &nbsp; Students: <b>${rows.length}</b> &nbsp; Pass: <b>${rows.filter(r=>r.result==='Pass').length}</b> &nbsp; Fail: <b>${rows.filter(r=>r.result==='Fail').length}</b></p>
  <table class="grid-t"><tr>${['Roll','Student Name','Father Name',...e.papers.map(p=>`${p.s} (${p.total})`),'Total','Obtained','%age','Result','Grade','Position'].map(h=>`<th>${esc(h)}</th>`).join('')}</tr>${ordered(rows).map(r=>`<tr>${[r.s.roll,r.s.name,r.s.father].map(v=>`<td>${esc(v)}</td>`).join('')}${r.subs.map(x=>`<td class="${x.v!=='-'&&x.pc<e.pass?'bad':''}">${esc(x.v)}</td>`).join('')}${[r.max,r.got,r.pc.toFixed(2)].map(v=>`<td>${v}</td>`).join('')}<td class="${r.result==='Fail'?'bad':''}">${r.result}</td><td>${r.grade}</td><td>${r.pos}</td></tr>`).join('')}</table>${sign('Prepared by','Checked by','Principal')}</div>`,true);paint()});
  on('#cd',async()=>{const{rows,missing}=await results(e);if(missing&&!confirm(`${missing} marks are missing. Continue?`))return;
   const top=Math.max(0,...rows.filter(r=>r.result==='Pass').map(r=>r.pc)).toFixed(2);
   const pics=await Promise.all(rows.map(r=>getDoc(doc(db,'studentPhotos',encodeURIComponent(r.s.adm).replace(/\./g,'%2E'))).then(d=>d.data()?.data,()=>'')));
   const lh=m.querySelector('#lh').checked,mm=Math.min(80,Math.max(0,+m.querySelector('#mm').value||0));
   show(`<style>${CSS}${lh?`@page{margin:0}.rc.lh{padding-top:${mm}mm;padding-bottom:${mm}mm}`:''}</style>`+rows.map((r,i)=>`<div class="rc${lh?' lh':''}"><div class="rh">${logo()}<div><h2>${esc(S.name)}</h2><small>Rahim Yar Khan, Labour Colony, Hussain Abad</small><small>Contact: 0685953318 &nbsp; Email: wws_rykg@yahoo.com</small></div>${logo2()}</div>
   <div class="band">RESULT CARD – ${esc(title.toUpperCase())}</div>
   ${pics[i]?.startsWith('data:image/')?`<img class="photo" src="${esc(pics[i])}" alt="">`:''}<div class="info">${[["Student's Name",r.s.name],["Father's Name",r.s.father],['Roll No',r.s.roll],['Class',e.cls+' '+e.sec],['Class Teacher',e.incharge],['No. of Students',rows.length],['First Position %',top+'%']].map(([k,v])=>`<span>${k}: <b>${esc(v)}</b></span>`).join('')}</div>
   <table><tr>${['Sr.','Subject','Total','Obtained','%','Result','Grade'].map(h=>`<th>${h}</th>`).join('')}</tr>${r.subs.map((x,j)=>{const none=x.v==='-',ok=x.pc>=e.pass;return`<tr><td>${j+1}</td><td>${esc(x.s)}</td><td>${x.total}</td><td>${esc(x.v)}</td><td>${none?'-':x.pc.toFixed(1)}</td><td class="${none||ok?'':'bad'}">${none?'-':ok?'Pass':'Fail'}</td><td>${none?'-':ok?grade(x.pc):'F'}</td></tr>`}).join('')}</table>
   <div class="tiles">${[['Marks',r.got+' / '+r.max],['Percentage',r.pc.toFixed(2)+'%'],['Grade',r.grade],['Position',r.pos],['Result',r.result]].map(([k,v])=>`<div>${k}<b>${esc(v)}</b></div>`).join('')}</div>
   <p><b>Teacher's Remarks:</b> ${REMARK[r.grade]||''}</p>${sign('Class Teacher','Exam Incharge','Principal')}</div>`).join(''));paint()});
  on('#pm',()=>promotion(e));
  on('#ed',()=>edit(e));
  on('#lk',async()=>{await setDoc(doc(db,'exams',e.id),{locked:!e.locked},{merge:true});e.locked=!e.locked;say(e.locked?'Result locked':'Unlocked');actions(e)});
 }

 async function entry(e,subject){
  if(e.locked)return say('This result is locked');
  const p=e.papers.find(x=>x.s===subject),id=e.id+'_'+encodeURIComponent(subject).replace(/\./g,'%2E');
  const[list,snap]=await Promise.all([roster(e),getDocs(query(collection(db,'examMarks'),where('examId','==',e.id),where('cls','==',e.cls),where('sec','==',e.sec),where('subject','==',subject)))]);
  const old=snap.docs[0]?.data().marks||{},b=m.querySelector('#res');
  b.innerHTML=`<form><h3>${esc(`${subject} – ${e.cls} ${e.sec} (total ${p.total})`)}</h3><p>Enter marks or A for absent. Blank means not entered.</p><table>${list.map((s,i)=>`<tr><td>${esc(s.roll)}</td><td>${esc(s.name)}</td><td><input data-i="${i}" size="5" inputmode="decimal" value="${esc(old[s.adm]??'')}"></td></tr>`).join('')}</table><button class="go">Save marks</button></form>`;
  b.querySelector('form').onsubmit=async ev=>{ev.preventDefault();const marks={};
   for(const x of b.querySelectorAll('[data-i]')){const s=list[x.dataset.i],v=x.value.trim().toUpperCase();if(v==='')continue;
    if(v!=='A'&&!(+v>=0&&+v<=p.total))return say(`Roll ${s.roll}: enter 0 to ${p.total}, or A`);marks[s.adm]=v==='A'?'A':+v}
   try{await setDoc(doc(db,'examMarks',id),{examId:e.id,cls:e.cls,sec:e.sec,subject,marks});say('Marks saved')}catch(x){fail(x)}};
 }

 function create(){
  const slots=S.classes.flatMap(c=>c.sections.split(',').map(x=>x.trim()).filter(Boolean).map(s=>c.name+'|'+s)),b=m.querySelector('#res');
  b.innerHTML=`<form><label>Exam <select id="nm">${NAMES.map(n=>`<option>${n}</option>`).join('')}</select></label> <label>Session <input id="ss" value="${esc(S.year)}" required></label><p>${slots.map(k=>`<label><input type="checkbox" value="${esc(k)}"> ${esc(k.replace('|',' '))}</label>`).join(' &nbsp; ')}</p><button class="go">Create</button></form>`;
  b.querySelector('form').onsubmit=async ev=>{ev.preventDefault();const name=b.querySelector('#nm').value,session=b.querySelector('#ss').value.trim(),batch=writeBatch(db),made=[];
   b.querySelectorAll(':checked[type=checkbox]').forEach(c=>{const[cls,sec]=c.value.split('|'),id=encodeURIComponent([session,name,cls,sec].join('_')).replace(/\./g,'%2E');
    if(all.some(x=>x.id===id))return;
    const line=(S.classSubjects||'').split('\n').find(l=>l.split(':')[0].trim()===cls);
    const subs=line?line.slice(line.indexOf(':')+1).split(',').map(x=>x.trim()).filter(Boolean):SUBJECTS.slice(0,6);
    const d={name,session,cls,sec,incharge:'',pass:40,allow:board(cls)?0:2,locked:false,papers:subs.map(s=>({s,total:100,date:'',time:''}))};
    batch.set(doc(db,'exams',id),d);made.push({id,...d})});
   if(!made.length)return say('Select a class without this exam');
   try{await batch.commit();all.push(...made);say(`${made.length} created. Now check each with Edit setup.`);home()}catch(x){fail(x)}};
 }
 function edit(e){
  const b=m.querySelector('#res');
  b.innerHTML=`<form><h3>${esc(`${e.name} – ${e.cls} ${e.sec}`)}</h3><label>Class teacher <input id="in" value="${esc(e.incharge)}"></label> <label>Pass % in each subject <input id="pa" type="number" value="${e.pass}"></label> <label>Failed subjects allowed to still pass <input id="al" type="number" min="0" value="${e.allow}"></label><p>One paper per line: Subject, total marks, date, time</p><textarea id="pp" rows="14" style="width:100%">${esc(e.papers.map(p=>[p.s,p.total,p.date,p.time].join(', ')).join('\n'))}</textarea><button class="go">Save setup</button></form>`;
  b.querySelector('form').onsubmit=async ev=>{ev.preventDefault();const v=id=>b.querySelector(id).value;
   const papers=v('#pp').split('\n').filter(l=>l.trim()).map(l=>{const[s,total,date='',time='']=l.split(',').map(x=>x.trim());return{s,total:+total,date,time}});
   if(!papers.length||papers.some(p=>!SUBJECTS.includes(p.s)||!(p.total>0)))return say('Check subject spellings and total marks');
   const d={incharge:v('#in').trim(),pass:+v('#pa'),allow:+v('#al'),papers};
   try{await setDoc(doc(db,'exams',e.id),d,{merge:true});Object.assign(e,d);say('Saved')}catch(x){fail(x)}};
 }
 async function summary(key){
  const list=all.filter(e=>e.name+' | '+e.session===key),rows=[];let T=0,P=0,F=0;
  for(const e of list){const{rows:r}=await results(e),p=r.filter(x=>x.result==='Pass').length,f=r.filter(x=>x.result==='Fail').length,best=r.filter(x=>x.pos==='1st');T+=r.length;P+=p;F+=f;
   rows.push([e.cls,e.sec,e.incharge,r.length,p,f,r.length-p-f,p+f?(p/(p+f)*100).toFixed(1):'-',best.map(x=>`${x.s.name} (${x.pc.toFixed(1)}%)`).join(', ')])}
  rows.push(['Total','','',T,P,F,T-P-F,P+F?(P/(P+F)*100).toFixed(1):'-','']);
  show(head('School Result Summary',key)+table(['Class','Section','Class Teacher','Students','Pass','Fail','Incomplete','Pass %','First Position'],rows)+sign('Exam Incharge','Principal'),true);
 }
 home();
}
