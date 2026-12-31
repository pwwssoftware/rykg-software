import {doc,getDoc,getDocs,collection,query,where,setDoc,writeBatch} from "./db.js";
const rs=n=>Math.round(n||0).toLocaleString('en-PK');
const due=b=>(b.tuition||0)+(b.transport||0)+(b.other||0)+(b.admission||0)+(b.arrears||0)+(b.fine||0)-(b.discount||0);
const bal=b=>due(b)-(b.paid||0);
const idOf=a=>encodeURIComponent(a).replace(/\./g,'%2E');
const wa=p=>{const n=String(p||'').split(/[\/,;&]/)[0].replace(/\D/g,'');return n.startsWith('92')?n:n.startsWith('0')?'92'+n.slice(1):n.length===10?'92'+n:n};

// adds 1 to the last group of digits, keeping zeros and any text around it
const after=v=>v.replace(/(\d+)(\D*)$/,(m,d,t)=>String(Number(d)+1).padStart(d.length,'0')+t);
export async function fees(m,{db,S,me,esc,say,fail}){
 if(!['admin','office'].some(r=>rolesOf(me).includes(r))){m.innerHTML='<div class="box">Only Admin and Office can open fees.</div>';return}
 m.innerHTML='<div class="box load">Loading…</div>';
 const cfgRef=doc(db,'feeConfig','main');
 const[cfgSnap,stSnap]=await Promise.all([getDoc(cfgRef),getDocs(collection(db,'students'))]);
 const C=cfgSnap.data()||{};C.cls??={};C.routes??={};
 C.bank||='B.O.P. Account # : 6510-0006-0230-0058 (0101)';C.title||='Chairman, Punjab Workers Welfare Board';C.dueDay??=10;
 const nice=v=>new Date(v+'-01').toLocaleDateString('en-GB',{month:'long',year:'numeric'});
 const active=stSnap.docs.map(d=>d.data()).filter(s=>(s.status||'Active')==='Active');
 const priv=active.filter(s=>s.quota==='Private');
 const routes=[...new Set(active.filter(s=>s.transport==='Yes').map(s=>s.route||'No route'))].sort();
 const month=new Date().toLocaleDateString('en-CA').slice(0,7);
 m.innerHTML=`<div class="box noprint"><button id="t1">Bills & payments</button> <button id="t2">Monthly report</button> <button id="t3">Transport lists</button> <button id="t4">Fee setup</button> <button id="t5" class="go">Head office Excel</button>
  <label>Month <input type="month" id="mon" value="${month}"></label></div><div class="box" id="out"></div>`;
 const $=s=>m.querySelector(s),out=$('#out'),mon=()=>$('#mon').value;
 let tab=bills,klass='';
 // vouchers are listed and numbered class by class, in the order the classes have in Settings
 const roll=new Map(stSnap.docs.map(d=>[d.data().adm,d.data().roll]));
 const ci=c=>{const i=S.classes.findIndex(x=>x.name===c);return i<0?999:i};
 const num=(x,y)=>String(x||'').localeCompare(String(y||''),undefined,{numeric:true,sensitivity:'base'});
 const txt=(x,y)=>num(String(x||'').trim(),String(y||'').trim());
 const order=(a,b)=>ci(a.cls)-ci(b.cls)||txt(a.cls,b.cls)||txt(a.sec,b.sec)||(C.order==='adm'?num(a.adm,b.adm):C.order==='roll'?num(roll.get(a.adm)??9e9,roll.get(b.adm)??9e9):0)||txt(a.name,b.name)||txt(a.father,b.father)||num(a.adm,b.adm);
 const run=f=>{tab=f;f().catch(fail)};
 const table=(h,rows)=>`<table class="grid-t" style="width:100%;border-collapse:collapse;font-size:12px"><tr>${h.map(x=>`<th style="border:1px solid #777">${x}</th>`).join('')}</tr>${rows.map(r=>`<tr>${r.map(v=>`<td style="border:1px solid #777;padding:3px 5px">${v}</td>`).join('')}</tr>`).join('')}</table>`;
 const tools='<p class="noprint"><button id="pr">Print / PDF</button> <button id="xl">Export Excel</button></p>';
 const bind=()=>{const p=out.querySelector('#pr'),x=out.querySelector('#xl');if(p)p.onclick=()=>print();if(x)x.onclick=()=>XLSX.writeFile(XLSX.utils.table_to_book(out.querySelector('table.grid-t'),{raw:true}),'fees-'+mon()+'.xlsx')};
 const monthBills=async()=>(await getDocs(query(collection(db,'feeBills'),where('month','==',mon())))).docs.map(d=>d.data()).sort(order);

 async function generate(){
  const all=(await getDocs(collection(db,'feeBills'))).docs.map(d=>d.data()),have=new Set(all.filter(b=>b.month===mon()).map(b=>b.adm));
  if(all.some(b=>b.month>mon()))return say('Bills already exist for a later month');
  if(!C.ch?.next)return say('First enter the starting challan number in Fee setup');
  const used=new Set(all.map(b=>b.challan));let cur=C.ch.next;
  const nextNo=()=>{while(used.has(cur))cur=after(cur);const challan=cur;used.add(challan);cur=after(challan);return{challan}};
  const skipped=new Set(),list=[];
  priv.filter(s=>!have.has(s.adm)).sort(order).forEach(s=>{
   const f=C.cls[s.cls]||{},fare=s.transport==='Yes'?C.routes[s.route||'No route']:0;
   if(!(f.tuition>0)){skipped.add('fee for class '+s.cls);return}
   if(s.transport==='Yes'&&!(fare>0)){skipped.add('fare for '+(s.route||'No route'));return}
   const last=all.filter(b=>b.adm===s.adm&&b.month<mon()).sort((a,b)=>b.month.localeCompare(a.month))[0];
   list.push({month:mon(),adm:s.adm,name:s.name,father:s.father||'',cls:s.cls,sec:s.sec||'',phone:s.phone||'',tuition:f.tuition,transport:fare||0,other:out.querySelector('#exam')?.checked?f.other||0:0,admission:String(s.doa||'').slice(3,10)===mon().slice(5)+'-'+mon().slice(0,4)?f.admission||0:0,arrears:last?bal(last):0,fine:0,discount:0,paid:0,...nextNo()})});
  const note=skipped.size?` Skipped, amount not set: ${[...skipped].join(', ')}.`:'';
  if(!list.length)return say('No new bills.'+note);
  if(!await ask(`Create ${list.length} bills for ${mon()}?${note}`))return;
  for(let i=0;i<list.length;i+=200){const b=writeBatch(db);list.slice(i,i+200).forEach(x=>b.set(doc(db,'feeBills',x.month+'_'+idOf(x.adm)),x));await b.commit()}
  C.ch={next:cur};await setDoc(cfgRef,C);
  say('Bills created');await bills();
 }

 // give this month's unpaid bills fresh numbers in class order; paid bills keep theirs
 async function renumber(){
  const all=(await getDocs(collection(db,'feeBills'))).docs.map(d=>d.data()),list=all.filter(b=>b.month===mon()&&!b.paid).sort(order);
  if(!list.length)return say('No unpaid bills in this month');
  const low=list.map(b=>b.challan).sort(num)[0],start=(await ask(`Start number for ${list.length} unpaid bills of ${mon()}. Do this only if these challans have not been given out yet.`+` Leave as ${low} or type a new number:`,{input:true}));
  if(start===null)return;
  let cur=start.trim()||low;if(!/\d/.test(cur))return say('The challan number must contain digits');
  const ids=new Set(list.map(b=>b.adm)),used=new Set(all.filter(b=>!(b.month===mon()&&ids.has(b.adm))).map(b=>b.challan));
  const out2=list.map(b=>{while(used.has(cur))cur=after(cur);const x={...b,challan:cur};used.add(cur);cur=after(cur);return x});
  if(!await ask(`Numbers will be ${out2[0].challan} to ${out2.at(-1).challan}, class by class. Continue?`))return;
  for(let i=0;i<out2.length;i+=200){const w=writeBatch(db);out2.slice(i,i+200).forEach(x=>w.set(doc(db,'feeBills',x.month+'_'+idOf(x.adm)),x));await w.commit()}
  if(!all.some(b=>b.month>mon())){C.ch={next:cur};await setDoc(cfgRef,C)}
  say('Challan numbers arranged in class order');await bills();
 }

 const challan=list=>{const dd=b=>C.dueDay?String(C.dueDay).padStart(2,'0')+'.'+b.month.slice(5)+'.'+b.month.slice(0,4):'________';
  out.innerHTML=`<p class="noprint"><button id="pr">Print / PDF</button> <button id="bk">Back</button></p><style>@page{size:A4 landscape;margin:7mm}.ch{display:grid;grid-template-columns:repeat(3,1fr);gap:6mm;break-after:page;background:#fff;color:#000;font:11px/1.45 Arial,sans-serif}.ch>div{border:1.5px solid #000;padding:6px}.ch h4{margin:0;text-align:center;font-size:13px;color:#000}.ch table{width:100%;border-collapse:collapse;margin:6px 0}.ch td,.ch th{border:1px solid #000;padding:3px 4px}.ch th{background:#eee;color:#000}</style>`+
  list.map(b=>`<div class="ch">${['Parents Copy','School Copy','Bank Copy'].map(copy=>`<div><h4>PUNJAB WORKERS WELFARE FUND</h4><h4>FEE CHALLAN (${copy})</h4><p style="text-align:center;margin:4px 0"><b>${esc(C.bank)}</b><br>Title of account: ‘ ${esc(C.title)} ’</p>Challan # : <b>${esc(b.challan)}</b> &nbsp; Admission #: <b>${esc(b.adm)}</b><br>Month: <b>${esc(nice(b.month))}</b><br>Student Name: <b>${esc(b.name)}</b><br>Father’s Name: <b>${esc(b.father)}</b><br>Class: <b>${esc(cl(b.cls,b.sec))}</b><br>School Name: ${esc(S.name)}
   <table><tr><th>Sr. No.</th><th>PARTICULARS</th><th>Amount (Rs.)</th></tr>${[['Admission Fee',b.admission],['Tuition Fee',b.tuition],['Transport Fee',b.transport],['Fine',b.fine],['Examination Fee',b.other],['Arrears',b.arrears],[b.discount?'Less: Discount':'',b.discount?-b.discount:'']].map(([k,v],i)=>`<tr><td style="text-align:center">${i+1}</td><td>${k}</td><td style="text-align:right">${k?rs(v):''}</td></tr>`).join('')}<tr><td colspan="2"><b>Total</b></td><td style="text-align:right"><b>${rs(due(b))}</b></td></tr></table>
   Due Date: <b>${dd(b)}</b>${b.paid?`<br>Paid: ${rs(b.paid)} &nbsp; Balance: ${rs(bal(b))}`:''}<p style="margin:30px 0 0">Accountant / Junior Clerk</p><p style="margin:24px 0 0;text-align:right">Bank Stamp</p></div>`).join('')}</div>`).join('');
  out.querySelector('#pr').onclick=()=>print();out.querySelector('#bk').onclick=()=>run(bills)};

 async function bills(){
  const list=await monthBills();
  const sum=f=>rs(list.reduce((a,b)=>a+f(b),0));
  out.innerHTML=`<div class="noprint"><button class="go" id="gen">Create bills for this month</button> <label><input type="checkbox" id="exam"> Include exam fee</label> <select id="cf2"><option value="">All classes</option>${[...new Set(list.map(b=>b.cls))].map(c=>`<option value="${esc(c)}" ${c===klass?'selected':''}>Class ${esc(c)}</option>`).join('')}</select> <button id="all">Print challans shown</button> <button id="ren">Arrange numbers class-wise</button> <button id="del">Delete unpaid bills of this month</button> <select id="fl"><option value="">All</option><option value="due">Defaulters / unpaid</option><option value="ok">Paid</option></select></div><div id="pay"></div>
   ${chips([['Private students',priv.length],['Bills',list.length],['Payable',sum(due)],['Collected',sum(b=>b.paid)],['Balance',sum(bal)]])}<div id="tb"></div>${tools}`;
  if(!list.some(b=>b.cls===klass))klass='';let last=list;
  const draw=()=>{const f=out.querySelector('#fl').value,shown=list.filter(b=>(!klass||b.cls===klass)&&(!f||(f==='due'?bal(b)>0:bal(b)<=0)));
   last=shown;
   out.querySelector('#tb').innerHTML=table(['Challan','Adm No','Student','Class','Payable','Paid','Balance','<span class="noprint">Action</span>'],shown.map(b=>[esc(b.challan),esc(b.adm),esc(b.name),esc(cl(b.cls,b.sec)),rs(due(b)),rs(b.paid),rs(bal(b)),`<span class="noprint"><button data-p="${esc(b.adm)}">Payment</button> <button data-c="${esc(b.adm)}">Challan</button> <button data-n="${esc(b.adm)}">Change no.</button>${bal(b)>0&&b.phone?` <a target="_blank" rel="noopener" href="https://wa.me/${wa(b.phone)}?text=${encodeURIComponent(`${schoolName()}: Fee of Rs ${rs(bal(b))} for ${b.name} (${b.month}) is pending. Challan ${b.challan}. Please pay. Thank you.`)}">Remind</a>`:''}</span>`]));
   // a heading row before each class
   [...out.querySelector('#tb table').rows].slice(1).forEach((tr,i)=>{const c=shown[i].cls;if(i&&shown[i-1].cls===c)return;
    const h=document.createElement('tr');h.innerHTML=`<td colspan="8" style="border:1px solid #777;padding:5px;background:#e8efec;color:#000"><b>Class ${esc(c)} — ${shown.filter(b=>b.cls===c).length} students</b></td>`;tr.before(h)});
   out.querySelectorAll('[data-n]').forEach(x=>x.onclick=async()=>{const b=list.find(y=>y.adm===x.dataset.n),v=(await ask('New challan number for '+b.name+' (now '+b.challan+')',{input:true}))?.trim();if(!v)return;
     try{if((await getDocs(query(collection(db,'feeBills'),where('challan','==',v)))).docs.length)return say('This challan number is already used');
      await setDoc(doc(db,'feeBills',b.month+'_'+idOf(b.adm)),{...b,challan:v});say('Challan number changed');await bills()}catch(e){fail(e)}});
   out.querySelectorAll('[data-c]').forEach(x=>x.onclick=()=>challan([list.find(b=>b.adm===x.dataset.c)]));
   out.querySelectorAll('[data-p]').forEach(x=>x.onclick=()=>payment(list.find(b=>b.adm===x.dataset.p)).catch(fail))};
  out.querySelector('#fl').onchange=draw;out.querySelector('#gen').onclick=()=>generate().catch(fail);
  out.querySelector('#all').onclick=()=>last.length?challan(last):say('No bills');
  out.querySelector('#cf2').onchange=e=>{klass=e.target.value;draw()};out.querySelector('#ren').onclick=()=>renumber().catch(fail);
  out.querySelector('#del').onclick=async()=>{try{const x=list.filter(b=>!b.paid);if(!x.length||!await ask(`Delete ${x.length} unpaid bills of ${mon()}?`,{danger:true}))return;
    for(let i=0;i<x.length;i+=200){const w=writeBatch(db);x.slice(i,i+200).forEach(b=>w.delete(doc(db,'feeBills',b.month+'_'+idOf(b.adm))));await w.commit()}await bills()}catch(e){fail(e)}};
  draw();bind();
 }

 async function payment(b){
  const later=(await getDocs(query(collection(db,'feeBills'),where('adm','==',b.adm)))).docs.some(d=>d.data().month>b.month);
  if(later)return say('A newer bill exists. Record payment on the latest month; it includes these arrears.');
  const p=out.querySelector('#pay'),num=(id,l,v)=>`<label>${l} <input type="number" min="0" id="${id}" value="${v}"></label>`;
  p.innerHTML=`<form class="fgrid box"><h3>Payment – ${esc(b.name)} (balance ${rs(bal(b))})</h3>${num('amt','Amount received now',Math.max(0,bal(b)))}${num('fn','Late fine (total)',b.fine||C.fine&&0||0)}${num('ds','Discount (total)',b.discount)}<label>Date <input type="date" id="dt" value="${new Date().toLocaleDateString('en-CA')}" required></label><div class="bar"><button class="go">Save payment</button> <button type="button" id="x">Cancel</button></div></form>`;
  if(C.fine)p.querySelector('#fn').placeholder=C.fine;
  p.scrollIntoView();p.querySelector('#x').onclick=()=>p.innerHTML='';
  p.querySelector('form').onsubmit=async e=>{e.preventDefault();const v=id=>+p.querySelector(id).value||0,amt=v('#amt');
   const d={...b,fine:v('#fn'),discount:v('#ds'),paid:(b.paid||0)+amt,payments:[...(b.payments||[]),{date:p.querySelector('#dt').value,amount:amt,by:me.name}]};
   if(bal(d)<0)return say('Amount is more than the balance');
   try{await setDoc(doc(db,'feeBills',b.month+'_'+idOf(b.adm)),d);say('Payment saved');challan([d])}catch(x){fail(x)}};
 }

 // collected money is counted against arrears first, then each head
 const split=b=>{let left=b.paid||0;return[b.arrears,b.admission,(b.tuition||0)-(b.discount||0),b.transport,b.other,b.fine].map(v=>{const x=Math.max(0,Math.min(left,v||0));left-=x;return x})};
 const sheet=(title,head,rows,foot,land)=>{out.innerHTML=`<div class="noprint"><button id="r1" class="${land?'go':''}">Summary (class-wise)</button> <button id="r2" class="${land?'':'go'}">Student-wise detail</button></div>${banner(title,'For the month of '+nice(mon()))}${table(head,rows)}${foot}${tools}<style>@page{size:A4 ${land?'landscape':'portrait'};margin:8mm}</style>`;
  out.querySelector('#pr').onclick=()=>print();out.querySelector('#r1').onclick=()=>run(report);out.querySelector('#r2').onclick=()=>run(detail);
  out.querySelector('#xl').onclick=()=>{const body=[...out.querySelector('table.grid-t').rows].map(r=>[...r.cells].map(c=>{const t=c.textContent,n=t.replace(/,/g,'');return /^\d+$/.test(n)&&n.length<9?+n:t}));
   const wb=XLSX.utils.book_new();XLSX.utils.book_append_sheet(wb,XLSX.utils.aoa_to_sheet([[S.name],[title],['For the month of '+nice(mon())],...body]),land?'Summary':'Students wise');XLSX.writeFile(wb,(land?'fee-summary-':'fee-students-')+mon()+'.xlsx')}};
 async function report(){
  const list=await monthBills(),classes=[...new Set(list.map(b=>b.cls))];
  const sums=l=>{const t=[0,0,0,0,0,0];l.forEach(b=>split(b).forEach((v,i)=>t[i]+=v));const[ar,ad,tu,tr,ex,fi]=t;return[l.filter(b=>b.paid>0).length,...[ad,tu,tr,ex,fi,ar,ad+tu+tr+ex+fi+ar].map(rs)]};
  sheet('Detail of Fee Collected from Private Students',['Sr. No.','Class','No. of Students','Admission Fee','Tuition Fee','Transport Fee','Exam Fee','Fine','Arrears','Total'],[...classes.map((c,i)=>[i+1,esc(c),...sums(list.filter(b=>b.cls===c))]),['','<b>TOTAL</b>',...sums(list)]],'<p class="sg"><span>Accountant / Accounts Assistant</span><span>Principal</span></p>',true);
 }
 async function detail(){
  const list=await monthBills(),total=list.reduce((a,b)=>a+due(b),0),got=list.reduce((a,b)=>a+(b.paid||0),0);
  sheet('Detail of Fee Deposit of Private Students',['Sr. No.','Name of Student','Class','Registration/Roll Number','Monthly Fee Details / Due Amount (Rs.)','Date of Deposit'],[...list.map((b,i)=>[i+1,esc(b.name),esc(cl(b.cls,b.sec)),esc(b.adm),rs(due(b)),esc(paidOn(b))]),['','<b>TOTAL</b>','','',rs(total),'']],`<p>Total deposited: Rs. ${rs(got)}</p>`+'<p>Enclose deposited fee vouchers in sequence.</p><p class="sg"><span>Accountant / Accounts Assistant</span><span>Principal</span></p>',false);
 }

 const paidOn=b=>b.payments?.at(-1)?.date.split('-').reverse().join('.')||'';

 // one workbook with the four lists of the head office proforma
 async function proforma(){
  const list=await monthBills();if(!list.length)return say('No bills for this month. Create them first.');
  const dueOn=C.dueDay?String(C.dueDay).padStart(2,'0')+'.'+mon().slice(5)+'.'+mon().slice(0,4):'';
  const who=b=>[cl(b.cls,b.sec),b.name,b.father,b.adm,nice(b.month)],amounts=b=>[b.admission||0,b.tuition||0,b.transport||0,b.fine||0,b.other||0];
  const wb=XLSX.utils.book_new(),add=(name,rows,widths)=>{const ws=XLSX.utils.aoa_to_sheet(rows);ws['!cols']=widths.map(wch=>({wch}));XLSX.utils.book_append_sheet(wb,ws,name)};
  add('PVT STUDENTS',[['Class:','Student Name:','Father’s Name:','Admission #:','Month:','School Name','Admission Fee','Tuition Fee','Transport Fee','Fine','Examination Fee','Arrears','Discount','Due Date:'],...list.map(b=>[...who(b),S.name,...amounts(b),b.arrears||0,b.discount||0,dueOn])],[10,24,24,14,16,44,14,12,13,8,15,10,10,12]);
  add('Voucher',[['Class','Student Name','Father Name','Admission No','Month','Challan No','Admission Fee','Tuition Fee','Transport Fee','Fine','Exam Fee','Arrears','Discount','Total'],...list.map(b=>[...who(b),b.challan,...amounts(b),b.arrears||0,b.discount||0,due(b)])],[10,24,24,14,16,14,14,12,13,8,10,10,10,10]);
  const sums=l=>{const t=[0,0,0,0,0,0];l.forEach(b=>split(b).forEach((v,i)=>t[i]+=v));const[ar,ad,tu,tr,ex,fi]=t;return[l.filter(b=>b.paid>0).length,ad,tu,tr,ex,fi,ar,ad+tu+tr+ex+fi+ar]};
  add('Summary',[[S.name],['Detail of Fee Collected from Private Students'],['For the month of '+nice(mon())],['Sr. No.','Class','No. of Students','Admission Fee','Tuition Fee','Transport Fee','Exam Fee','Fine','Arrears','Total'],...[...new Set(list.map(b=>b.cls))].map((c,i)=>[i+1,c,...sums(list.filter(b=>b.cls===c))]),['','TOTAL',...sums(list)],[],[],['','Accountant / Accounts Assistant','','','','','','','Principal']],[8,12,16,14,12,13,10,8,10,10]);
  add('Students wise',[[S.name],[],['Detail of Fee Deposit of Private Students for the month of '+nice(mon())],[],['Sr. No.','Name of Student','Class','Registration/Roll Number','Monthly fee details/due amount','Date of Deposit'],...list.map((b,i)=>[i+1,b.name,cl(b.cls,b.sec),b.adm,due(b),paidOn(b)]),['TOTAL','','','',list.reduce((a,b)=>a+due(b),0)],[],['Enclose deposited fee vouchers in sequence'],[],['Accountant / Accounts Assistant','','','','','Principal']],[8,26,10,24,30,16]);
  XLSX.writeFile(wb,'private-students-fee-'+mon()+'.xlsx');
 }

 async function transport(){
  const riders=active.filter(s=>s.transport==='Yes'),fare=s=>s.quota==='Private'?C.routes[s.route||'No route']||0:0;
  out.innerHTML=`<div class="noprint"><select id="rt"><option value="">All routes</option>${routes.map(r=>`<option>${esc(r)}</option>`).join('')}</select></div><div id="tl"></div>${tools}<div class="noprint"><h3>Route summary</h3>${table(['Route','Students','Worker','Employee','Private','Private fare per month (Rs.)'],routes.map(r=>{const l=riders.filter(s=>(s.route||'No route')===r),n=q=>l.filter(s=>s.quota===q).length;return[esc(r),l.length,n('Worker'),n('Employee'),n('Private'),rs(l.reduce((a,s)=>a+fare(s),0))]}))}</div>`;
  const draw=()=>{const r=out.querySelector('#rt').value,l=active.filter(s=>s.transport==='Yes'&&(!r||(s.route||'No route')===r)).sort((a,b)=>String(a.route).localeCompare(String(b.route))||String(a.stop).localeCompare(String(b.stop))||a.name.localeCompare(b.name));
   out.querySelector('#tl').innerHTML=banner('Transport List – '+(r||'All routes'),'Students: '+l.length)+table(['Sr.','Route','Stop','Student','Father','Class','Contact','Category','Fare (Rs.)'],l.map((s,i)=>[i+1,esc(s.route||'No route'),esc(s.stop||''),esc(s.name),esc(s.father||''),esc(cl(s.cls,s.sec)),esc(s.phone||''),esc(s.quota||''),s.quota==='Private'?rs(fare(s)):'-']))};
  out.querySelector('#rt').onchange=draw;draw();bind();
 }

 async function setup(){
  const inp=(a,k,v)=>`<input type="number" min="0" ${a}="${esc(k)}" value="${v||''}" style="width:110px">`;
  out.innerHTML=`<form><h3>Monthly fee (Private students)</h3>${table(['Class','Tuition fee (monthly)','Admission fee (new admissions)','Examination fee'],S.classes.map(c=>[esc(c.name),inp('data-t',c.name,C.cls[c.name]?.tuition),inp('data-a',c.name,C.cls[c.name]?.admission),inp('data-o',c.name,C.cls[c.name]?.other)]))}
   <h3>Transport fare per month (Private students only)</h3>${routes.length?table(['Route','Fare'],routes.map(r=>[esc(r),inp('data-r',r,C.routes[r])])):'<p>No routes in student records yet.</p>'}
   <p><label>Due day of month <input type="number" id="dd" min="1" max="28" value="${C.dueDay||''}"></label> <label>Late fine (Rs) <input type="number" id="lf" min="0" value="${C.fine||''}"></label></p>
   <p><label>Bank account line on challan<br><input id="bn" style="width:100%" value="${esc(C.bank)}"></label><br><label>Title of account<br><input id="tt" style="width:100%" value="${esc(C.title)}"></label></p><p><label>Order of students inside each class (list and challan numbers) <select id="od">${[['name','By name (A to Z)'],['adm','By admission number'],['roll','By roll number']].map(([v,l])=>`<option value="${v}" ${(C.order||'name')===v?'selected':''}>${l}</option>`).join('')}</select></label></p><button class="go">Save setup</button></form>`;
  out.insertAdjacentHTML('beforeend',`<form id="cf" class="box"><h3>Challan number</h3><p><label>Next challan number <input id="cfn" value="${esc(C.ch?.next||'')}" placeholder="e.g. 1001 or WWS-0001" required></label></p><p><small>Enter it once. Each new challan continues from it automatically. To reset, type a new value and save.</small></p><button class="go">Save number</button></form>`);
  out.querySelector('#cf').onsubmit=async e=>{e.preventDefault();const v=out.querySelector('#cfn').value.trim();if(!/\d/.test(v))return say('The challan number must contain digits');
   try{if((await getDocs(query(collection(db,'feeBills'),where('challan','==',v)))).docs.length&&!await ask(v+' is already used. Used numbers will be skipped. Continue?'))return;
    C.ch={next:v};await setDoc(cfgRef,C);say('Next challan will start from '+v)}catch(x){fail(x)}};
  out.querySelector('form').onsubmit=async e=>{e.preventDefault();C.cls={};C.routes={};
   out.querySelectorAll('[data-t]').forEach(x=>C.cls[x.dataset.t]={tuition:+x.value||0,admission:+out.querySelector(`[data-a="${CSS.escape(x.dataset.t)}"]`).value||0,other:+out.querySelector(`[data-o="${CSS.escape(x.dataset.t)}"]`).value||0});
   out.querySelectorAll('[data-r]').forEach(x=>C.routes[x.dataset.r]=+x.value||0);
   C.order=out.querySelector('#od').value;C.dueDay=+out.querySelector('#dd').value||0;C.fine=+out.querySelector('#lf').value||0;C.bank=out.querySelector('#bn').value.trim();C.title=out.querySelector('#tt').value.trim();
   try{await setDoc(cfgRef,C);say('Saved')}catch(x){fail(x)}};
 }
 $('#t1').onclick=()=>run(bills);$('#t2').onclick=()=>run(report);$('#t3').onclick=()=>run(transport);$('#t4').onclick=()=>run(setup);$('#t5').onclick=()=>proforma().catch(fail);$('#mon').onchange=()=>run(tab);
 run(Object.keys(C.cls).length?bills:setup);
}
