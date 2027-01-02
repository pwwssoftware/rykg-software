import {doc,getDoc,getDocs,collection,query,where,setDoc,writeBatch} from "./db.js";
import {SUBJECTS} from "./tests.js";
const NAMES=['1st Term','Mid Term','Annual Examination','Pre-Board','December Test'];
const LIMITS=[80,70,60,50,40];
const grade=(p,g=LIMITS)=>['A+','A','B','C','D'].find((x,i)=>p>=g[i])||'F';
const REMARK={'A+':'Excellent Performance. Keep it up.',A:'Very Good Performance. Keep it up.',B:'Good Performance. Further improvement is possible.',C:'Satisfactory. Needs more hard work.',D:'Needs improvement. Work harder.',F:'Fail. Needs special attention.'};
const board=c=>/^(9|10|11|12|IX|X|XI|XII)$|Year/i.test(c);
const ord=n=>n+(n%100>10&&n%100<14?'th':['th','st','nd','rd'][n%10]||'th');

export async function exams(m,{db,S,me,esc,say,fail}){
 const boss=['admin','exam'].some(r=>rolesOf(me).includes(r)),ref=collection(db,'exams');
 m.innerHTML='<div class="box load">Loading…</div>';
 const all=(await getDocs(ref)).docs.map(examData);
 const cache={},snapIds={};
 const roster=async e=>cache[e.cls+'|'+e.sec]??=(await getDocs(query(collection(db,'students'),where('cls','==',e.cls),where('sec','==',e.sec)))).docs.map(d=>{const s=d.data();(snapIds[e.cls+'|'+e.sec]??=new Map()).set(s,d.id);return s}).filter(s=>(s.status||'Active')==='Active').sort(byStudent);
 const mine=()=>boss||rolesOf(me).includes('classteacher');
 const own=e=>boss||(rolesOf(me).includes('classteacher')&&e.cls===me.cls&&e.sec===me.sec);
 const open=e=>boss||(e.openAt&&Date.now()>=e.openAt.toMillis()&&Date.now()<=e.closeAt.toMillis());
 const table=(head,rows)=>`<table class="grid-t"><tr>${head.map(h=>`<th>${esc(h)}</th>`).join('')}</tr>${rows.map(r=>`<tr>${r.map(v=>`<td>${esc(v)}</td>`).join('')}</tr>`).join('')}</table>`;
 const head=(title,sub='')=>banner(title,sub);
 const sign=(...a)=>`<p class="sg">${a.map(x=>`<span>${x}</span>`).join('')}</p>`;
 const show=(html,wide)=>{const b=m.querySelector('#res');b.innerHTML=`<p class="noprint"><button id="pr">Print / PDF</button> <button id="xl">Export Excel</button></p><style>@page{size:A4 ${wide?'landscape':'portrait'};margin:10mm}.grid-t td,.grid-t th{border:1px solid #888;padding:2px 5px}.pg{break-after:page}@media print{body{font-size:12px}.box{padding:0}}</style>${html}`;
  b.querySelector('#pr').onclick=()=>print();b.querySelector('#xl').onclick=()=>{const t=b.querySelector('.grid-t');t?XLSX.writeFile(XLSX.utils.table_to_book(t,{raw:true}),'exam.xlsx'):say('Nothing to export')}};

 const CSS=`.rc,.rs{--t:#0b6b4b;--g:#0b6b4b;-webkit-print-color-adjust:exact;print-color-adjust:exact;font-family:Arial,Helvetica,sans-serif;line-height:1.35;color:#000;background:#fff}
 .rh{display:flex;align-items:center;text-align:center;gap:8px}.rh>div{flex:1}.rh img,.rh .ph{width:74px;height:74px;object-fit:contain}.rh h2{margin:0;color:var(--t);font-size:17px}.rh h3{margin:2px 0;color:var(--t);font-size:14px}
 .rc{display:flex;flex-direction:column;box-sizing:border-box;width:100%;max-width:210mm;min-height:296mm;margin:0 auto;padding:10mm 12mm;break-after:page}
 .rc table,.rs table{width:100%;border-collapse:collapse}
 .rc .info td{padding:5px 3px;border-bottom:1px dashed var(--t);font-weight:bold}.rc .info td:nth-child(odd){font-size:11px;color:#444;width:22%}
 .rc .pt{color:var(--t);font-size:17px;margin:10px 0 0;border-bottom:3px solid var(--t)}
 .rc .m th{color:var(--t);font-size:12px;padding:5px;border-bottom:2px solid var(--t)}.rc .m td{text-align:center;font-weight:bold;font-size:13px;padding:5px;border-bottom:1px solid #999}.rc .m tr:nth-child(even) td{background:#f1f9f5}
 .ok{color:#067a3b}.rc .m td.bad{color:#b00000}
 .sign{margin-top:auto;display:flex;justify-content:space-between;padding:0 8mm}.sign span{border-top:2px solid var(--t);width:60mm;text-align:center;font-weight:bold;font-size:12px;padding-top:4px}
 .rs th,.rs td{border:1px solid #555;padding:2px 3px;text-align:center;font-size:11px}.rs th{background:#e7f2ee}.rs td.nm{text-align:left}.rs td.bad{color:#b00000;font-weight:bold}.rs tr{break-inside:avoid}.rs thead{display:table-header-group}
 .rs .top th{background:#fff;border:0;font-size:13px}.xst{break-before:page}.xst table{margin-bottom:8px}.xst h4{margin:6px 0 2px;color:var(--t)}
 .bw .rh h2,.bw .rh h3,.bw .pt,.bw .m th,.bw .ok,.bw .m td.bad,.bw td.bad{color:#000!important}.bw th,.bw .m tr td{background:#fff!important}.bw2 th,.bw2 .m td{border-width:0 0 1px!important}
 .rc .info td,.rc .info td:nth-child(odd),.rc .m th,.rc .m td{font-size:12pt}.rc .info td,.rc .m th,.rc .m td{padding:4px 3px}
 .rc[class*=fx]{box-shadow:inset 0 0 0 3mm var(--t),inset 0 0 0 4.2mm var(--g)}
 .rc[class*=fx] .rh{background:linear-gradient(120deg,var(--t),var(--t2));color:#fff;border-radius:14px;padding:10px;border-bottom:5px solid var(--g)}
 .rc[class*=fx] .rh h2,.rc[class*=fx] .rh h3{color:#fff}.rc[class*=fx] .rh img{background:#fff;border-radius:50%;padding:4px}
 .rc[class*=fx] .info{margin-top:8px}.rc[class*=fx] .info td{border-bottom:2px solid #fff;background:var(--s)}.rc[class*=fx] .info td:nth-child(odd){color:var(--t)}
 .rc[class*=fx] .pt{background:linear-gradient(90deg,var(--t),var(--t2));color:#fff;border:0;border-left:8px solid var(--g);border-radius:8px;padding:4px 12px;margin:10px 0 4px;text-transform:uppercase;letter-spacing:1px}
 .rc[class*=fx] .m th{background:var(--t);color:#fff;border-bottom:4px solid var(--g)}.rc[class*=fx] .m td{border-bottom:1px solid var(--g)}.rc[class*=fx] .m tr:nth-child(even) td{background:var(--s)}
 .rc[class*=fx] .m tr:nth-last-child(2) td{background:var(--g);color:#000;border-bottom:2px solid var(--t)}
 .rc[class*=fx] .sign span{border-top-color:var(--g);color:var(--t)}
 .rc.fx1{--t2:#7b4bd6;--s:#f3eefe}.rc.fx2{--t2:#0a8fb8;--s:#e8f6fb}.rc.fx3{--t2:#d6456b;--s:#fff0e8}
 .rc.lh[class*=fx] .rh{background:none;border:0;color:#000}.rc.lh[class*=fx] .rh h3{color:var(--t)}
 .rc[class*=bk] .rh h2,.rc[class*=bk] .rh h3,.rc[class*=bk] .pt,.rc[class*=bk] .m th,.rc[class*=bk] .m td.ok,.rc[class*=bk] .m td.bad{color:#000}
 .rc[class*=bk] .m th,.rc[class*=bk] .m tr:nth-child(n) td{background:#fff}.rc[class*=bk] .m td.bad{text-decoration:underline}
 .rc.bk1{font-family:Georgia,"Times New Roman",serif;box-shadow:inset 0 0 0 4mm #fff,inset 0 0 0 4.8mm #000,inset 0 0 0 5.8mm #fff,inset 0 0 0 6.1mm #000}
 .rc.bk1 .rh{border-bottom:3px double #000;padding-bottom:6px}.rc.bk1 .rh h2{font-family:Georgia,"Times New Roman",serif}.rc.bk1 .info td{border-bottom:1px dotted #000}
 .rc.bk1 .pt{text-align:center;border:0;border-block:1px solid #000;font-variant:small-caps;letter-spacing:2px;margin:10px 0 6px}
 .rc.bk1 .m th{border-block:2px solid #000}.rc.bk1 .m td{border-bottom:1px solid #000}.rc.bk1 .sign span{border-top-width:1px}
 .rc.bk2 .rh{border:2px solid #000;padding:6px;margin-bottom:6px}.rc.bk2 .info td{border:1px solid #000;padding-inline:6px}.rc.bk2 .info td:nth-child(odd){color:#000;text-transform:uppercase}
 .rc.bk2 .pt{background:#000;color:#fff;text-align:center;border:0;padding:4px;text-transform:uppercase;letter-spacing:3px}
 .rc.bk2 .m th,.rc.bk2 .m td{border:1px solid #000}.rc.bk2 .m th{border-bottom-width:3px}.rc.bk2 .m tr:nth-last-child(2) td{border-block:3px solid #000}
 .rc.bk3{font-family:Helvetica,Arial,sans-serif}.rc.bk3 .rh{border-top:8px solid #000;border-bottom:1px solid #000;padding-block:8px}.rc.bk3 .info{margin-top:8px}.rc.bk3 .info td{border-bottom:1px solid #bbb}
 .rc.bk3 .pt{border:0;font-size:20px;text-transform:uppercase;letter-spacing:4px;margin-top:14px}.rc.bk3 .m th{text-align:center;border-bottom:4px solid #000}.rc.bk3 .m td{border-bottom:1px solid #bbb}
 .rc.bk3 .m tr:nth-last-child(2) td{border-block:3px solid #000}.rc.bk3 .sign span{border-top-width:1px}
 .rc.bk4 .rh{background:#000;color:#fff;padding:12px 10px;margin:0 -4mm 10px;border-bottom:6px double #fff;box-shadow:0 3px 0 #000}
 .rc.bk4 .rh h2,.rc.bk4 .rh h3{color:#fff}.rc.bk4 .rh img{background:#fff;padding:4px;border-radius:8px}
 .rc.bk4 .info{border:1.5px solid #000}.rc.bk4 .info td{border-bottom:1px solid #999;padding-inline:8px}.rc.bk4 .info td:nth-child(odd){color:#000}
 .rc.bk4 .pt{border:0;border-left:8px solid #000;border-bottom:2px solid #000;padding:2px 10px;margin:12px 0 6px}
 .rc.bk4 .m{border:1.5px solid #000}.rc.bk4 .m th{border-bottom:3px solid #000}.rc.bk4 .m td{border-bottom:1px solid #999}.rc.bk4 .m tr:nth-last-child(2) td{border-block:2px solid #000}
 .rc.lh.bk4 .rh{background:none;color:#000;margin:0 0 8px;padding:0;border:0;box-shadow:none}.rc.lh.bk4 .rh h3{color:#000;border-block:2px solid #000;padding:3px}
 .rc.bk5{border-left:12mm solid #000}.rc.bk5 .rh{border-bottom:5px solid #000;padding-bottom:8px}.rc.bk5 .info td{border-bottom:1px solid #000}
 .rc.bk5 .pt{background:#000;color:#fff;border:0;padding:4px 10px;width:max-content;margin-bottom:0}.rc.bk5 .m th{border-block:2px solid #000}.rc.bk5 .m td{border-bottom:1px solid #000;border-right:1px solid #ccc}.rc.bk5 .m tr:nth-last-child(2) td{border-bottom:4px solid #000}
 .rc.bk6{font-family:"Courier New",Courier,monospace}.rc.bk6 .rh{border-block:2px dashed #000;padding-block:8px}.rc.bk6 .rh h2{font-family:"Courier New",Courier,monospace;font-size:19px!important}.rc.bk6 .info td{border-bottom:1px dashed #000}
 .rc.bk6 .pt{border:0;text-align:center;text-transform:uppercase}.rc.bk6 .m th,.rc.bk6 .m td{border:1px dashed #000;padding-inline:2px}.rc.bk6 .sign span{border-top:2px dashed #000}
 .rc.lh .rh>img,.rc.lh .rh>.ph,.rc.lh .school{display:none}`;
 const paint=()=>{const v=m.querySelector('#th')?.value||'#0b6b4b,#0b6b4b',[t,g,fx]=v.startsWith('bw')?['#000','#000']:v.split(',');m.querySelectorAll('.rc,.rs').forEach(x=>{x.style.setProperty('--t',t);x.style.setProperty('--g',g);x.classList.remove('bw','bw1','bw2','fx1','fx2','fx3','bk1','bk2','bk3','bk4','bk5','bk6');if(v.startsWith('bw'))x.classList.add('bw',v);if(fx)x.classList.add(fx)})};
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
   show(head(`Promotion Sheet – ${e.session}`,`Class ${cl(e.cls,e.sec)}`)+`<table class="grid-t">${groups.map(([t,l])=>`<tr><th colspan="7">${esc(t)} (${l.length})</th></tr><tr>${['Sr.','Roll','Adm No','Student Name','Father Name','Marks','%'].map(h=>`<th>${h}</th>`).join('')}</tr>${l.map((r,n)=>`<tr>${[n+1,r.s.roll,r.s.adm,r.s.name,r.s.father,r.got+'/'+r.max,r.pc.toFixed(1)].map(v=>`<td>${esc(v)}</td>`).join('')}</tr>`).join('')}`).join('')}</table>`+sign('Class Teacher','Exam Incharge','Principal'));
  };
 }

 async function results(e){
  const [list,snap]=await Promise.all([roster(e),getDocs(query(collection(db,'examMarks'),where('examId','==',e.id),where('cls','==',e.cls),where('sec','==',e.sec)))]);
  const marks={};snap.forEach(d=>marks[d.data().subject]=d.data().marks);
  let missing=0;
  // group classes: count only the subjects of the student's own group
  const G=(await getDoc(doc(db,'groups','setup'))).data(),on=G?.on.includes(e.cls);
  const map=on?(await getDoc(doc(db,'groups',encodeURIComponent('choice_'+e.cls+'_'+e.sec)))).data()?.map||{}:{};
  const rows=list.map(s=>{let got=0,max=0,failed=0,incomplete=false;
   const g=on?G.list.find(x=>x.id===map[snapIds[e.cls+'|'+e.sec].get(s)]?.g):null;if(on&&!g)incomplete=true;
   const subs=e.papers.map(p=>{if(g&&![...g.comp,...g.el].some(x=>subName(x)===subName(p.s)))return{...p,v:'—',off:true,pc:NaN};const v=marks[p.s]?.[s.adm];if(v===undefined||v===''){missing++;incomplete=true}const n=v==='A'?0:+v||0,pc=n/p.total*100;got+=n;max+=p.total;if(pc<e.pass)failed++;return{...p,v:v??'-',pc}});
   const pc=max?got/max*100:0,pass=!incomplete&&failed<=e.allow&&pc>=e.pass;
   return{s,g:g?.id||'',gn:g?.name||'',subs,got,max,pc,result:incomplete?'Incomplete':pass?'Pass':'Fail',grade:pass?grade(pc,e.grades):incomplete?'-':'F',pos:'-'}});
  // positions are separate for each group
  for(const k of new Set(rows.map(r=>r.g))){const pass=rows.filter(r=>r.g===k&&r.result==='Pass'),marksList=[...new Set(pass.map(r=>r.got))].sort((a,b)=>b-a);pass.forEach(r=>r.pos=ord(marksList.indexOf(r.got)+1))}
  return{rows,missing};
 }

 function home(){
  if(boss)return import('./examflow.js').then(x=>x.flow(m,{db,S,all,esc,say,fail,NAMES,addClasses,edit,entry,actions,reports,summary})).catch(fail);
  const live=all.filter(e=>!e.hidden);
  m.innerHTML=`<div class="box noprint">${boss?`<button class="go" id="new">New exam</button> <button id="rpt">Generate reports</button> <label>School summary <select id="sm"><option value="">Select exam</option>${[...new Set(live.map(e=>e.name+' | '+e.session))].map(x=>`<option>${esc(x)}</option>`).join('')}</select></label>`:''}
  <label>Class exam <select id="ex"><option value="">Select</option>${live.filter(own).map(e=>`<option value="${esc(e.id)}">${esc(`${e.name} ${e.session} – ${cl(e.cls,e.sec)}${e.locked?' (locked)':''}`)}</option>`).join('')}</select></label><div id="act"></div></div><div class="box" id="res"></div>`;
  const $=s=>m.querySelector(s);
  if(boss)import('./examsetup.js').then(x=>x.setupBox(m.querySelector('#res'),{db,all,esc,say,fail,done:()=>exams(m,{db,S,me,esc,say,fail}).catch(fail)})).catch(fail);
  if(boss){$('#new').onclick=create;$('#rpt').onclick=reports;$('#sm').onchange=()=>$('#sm').value&&summary($('#sm').value).catch(fail)}
  if(boss&&all.length){
   const terms=[...new Set(all.map(e=>e.name+' | '+e.session))],of=k=>all.filter(e=>e.name+' | '+e.session===k);
   $('#res').insertAdjacentHTML('beforebegin',`<details class="box noprint" id="mg"><summary>Manage exams (hide or delete)</summary>${terms.map((k,i)=>{const h=of(k).every(e=>e.hidden);return`<p><b>${esc(k)}</b> (${of(k).length} classes${h?', hidden':''}) <button data-h="${i}">${h?'Show':'Hide'}</button> <button class="go danger" data-d="${i}">Delete</button></p>`}).join('')}<p><select id="one"><option value="">Or delete one class exam…</option>${all.map(e=>`<option value="${esc(e.id)}">${esc(`${e.name} ${e.session} – ${cl(e.cls,e.sec)}`)}</option>`).join('')}</select></p></details>`);
   const again=()=>{home();m.querySelector('#mg')?.setAttribute('open','')};
   m.querySelectorAll('[data-h]').forEach(b=>b.onclick=async()=>{const list=of(terms[b.dataset.h]),hidden=!list.every(e=>e.hidden),batch=writeBatch(db);
    list.forEach(e=>batch.set(doc(db,'exams',e.id),{hidden},{merge:true}));try{b.disabled=true;await batch.commit();list.forEach(e=>e.hidden=hidden);again()}catch(x){fail(x)}});
   const remove=async(list,label)=>{if(await ask(`Permanently delete ${label} with all its marks and results? Type DELETE to confirm.`,{input:true,danger:true})!=='DELETE')return;
    try{for(const e of list){const marks=(await getDocs(query(collection(db,'examMarks'),where('examId','==',e.id)))).docs;
      for(let i=0;i<marks.length;i+=100){const b=writeBatch(db);marks.slice(i,i+100).forEach(d=>b.delete(d.ref));await b.commit()}
      const b=writeBatch(db);b.delete(doc(db,'exams',e.id));await b.commit();all.splice(all.indexOf(e),1)}
     say('Deleted')}catch(x){fail(x)}again()};
   m.querySelectorAll('[data-d]').forEach(b=>b.onclick=()=>remove(of(terms[b.dataset.d]),terms[b.dataset.d]));
   $('#one').onchange=()=>{const e=all.find(x=>x.id===$('#one').value);if(e)remove([e],`${e.name} ${e.session}, class ${cl(e.cls,e.sec)}`)};
  }
  $('#ex').onchange=()=>{const e=all.find(x=>x.id===$('#ex').value);if(e)actions(e)};
  $('#act').insertAdjacentHTML('beforebegin',`<div class="xcards">${[...$('#ex').options].slice(1).map(o=>{const e=all.find(x=>x.id===o.value);return`<button data-ex="${esc(e.id)}"><b>${esc('Class '+cl(e.cls,e.sec))}</b>${esc(e.name+' '+e.session)}<small>${e.locked?'🔒 Locked':'Open'} · ${e.papers.length} subjects</small></button>`}).join('')}</div>`);
  m.querySelectorAll('[data-ex]').forEach(b=>b.onclick=()=>{m.querySelectorAll('[data-ex]').forEach(x=>x.classList.toggle('on',x===b));$('#ex').value=b.dataset.ex;$('#ex').onchange()});
 }
 let keep=null;
 async function addClasses(name,session,slots){
  const batch=writeBatch(db),made=[];
  for(const k of slots){const[cls,sec]=k.split('|'),id=encodeURIComponent([session,name,cls,sec].join('_')).replace(/\./g,'%2E');
   if(all.some(x=>x.id===id))continue;
   const first=all.find(x=>x.name===name&&x.session===session);
   const d={name,session,cls,sec,incharge:'',pass:first?.pass??40,allow:board(cls)?0:2,locked:false,papers:[]};
   if(first?.openAt){d.openAt=first.openAt;d.closeAt=first.closeAt}
   if(first?.grades)d.grades=first.grades;
   batch.set(doc(db,'exams',id),d);made.push({id,...d})}
  if(made.length){await batch.commit();all.push(...made)}
  return made.length;
 }
 function actions(e,only){
  if(only)keep=only;
  const a=m.querySelector('#act');
  a.innerHTML=`<p><select id="sub">${e.papers.filter(p=>mine(e,p.s)).map(p=>`<option>${esc(p.s)}</option>`).join('')}</select> ${open(e)?'<button id="mk" class="go">Enter marks</button>':'<span>Marks entry is closed.</span>'} <button id="aw">Award list</button></p>${own(e)?`<p><button id="st">Result statement</button> <button id="cd">Result cards</button> <select id="th"><option value="#0b6b4b,#0b6b4b">School format</option><option value="#12483f,#d99a22">Green &amp; gold</option><option value="#14315c,#c49a3a">Navy &amp; gold</option><option value="#6d1f33,#c9973f">Maroon &amp; gold</option><option value="#3b1c8c,#f2b632,fx1">★ Royal purple &amp; gold</option><option value="#06406e,#ffc43d,fx2">★ Ocean blue</option><option value="#a8262b,#ffb347,fx3">★ Sunset red &amp; orange</option><option value="#000,#000,bk1">B&amp;W – University classic</option><option value="#000,#000,bk2">B&amp;W – Board marksheet</option><option value="#000,#000,bk3">B&amp;W – Swiss modern</option><option value="#000,#000,bk4">B&amp;W – Header banner</option><option value="#000,#000,bk5">B&amp;W – Bold side band</option><option value="#000,#000,bk6">B&amp;W – Typewriter</option><option value="bw1">Black &amp; white – classic</option><option value="bw2">Black &amp; white – minimal</option></select> <label>Logos <select id="lg2"><option value="2">Two</option><option value="1">One</option></select></label> <label><input type="checkbox" id="lh"> Letterhead paper</label> <label>Top and bottom space (mm) <input type="number" id="mm" value="45" min="0" max="80" style="width:70px"></label> <label>Signature space from bottom (mm) <input type="number" id="sg" value="20" min="5" max="80" style="width:70px"></label> <label><input type="checkbox" id="ph"> Photo on card</label> <label>Statement order <select id="so"><option value="roll">Roll number</option><option value="pos">Position</option></select></label> ${e.name.startsWith('Annual')?'<button id="pm">Promotion sheet</button>':''} <button id="at">Attendance sheet</button> <button id="ds">Date sheet</button> <button id="sl">Roll no. slips</button> <button id="ed">Edit setup</button> <button id="lk">${e.locked?'Unlock':'Lock'} result</button></p>`:''}`;
  if(boss){const d=document.createElement('details');d.innerHTML='<summary>Print options (colour, letterhead, logos, order)</summary><div></div>';
   ['#th','#lg2','#lh','#mm','#sg','#ph','#so'].forEach(s=>{const x=a.querySelector(s);if(x)d.lastChild.append(x.closest('label')||x)});a.append(d)}
  if(keep){a.querySelectorAll('p button').forEach(b=>{if(!keep.includes(b.id))b.remove()});if(!keep.includes('aw'))a.querySelector('#sub')?.remove();if(!keep.includes('st'))a.querySelector('details')?.remove()}
  const on=(id,f)=>{const b=a.querySelector(id);if(b)b.onclick=()=>Promise.resolve(f()).catch(fail)};
  const paper=()=>e.papers.find(p=>p.s===a.querySelector('#sub').value);
  const title=`${e.name} ${e.session}`,cls=`Class ${cl(e.cls,e.sec)}`;
  const dated=e.papers.filter(p=>p.date);
  const sheetRows=()=>table(['Date','Day','Time','Paper'],(e.sheet||dated.map(p=>({...p,p:p.s}))).map(r=>[String(r.date||'').split('-').reverse().join('-'),r.day||(r.date?new Date(r.date).toLocaleDateString('en-GB',{weekday:'long'}):''),r.time,r.p]));
  on('#mk',()=>entry(e,paper().s));
  if(!boss)a.querySelectorAll('#pm,#at,#ds,#sl,#ed,#lk').forEach(x=>(x.closest('label')||x).remove());
  on('#aw',async()=>{const l=(await takers(e,paper().s,await roster(e))).list;show(head(`Award List of ${title}`,`${cls}   Subject: ${paper().s}   Total: ${paper().total}   Teacher: ${paper().teacher||'________'}`)+table(['Roll No','Student Name','Father Name','Obj. Marks','Sub. Marks','Obt. Marks','Rechecked'],l.map(s=>[s.roll,s.name,s.father,'','','','']))+sign('Sub. Teacher','Checked by','Principal'))});
  on('#at',async()=>{const l=await roster(e);show(head(`${e.cls} Class Attendance Sheet – ${title}`,`${cls}   No. of Students: ${l.length}   Incharge: ${e.incharge}`)+table(['Roll No','Student Name','Father Name',...(dated.length?dated:e.papers).map(p=>`${p.s} ${p.date}`)],l.map(s=>[s.roll,s.name,s.father,...(dated.length?dated:e.papers).map(()=>'')])),true)});
  on('#ds',()=>show(head(`Date Sheet – ${title}`,cls)+sheetRows()+sign('Exam Incharge','Principal')));
  on('#sl',async()=>{const l=await roster(e);show(l.map((s,i)=>`<div style="border:1px solid #000;padding:8px;margin-bottom:10px;break-inside:avoid">${head('Roll Number Slip – '+title,cls)}<p>Roll No: <b>${esc(s.roll)}</b> &nbsp; Name: ${esc(s.name)} &nbsp; Father: ${esc(s.father)}</p>${sheetRows()}</div>`).join(''))});
  on('#st',async()=>{const{rows,missing}=await results(e),P=e.papers,n=P.length+9;
   const heading=banner(`${cl(e.cls,e.sec)} Class Result Statement – ${e.name} Examination – Session ${e.session}`,`Class Teacher: ${e.incharge} | Students: ${rows.length} | Subjects: ${P.length}`);
   const tr=(a,tag='td')=>`<tr>${a.map(v=>`<${tag}>${esc(v)}</${tag}>`).join('')}</tr>`;
   const tbl=(h,body)=>`<table><tr>${h.map(x=>`<th>${esc(x)}</th>`).join('')}</tr>${body.map(r=>tr(r)).join('')}</table>`;
   const stat=P.map((p,i)=>{const v=rows.map(r=>r.subs[i]).filter(x=>!x.off),here=v.filter(x=>x.v!=='A'&&x.v!=='-'),ok=here.filter(x=>x.pc>=e.pass).length;return{p,ok,no:here.length-ok,ab:v.filter(x=>x.v==='A').length,rate:here.length?(ok/here.length*100).toFixed(2):'-',mean:here.length?(here.reduce((a,x)=>a+ +x.v,0)/here.length).toFixed(2):'-'}});
   const absent=rows.filter(r=>r.subs.every(x=>x.off||x.v==='A')).length,pass=rows.filter(r=>r.result==='Pass').length,app=rows.length-absent;
   const top=rows.filter(r=>['1st','2nd','3rd'].includes(r.pos)).sort((a,b)=>b.got-a.got);
   show(`<style>${CSS}@page{size:A4 landscape;margin:8mm 8mm 12mm;@bottom-right{content:"Page " counter(page) " of " counter(pages);font-size:10px}}</style>${missing?`<p class="noprint">⚠ ${missing} marks are not entered yet.</p>`:''}<div class="rs"><table class="grid-t"><thead><tr class="top"><th colspan="${n}">${heading}</th></tr>
   <tr><th rowspan="2">Roll No.</th><th colspan="2">Subjects</th>${P.map(p=>`<th>${esc(p.s)}</th>`).join('')}${['Total Marks','Total Obt. Marks','%age','Pass/ Fail','Grade','Position'].map(h=>`<th rowspan="4">${h}</th>`).join('')}</tr>
   <tr><th colspan="2">Subject Teacher Name</th>${P.map(p=>`<th>${esc(p.teacher||'')}</th>`).join('')}</tr><tr><th></th><th colspan="2">Total Marks</th>${P.map(p=>`<th>${p.total}</th>`).join('')}</tr>
   <tr><th></th><th>Student Name</th><th>Father Name</th>${P.map(p=>`<th>${+(p.total*e.pass/100).toFixed(1)}</th>`).join('')}</tr></thead>
   <tbody>${ordered(rows).map(r=>`<tr><td>${esc(r.s.roll)}</td><td class="nm">${esc(r.s.name)}</td><td class="nm">${esc(r.s.father)}</td>${r.subs.map(x=>`<td class="${x.v!=='-'&&x.pc<e.pass?'bad':''}">${esc(x.v)}</td>`).join('')}<td>${r.max}</td><td>${r.got}</td><td>${r.pc.toFixed(2)}</td><td class="${r.result==='Fail'?'bad':''}">${r.result.toUpperCase()}</td><td>${r.grade}</td><td>${r.pos==='-'?'----':r.pos}</td></tr>`).join('')}</tbody></table>
   <div class="xst">${heading}<h4>TEACHER EVALUATION STATISTICS</h4><table>${[['Teacher Name',...stat.map(x=>x.p.teacher||'')],['Subject Name',...stat.map(x=>x.p.s)],['Total Marks',...stat.map(x=>x.p.total)],['Pass Students',...stat.map(x=>x.ok)],['Fail Students',...stat.map(x=>x.no)],['Absent Students',...stat.map(x=>x.ab)],['Pass %age',...stat.map(x=>x.rate)],['Mean Score',...stat.map(x=>x.mean)]].map(a=>tr(a)).join('')}</table>
   <div style="display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px;align-items:start">${[['CLASS STATISTICS',tbl(['Item','Value'],[['No. of Total Students',rows.length],['No. of Pass Students',pass],['No. of Fail Students',rows.filter(r=>r.result==='Fail').length],['No. of Absent Students',absent],['No. of Appeared Students',app],['Result (%)',app?(pass/app*100).toFixed(2):'-']])],
    ['EXAM RULES',tbl(['Rule'],[[`Passing marks: ${e.pass}% of each subject`],[`${e.allow+1} or more failed subjects = Grade F`],[`Overall below ${e.pass}% also fails`],['F graded students get no position'],['Only PASS students get a position; equal marks share it']])],
    ['GRADING RULE',tbl(['Grade','From'],[...['A+','A','B','C','D'].map((x,i)=>[x,(e.grades||LIMITS)[i]+'%']),['F','Below '+(e.grades||LIMITS)[4]+'%']])],
    ['GRADE-WISE EVALUATION',tbl(['Grade','Students'],[...['A+','A','B','C','D','F'].map(g=>[g,rows.filter(r=>r.grade===g).length]),['Total',rows.length]])]].map(([t,h])=>`<div style="flex:1"><h4>${t}</h4>${h}</div>`).join('')}</div>
   <h4>POSITION HOLDERS</h4>${tbl(['Position','Group','Student Name','Father Name','Obt. Marks','Total Marks','%age','Grade'],top.map(r=>[r.pos,r.gn||'—',r.s.name,r.s.father,r.got,r.max,r.pc.toFixed(2),r.grade]))}${sign('Prepared by','Checked by','Principal')}</div></div>`,true);paint()});
  on('#cd',async()=>{const{rows,missing}=await results(e);if(missing&&!await ask(`${missing} marks are missing. Continue?`))return;
   const top=Math.max(0,...rows.filter(r=>r.result==='Pass').map(r=>r.pc)).toFixed(2),val=id=>Math.min(80,Math.max(0,+m.querySelector(id).value||0));
   const lh=m.querySelector('#lh').checked,space=lh?val('#mm'):0;
   const pics=m.querySelector('#ph').checked?await Promise.all(rows.map(r=>getDoc(doc(db,'studentPhotos',idOf(r.s.adm))).then(d=>d.data()?.data,()=>''))):[];
   const line=(a,b,c,d)=>`<tr><td>${a}</td><td ${c?'':'colspan="3"'}>${esc(b)}</td>${c?`<td>${c}</td><td>${esc(d)}</td>`:''}</tr>`;
   const td=(v,c='')=>`<td class="${c}">${esc(v)}</td>`;
   show(`<style>${CSS}@page{size:A4 portrait;margin:0}.rc{padding-top:${space||10}mm;padding-bottom:${space+val('#sg')}mm}</style>`+rows.map((r,i)=>`<div class="rc${lh?' lh':''}"><div class="rh">${logo()}<div><div class="school"><h2 style="white-space:nowrap;font-size:22px">${esc(schoolName().toUpperCase())}</h2>Rahim Yar Khan<br>Labour Colony, Hussain Abad<br>Contact: 0685953318 &nbsp; Email: wws_rykg@yahoo.com</div><h3>${esc(e.name.toUpperCase())} EXAMINATION - SESSION ${esc(e.session)}</h3></div>${logo2()}</div>
   ${pics[i]?.startsWith('data:image/')?`<img src="${esc(pics[i])}" alt="" style="align-self:flex-end;width:70px;height:88px">`:''}
   <table class="info">${line("STUDENT'S NAME:",r.s.name)}${line("FATHER'S NAME:",r.s.father)}${line('ROLL NO.:',r.s.roll,'CLASS:',cl(e.cls,e.sec))}${line('POSITION IN CLASS:',r.pos,'FIRST POSITION HOLDER PERCENTAGE:',(rows.find(x=>x.g===r.g&&x.pos==='1st')?.pc.toFixed(2)??'-')+'%')}${line('NO. OF STUDENTS IN CLASS:',rows.length,'CLASS TEACHER:',e.incharge)}</table>
   <h3 class="pt">Progress in Subjects</h3><table class="m"><tr>${['Sr. No.','Subjects','Total Marks','Obtaining Marks','Subject Percentage','Subject Result','Subject Grade'].map(h=>`<th>${h}</th>`).join('')}</tr>${r.subs.filter(x=>!x.off).map((x,j)=>{const none=x.v==='-',ab=x.v==='A',ok=x.pc>=e.pass,c=none||(!ab&&ok)?'':'bad';return`<tr>${td(j+1)}${td(x.s)}${td(x.total)}${td(ab?'Absent':x.v,c)}${td(none||ab?'-':x.pc.toFixed(2)+'%',c)}${td(none?'-':ab?'ABSENT':ok?'PASS':'FAIL',c||(none?'':'ok'))}${td(none||ab?'-':ok?grade(x.pc):'F')}</tr>`}).join('')}
   <tr>${`<td colspan="2">Over All Result Status</td>`}${td(r.max)}${td(r.got)}${td(r.pc.toFixed(2)+'%')}${td(r.result,r.result==='Pass'?'ok':'bad')}${td(r.grade)}</tr><tr><td colspan="3">Teacher's Remarks</td><td colspan="4">${REMARK[r.grade]||''}</td></tr></table>
   <div class="sign"><span>Class Teacher</span><span>Principal</span></div></div>`).join(''));paint()});
  on('#pm',()=>promotion(e));
  on('#ed',()=>edit(e));
  on('#lk',async()=>{await setDoc(doc(db,'exams',e.id),{locked:!e.locked},{merge:true});e.locked=!e.locked;say(e.locked?'Result locked':'Unlocked');actions(e)});
 }

 async function entry(e,subject){
  if(e.locked)return say('This result is locked');
  const p=e.papers.find(x=>x.s===subject),id=e.id+'_'+encodeURIComponent(subject).replace(/\./g,'%2E');
  let[list,snap]=await Promise.all([roster(e),getDocs(query(collection(db,'examMarks'),where('examId','==',e.id),where('cls','==',e.cls),where('sec','==',e.sec),where('subject','==',subject)))]);
  list=[...list];
  const old=snap.docs[0]?.data().marks||{},b=m.querySelector('#res');
  const t=await takers(e,subject,list);list=t.list;
  (await import('./marksentry.js')).marksEntry(b,{db,e,subject,p,id,list,old,me,esc,say,fail});
  if(t.note)b.insertAdjacentHTML('afterbegin',`<p class="noprint" style="color:#b00"><b>${esc(t.note)}</b></p>`);
 }

 // group classes: only the students whose group has this subject
 async function takers(e,subject,list){
  const G=(await getDoc(doc(db,'groups','setup'))).data();
  if(!G?.on.includes(e.cls))return{list,note:''};
  const map=(await getDoc(doc(db,'groups',encodeURIComponent('choice_'+e.cls+'_'+e.sec)))).data()?.map||{},sid=snapIds[e.cls+'|'+e.sec];
  const has=g=>[...g.comp,...g.el].some(x=>subName(x)===subName(subject));
  const gs=G.list.filter(g=>g.cls===e.cls),groupOf=s=>gs.find(g=>g.id===map[sid.get(s)]?.g);
  // a subject that only some groups take: a student with no group is left out
  const some=gs.some(has)&&!gs.every(has),none=list.filter(s=>!groupOf(s)).length;
  return{list:list.filter(s=>{const g=groupOf(s);return g?has(g):!some}),
   note:!none?'':some?`${none} student(s) have no group and are not listed. Set them under Subjects → Subject groups → Students' choices.`:`${none} student(s) have no group yet.`};
 }

 function create(){
  const slots=S.classes.flatMap(c=>c.sections.split(',').map(x=>x.trim()).filter(Boolean).map(s=>c.name+'|'+s)),b=m.querySelector('#res');
  b.innerHTML=`<form><label>Exam <select id="nm">${NAMES.map(n=>`<option>${n}</option>`).join('')}</select></label> <label>Session <input id="ss" value="${esc(S.year)}" required></label><p><label><input type="checkbox" id="al"> <b>Select all classes</b></label></p><p>${slots.map(k=>`<label><input type="checkbox" class="sl" value="${esc(k)}"> ${esc(cl(...k.split('|')))}</label>`).join(' &nbsp; ')}</p><button class="go">Create</button></form>`;
  b.querySelector('#al').onchange=ev=>b.querySelectorAll('.sl').forEach(c=>c.checked=ev.target.checked);
  b.querySelector('form').onsubmit=async ev=>{ev.preventDefault();const name=b.querySelector('#nm').value,session=b.querySelector('#ss').value.trim(),batch=writeBatch(db),made=[];
   b.querySelectorAll('.sl:checked').forEach(c=>{const[cls,sec]=c.value.split('|'),id=encodeURIComponent([session,name,cls,sec].join('_')).replace(/\./g,'%2E');
    if(all.some(x=>x.id===id))return;
    const line=(S.classSubjects||'').split('\n').find(l=>l.split(':')[0].trim()===cls);
    const subs=line?line.slice(line.indexOf(':')+1).split(',').map(subName).filter(Boolean):SUBJECTS.slice(0,6);
    const d={name,session,cls,sec,incharge:'',pass:40,allow:board(cls)?0:2,locked:false,papers:subs.map(s=>({s,total:100,date:'',time:''}))};
    batch.set(doc(db,'exams',id),d);made.push({id,...d})});
   if(!made.length)return say('Select a class without this exam');
   try{await batch.commit();all.push(...made);say(`${made.length} created. Now check each with Edit setup.`);home()}catch(x){fail(x)}};
 }
 async function edit(e){
  const b=m.querySelector('#res');
  const tt=await getDoc(doc(db,'timetable','main')).then(d=>d.data(),()=>null)||(await import('./tt-core.js')).DEF;
  // empty teacher boxes are filled from the time table; saved names are kept
  const saved=(await getDoc(doc(db,'groups','subjectNames'))).data()?.names||{};
  const auto=(await import('./ttlink.js')).classTeachers(tt,S,e.cls,e.sec,e.papers.map(p=>p.s),saved);
  const filled=e.papers.map(p=>({...p,teacher:p.teacher||auto.teachers[p.s]||''})),incharge=e.incharge||auto.incharge;
  const names=[...new Set([...tt.teachers.map(t=>t.short),...filled.map(p=>p.teacher).filter(Boolean)])].sort();
  const inp=(k,v,type='text',x='')=>`<input data-k="${k}" type="${type}" value="${esc(v??'')}" ${x}>`;
  const row=p=>`<tr><td>${inp('s',p.s,'text','list="subs" placeholder="Select or type" required size="14"')}</td><td>${inp('total',p.total,'number','min="1" required')}</td><td>${inp('date',p.date,!p.date||/^\d{4}-\d\d-\d\d$/.test(p.date)?'date':'text')}</td><td>${inp('time',p.time,'text','placeholder="9:00 – 12:00"')}</td><td>${inp('teacher',p.teacher,'text','list="tn" placeholder="Select or type"')}</td><td><button type="button" class="rm" >✕ Remove</button></td></tr>`;
  b.innerHTML=`<form><h3>Exam setup – ${esc(e.name+' – Class '+cl(e.cls,e.sec))}</h3><div class="two"><label>Class teacher <input id="in" value="${esc(incharge)}" list="tn"></label><label>Pass % in each subject <input id="pa" type="number" value="${e.pass}"></label><label>Failed subjects allowed to still pass <input id="al" type="number" min="0" value="${e.allow}"></label></div>
  <p><b>ٹیچرز کے نام ٹائم ٹیبل سے خود آتے ہیں۔ چیک کر کے Save setup دبائیں۔</b></p>
  <p>Date and time make the <b>Date sheet</b>. Subject teacher appears on the result statement, award list and teacher evaluation.</p><datalist id="subs">${SUBJECTS.map(n=>`<option value="${esc(n)}">`).join('')}</datalist><datalist id="tn">${names.map(n=>`<option value="${esc(n)}">`).join('')}</datalist>
  <div style="overflow-x:auto"><table class="setup"><thead><tr><th>Subject</th><th>Total marks</th><th>Paper date</th><th>Time</th><th>Subject teacher</th><th></th></tr></thead><tbody>${filled.map(row).join('')}</tbody></table></div>
  <div class="bar"><button type="button" id="add">+ Add subject</button> <button class="go">Save setup</button></div></form>`;
  const body=b.querySelector('tbody'),v=id=>b.querySelector(id).value;
  body.onclick=ev=>{if(ev.target.classList.contains('rm'))ev.target.closest('tr').remove()};
  b.querySelector('#add').onclick=()=>body.insertAdjacentHTML('beforeend',row({s:'',total:100}));
  b.querySelector('form').onsubmit=async ev=>{ev.preventDefault();
   const papers=[...body.rows].map(tr=>{const p={};tr.querySelectorAll('[data-k]').forEach(x=>p[x.dataset.k]=x.value.trim());p.total=+p.total;if(!e.papers.some(o=>o.s===p.s))p.s=subName(p.s);return{...e.papers.find(o=>o.s===p.s),...p}});
   if(!papers.length||new Set(papers.map(p=>p.s)).size!==papers.length)return say('Add each subject only once');
   const d={incharge:v('#in').trim(),pass:+v('#pa'),allow:+v('#al'),papers};
   try{
    // marks are stored under the subject name, so warn before a marked subject is removed or renamed
    const gone=(await getDocs(query(collection(db,'examMarks'),where('examId','==',e.id)))).docs.map(x=>x.data().subject).filter(s=>e.papers.some(p=>p.s===s)&&!papers.some(p=>p.s===s));
    if(gone.length&&!await ask(`Marks are already entered for ${gone.join(', ')}. If you remove or rename it, those marks will not show in the result. Continue?`,{danger:true}))return;
    await setDoc(doc(db,'exams',e.id),d,{merge:true});Object.assign(e,d);say('Saved')}catch(x){fail(x)}};
 }

 function reports(){
  const res=m.querySelector('#res'),keys=[...new Set(all.map(e=>e.name+' | '+e.session))];
  if(!keys.length)return say('Create an exam first');
  const KINDS={sum:'Overall summary',grp:'Group-wise summary',cls:'Class-wise summary',sub:'Subject-wise summary',tch:'Teacher evaluation',grd:'Grade distribution',top:'Position holders',fail:'Failed students',abs:'Absent students',cmp:'Exam comparison (pass %)'};
  res.innerHTML=`<div class="noprint"><h3>Generate reports</h3><select id="rx">${keys.map(k=>`<option>${esc(k)}</option>`).join('')}</select> <select id="rk">${Object.entries(KINDS).map(([k,v])=>`<option value="${k}">${v}</option>`).join('')}</select> <select id="rc"><option value="">All classes</option>${[...new Set(all.map(e=>e.cls))].map(c=>`<option>${esc(c)}</option>`).join('')}</select>
   <p><button class="go" id="go">Show report</button> <button id="ga">Show all together</button> <button id="pr">Print / PDF</button> <button id="x1">Export Excel</button> <button id="xa">All reports in one Excel</button> <button id="sh">Share on WhatsApp</button></p></div><div id="rp"></div>`;
  const $=s=>res.querySelector(s),memo={};
  const load=e=>memo[e.id]??=results(e);
  const pct=(a,b)=>b?(a/b*100).toFixed(1):'-',avg=a=>a.length?(a.reduce((x,y)=>x+y,0)/a.length).toFixed(1):'-';
  const tally=list=>{const here=list.filter(x=>x.v!=='A'&&x.v!=='-'),ok=here.filter(x=>x.pc>=x.pass).length,p=here.map(x=>x.pc);return[here.length,ok,here.length-ok,list.filter(x=>x.v==='A').length,pct(ok,here.length),avg(p),p.length?Math.max(...p).toFixed(1):'-',p.length?Math.min(...p).toFixed(1):'-']};
  const TH=['Appeared','Pass','Fail','Absent','Pass %','Average %','Highest %','Lowest %'];
  async function build(kind){
   const key=$('#rx').value,only=$('#rc').value,pick=e=>!only||e.cls===only;
   const data=await Promise.all(all.filter(e=>pick(e)&&(kind==='cmp'?e.session===key.split(' | ')[1]:e.name+' | '+e.session===key)).map(async e=>({e,c:cl(e.cls,e.sec),rows:(await load(e)).rows})));
   const papers=data.flatMap(d=>d.e.papers.map((p,i)=>({c:d.c,s:subName(p.s),t:p.teacher||'Not named',list:d.rows.filter(r=>!r.subs[i].off).map(r=>({...r.subs[i],pass:d.e.pass}))})));
   const group=k=>Object.entries(papers.reduce((o,p)=>{(o[p[k]]??=[]).push(...p.list);return o},{}));
   const n=(rows,r)=>rows.filter(x=>x.result===r).length;
   const stats=rows=>{const done=rows.filter(r=>r.result!=='Incomplete');return[rows.length,n(rows,'Pass'),n(rows,'Fail'),n(rows,'Incomplete'),pct(n(rows,'Pass'),done.length),avg(done.map(r=>r.pc)),done.length?Math.max(...done.map(r=>r.pc)).toFixed(1):'-']},SH=['Students','Pass','Fail','Incomplete','Pass %','Average %','Highest %'];
   if(kind==='sum')return[['Exam',...SH],[[key,...stats(data.flatMap(d=>d.rows))]]];
   if(kind==='grp')return[['Class','Group',...SH],data.flatMap(d=>[...new Set(d.rows.map(r=>r.gn))].filter(Boolean).map(g=>[d.c,g,...stats(d.rows.filter(r=>r.gn===g))]))];
   if(kind==='cls')return[['Class','Incharge','Students','Pass','Fail','Incomplete','Pass %','Average %','Highest %'],data.map(({e,c,rows})=>{const done=rows.filter(r=>r.result!=='Incomplete');return[c,e.incharge,rows.length,n(rows,'Pass'),n(rows,'Fail'),n(rows,'Incomplete'),pct(n(rows,'Pass'),done.length),avg(done.map(r=>r.pc)),done.length?Math.max(...done.map(r=>r.pc)).toFixed(1):'-']})];
   if(kind==='sub')return[['Subject',...TH],group('s').map(([k,l])=>[k,...tally(l)])];
   if(kind==='tch')return[['Teacher','Subject','Class',...TH],[...papers].sort((a,b)=>a.t.localeCompare(b.t)).map(p=>[p.t,p.s,p.c,...tally(p.list)]).concat(group('t').map(([k,l])=>[k,'OVERALL','All',...tally(l)]))];
   if(kind==='grd'){const G=['A+','A','B','C','D','F'];return[['Class',...G,'Total'],data.map(d=>[d.c,...G.map(g=>d.rows.filter(r=>r.grade===g).length),d.rows.length])]}
   if(kind==='top')return[['Class','Group','Position','Roll','Student Name','Father Name','Marks','%','Grade'],data.flatMap(d=>d.rows.filter(r=>['1st','2nd','3rd'].includes(r.pos)).sort((a,b)=>b.got-a.got).map(r=>[d.c,r.gn||'—',r.pos,r.s.roll,r.s.name,r.s.father,r.got+'/'+r.max,r.pc.toFixed(2),r.grade]))];
   if(kind==='fail')return[['Class','Roll','Student Name','Father Name','%','Failed subjects'],data.flatMap(d=>d.rows.filter(r=>r.result==='Fail').map(r=>[d.c,r.s.roll,r.s.name,r.s.father,r.pc.toFixed(2),r.subs.filter(x=>x.pc<d.e.pass).map(x=>x.s).join(', ')||'Overall marks']))];
   if(kind==='abs')return[['Class','Roll','Student Name','Father Name','Absent in'],data.flatMap(d=>d.rows.filter(r=>r.subs.some(x=>x.v==='A')).map(r=>[d.c,r.s.roll,r.s.name,r.s.father,r.subs.filter(x=>x.v==='A').map(x=>x.s).join(', ')]))];
   const names=[...new Set(data.map(d=>d.e.name))];
   return[['Class',...names],[...new Set(data.map(d=>d.c))].map(c=>[c,...names.map(x=>{const d=data.find(y=>y.c===c&&y.e.name===x);return d?pct(n(d.rows,'Pass'),n(d.rows,'Pass')+n(d.rows,'Fail')):'-'})])];
  }
  const run=f=>()=>f().catch(fail);
  const draw=async all=>{const parts=[];for(const k of all===true?Object.keys(KINDS):[$('#rk').value]){const [h,rows]=await build(k);parts.push(`<h3 style="text-align:center">${KINDS[k]}</h3><table class="grid-t" style="width:100%;border-collapse:collapse;font-size:12px"><tr>${h.map(x=>`<th style="border:1px solid #555">${esc(x)}</th>`).join('')}</tr>${rows.map(r=>`<tr>${r.map(x=>`<td style="border:1px solid #555;padding:2px 4px">${esc(x)}</td>`).join('')}</tr>`).join('')}</table>`)}
   $('#rp').innerHTML=`<div class="rep" style="background:#fff;color:#000">${head(all===true?'Result reports':KINDS[$('#rk').value],$('#rx').value)}${parts.join('')}${sign('Prepared by','Checked by','Principal')}</div>`;if(all!==true)chart($('#rp table'))};
  const book=async kinds=>{const wb=XLSX.utils.book_new();for(const k of kinds){const[h,rows]=await build(k);XLSX.utils.book_append_sheet(wb,XLSX.utils.aoa_to_sheet([h,...rows]),KINDS[k].replace(/[^\w ]/g,'').slice(0,31))}XLSX.writeFile(wb,'exam-report.xlsx')};
  $('#go').onclick=run(()=>draw());$('#ga').onclick=run(()=>draw(true));$('#pr').onclick=()=>$('.rep')?print():say('Click Show report first');
  $('#x1').onclick=run(()=>book([$('#rk').value]));$('#xa').onclick=run(()=>book(Object.keys(KINDS)));
  $('#sh').onclick=e=>$('.rep')?share(e.target,$('.rep'),'Exam report',null,true):say('Click Show report first');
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
