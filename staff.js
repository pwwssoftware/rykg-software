import {doc,getDoc,getDocs,collection,query,where,writeBatch} from "./db.js";
import {wipe} from "./db.js";

const F=[['emp','Employee Personal ID'],['name','Name of Employee'],['father',"Father's/Husband Name"],['category','Category of Employee'],['desig','Designation'],['bps','Grade (BPS)'],['cnic','CNIC No.'],['dob','Date of Birth'],['doa','Date of Appointment / Initial Contract'],['office','Place of Posting (Office)'],['district','District of Posting'],['phone','Contact No. 1'],['phone2','Contact No. 2'],['blood','Blood Group'],['family','No. of Eligible Family Members'],['address','Postal Address'],['education','Education'],...[1,2,3,4,5,6,7,8,9].map(n=>['post'+n,'Posting '+n]),['type','Staff Type'],['gender','Gender'],['status','Status'],['subjects','Subjects'],['classes','Assigned Classes'],
 // more fields from the HR staff record form
 ["cnicIssue","CNIC Date of Issue"],["cnicExpiry","CNIC Date of Expiry"],["religion","Religion"],["landline","Landline"],["email","Email ID"],["domicile","Domicile"],["birthPlace","Place of Birth"],["ntn","NTN No."],["languages","Languages Spoken"],["marital","Marital Status"],["passport","Passport Number"],["ppIssue","Passport Date of Issue"],["ppExpiry","Passport Date of Expiry"],["ppPlace","Passport Place of Issue"],["bank","Salary Bank Name"],["account","Bank Account Number"],["permAddress","Permanent Address"],["tehsil","Tehsil"],["emName","Emergency Contact Name"],["emPhone","Emergency Contact Number"],["emRel","Emergency Contact Relation"],["lastExam","Last Medical Examination"],["medHistory","Previous Medical History"],["disease","Disease (if any)"],["postPlace","Record Place of Posting"],["directorate","Directorate"],["school","School"],["initDate","Date of Initial Appointment at PWWF"],["initPlace","Place of Initial Appointment"],["initDirectorate","Initial Appointment Directorate"],["initSchool","Initial Appointment School"],["cadre","Cadre"],["initDesig","Designation at Initial Appointment"],["through","Appointment Through"],["orderNo","Appointment Order No."],["teachDesig","Teaching Designation"],["nonTeachDesig","Non-Teaching Designation"],["gpf","GPF A/C Number"],["ddoCode","DDO Code"],["initBps","BPS at Initial Appointment"],["initNature","Nature of Initial Appointment"],["wing","Wing/Section at Initial Appointment"],["offerDate","Job Offer Date"],["probation","Date of End of Probation"],["regular","Date of Regularization"],["retire","Date of Retirement"],["prevDept","Deputation Previous Department"],["depStart","Deputation Start"],["depEnd","Deputation End"],["dutyStatus","Current Status"],["curCadre","Current Cadre"],["curDesig","Current Designation"],["curPostDate","Date of Posting at Current Office"],["ddoInst","DDO/Institution Code"],["tsGrade","Current Timescale Grade"],["tsOrder","Current Timescale Order Number"],["seniority","Seniority Number"],["groupService","Occupational Group Service"],["subGroup","Sub Group Service"],["batch","Batch"],["leaveCount","Leave Count"],["leaveCadre","Leave Approver Cadre"],["leaveDesig","Leave Approver Designation"],["leaveName","Leave Approver Name"],["dependents","Dependents"],["promotions","Promotions"],["transfers","Transfers"],["trainings","Trainings"],["acr","ACRs"],["penalties","Disciplinary"],["inquiries","Inquiries"]];
const CHOICES={category:['Regular','Contract'],type:['Teaching','Non-teaching'],gender:['Female','Male'],status:['Active','Left','Transferred','Retired']};
const REQ=['emp','name','desig'];
const norm=s=>String(s??'').toLowerCase().replace(/[^a-z0-9]/g,'');
const idOf=a=>encodeURIComponent(a).replace(/\./g,'%2E');
const ONES=' One Two Three Four Five Six Seven Eight Nine Ten Eleven Twelve Thirteen Fourteen Fifteen Sixteen Seventeen Eighteen Nineteen'.split(' ');
const num=n=>n<20?ONES[n]:['Twenty','Thirty','Forty','Fifty','Sixty','Seventy','Eighty','Ninety'][Math.floor(n/10)-2]+(n%10?' '+ONES[n%10]:'');
function words(s){
 const m=/^(\d{1,2})[-\/.](\d{1,2})[-\/.](\d{4})$/.exec(s||'');if(!m)return '';
 const[,d,mo,y]=m.map(Number),month='January February March April May June July August September October November December'.split(' ')[mo-1];
 if(!month||!d||d>31)return '';
 const year=(y>=2000?'Two Thousand ':num(Math.floor(y/100))+' Hundred ')+num(y%100);
 return `${num(d)} ${month} ${year.trim()}`;
}

const pics=new Map(); // photo of each staff member, read once
function photo(db,emp){
 if(!pics.has(emp))pics.set(emp,getDoc(doc(db,'staffPhotos',idOf(emp))).then(d=>{const v=d.data()?.data;return v?.startsWith('data:image/')?v:''},()=>{pics.delete(emp);return ''}));
 return pics.get(emp);
}
const thumb=async(db,el)=>{const v=await photo(db,el.dataset.p);if(v&&!el.firstElementChild){const i=new Image();i.src=v;i.alt='';el.textContent='';el.append(i);el.classList.add('has')}};

export async function staff(m,{db,me,esc,say,fail,own}){
 // "My profile" shows only the person's own record, also for office staff
 const boss=!own&&['admin','office'].some(r=>rolesOf(me).includes(r)),ref=collection(db,'staff');
 m.innerHTML='<div class="box load">Loading…</div>';
 let all=[];
 if(boss)all=(await getDocs(ref)).docs.map(d=>d.data());
 else{if(!me.emp){m.innerHTML='<div class="box">Ask the admin to link your employee ID.</div>';return}
  const d=await getDoc(doc(db,'staff',idOf(me.emp)));if(d.exists())all=[d.data()]}
 const opts=(a,v,first)=>`<option value="">${first}</option>`+a.map(x=>`<option ${x===v?'selected':''}>${x}</option>`).join('');
 const save=async rows=>{for(let i=0;i<rows.length;i+=400){const b=writeBatch(db),p=rows.slice(i,i+400);p.forEach(r=>b.set(doc(db,'staff',idOf(r.emp)),r,{merge:true}));await b.commit();p.forEach(r=>{const o=all.find(x=>x.emp===r.emp);o?Object.assign(o,r):all.push({...r})})}};
 const excel=(rows)=>{const ws=XLSX.utils.aoa_to_sheet([['Sr. No.',...F.map(f=>f[1]),'Date of Birth (In Words)','Date of Appointment (In Words)'],...rows.map((r,i)=>[i+1,...F.map(f=>r[f[0]]||''),words(r.dob),words(r.doa)])]),wb=XLSX.utils.book_new();XLSX.utils.book_append_sheet(wb,ws,'Staff');XLSX.writeFile(wb,'staff.xlsx')};

 function list(){
  m.innerHTML=`<div class="box noprint"><input id="q" placeholder="Search name, ID, designation, subject"> <select id="ft">${opts(CHOICES.type,'','All staff')}</select>
  <p><button class="go" id="add">Add staff</button> <label>Import Excel <input type="file" id="im" accept=".xlsx,.xls"></label> <button id="ex">Export Excel</button> <button id="att">Attendance</button> <button id="pr">Print / PDF</button> ${rolesOf(me).includes('admin')?'<button id="rz" class="go danger">Reset ALL staff data</button>':''}</p></div><div class="box" id="res"></div>`;
  const $=s=>m.querySelector(s);let shown=[];
  const draw=()=>{const q=$('#q').value.toLowerCase(),t=$('#ft').value;
   shown=all.filter(r=>[r.name,r.emp,r.desig,r.subjects,r.classes].join(' ').toLowerCase().includes(q)&&(!t||r.type===t)).sort((a,b)=>(+b.bps||0)-(+a.bps||0)||a.name.localeCompare(b.name));
   $('#res').innerHTML=`${chips([['Staff',shown.length],...CHOICES.type.map(x=>[x,shown.filter(r=>r.type===x).length])])}<table><tr><th>ID</th><th>Name</th><th>Designation</th><th>BPS</th></tr>${shown.map(r=>`<tr><td>${esc(r.emp)}</td><td><button class="who" data-v="${esc(r.emp)}"><s data-p="${esc(r.emp)}">${esc((r.name||'?')[0])}</s>${esc(r.name)}</button></td><td>${esc(r.desig)}</td><td>${esc(r.bps)}</td></tr>`).join('')}</table>`;
   cardify($('#res table'));
   const seen=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting){seen.unobserve(e.target);thumb(db,e.target)}}),{rootMargin:'200px'});
   $('#res').querySelectorAll('s[data-p]').forEach(s=>seen.observe(s));$('#res').querySelectorAll('[data-v]').forEach(b=>b.onclick=()=>profile(all.find(x=>x.emp===b.dataset.v)).catch(fail))};
  $('#q').oninput=$('#ft').onchange=draw;$('#add').onclick=()=>form();$('#ex').onclick=()=>excel(shown);$('#pr').onclick=async()=>{say('Loading photos…');await Promise.all([...$('#res').querySelectorAll('s[data-p]')].map(s=>thumb(db,s)));print()};$('#att').onclick=()=>attendance();
  if(rolesOf(me).includes('admin'))$('#rz').onclick=async()=>{if(await ask('This permanently deletes ALL staff records, staff photos and staff attendance. User logins are kept. Download a backup first (Settings > Backup). Type RESET to confirm.',{input:true,danger:true})!=='RESET')return;
   try{await wipe(db,['staffPhotos','staffAttendance','staff'],say);all=[];pics.clear();say('All staff data cleared');list()}catch(x){fail(x)}};
  $('#im').onchange=e=>load(e.target.files[0]).catch(fail);draw();
 }

 async function load(file){
  const wb=XLSX.read(await file.arrayBuffer()),rows=XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]],{header:1,defval:''});
  const h=rows.findIndex(r=>r.some(c=>norm(c)==='nameofemployee'));if(h<0)return say('Heading "Name of Employee" not found');
  const cols={};
  rows[h].forEach((c,i)=>{const t=norm(c);if(!t||t.includes('inwords'))return;
   if(t.includes('postingduringservice')){for(let n=0;n<9;n++)cols['post'+(n+1)]=i+n;return}
   const f=t.includes('personalid')?F[0]:F.find(([k,l])=>t===norm(l))||F.find(([k,l])=>k.startsWith('post')?t===norm(l):t.startsWith(norm(l)));if(f)cols[f[0]]=i});
  const good=[],bad=[],seen=new Set();
  rows.slice(h+1).forEach((row,n)=>{const r={};
   for(const k in cols){let v=row[cols[k]];if(typeof v==='number'&&['dob','doa'].includes(k))v=XLSX.SSF.format('dd-mm-yyyy',v);v=String(v??'').trim();if(k.startsWith('phone')&&/^3\d{9}$/.test(v))v='0'+v;if(v)r[k]=CHOICES[k]?.find(x=>norm(x)===norm(v))||v}
   if(!r.name)return;
   if(REQ.some(k=>!r[k])||seen.has(r.emp))bad.push(h+n+2);else{seen.add(r.emp);if(!all.some(x=>x.emp===r.emp))r.status=r.status||'Active';good.push(r)}});
  if(!await ask(`${good.length} staff ready to save.${bad.length?` Skipped rows (missing ID/designation or repeated ID): ${bad.join(', ')}`:''}`))return list();
  await save(good);say('Import complete');list();
 }

 async function profile(r){
  m.innerHTML=`<div class="box">${cv('STAFF PROFILE – CURRICULUM VITAE',r.name,F.filter(([k])=>k!=='name'&&r[k]).map(([k,l])=>[l,r[k]+((k==='dob'||k==='doa')&&words(r[k])?' ('+words(r[k])+')':'')]))}${boss?'<p class="noprint"><label>Add / change photo <input type="file" id="one" accept="image/*"></label></p>':''}<p class="noprint">${boss?'<button id="bk">Back</button> <button class="go" id="ed">Edit</button> <button id="dl" style="color:#b3261e">Delete employee</button> ':'<button id="att">My attendance</button> '}<button id="pr">Print / PDF</button> <button id="sh">Share on WhatsApp</button></p></div>`;
  m.querySelector('#sh').onclick=e=>share(e.target,m.querySelector('.cv'),r.name,r.phone);
  const dl=m.querySelector('#dl');
  if(dl)dl.onclick=async()=>{if(!await ask(`Delete ${r.name} (ID ${r.emp})? The staff record and photo will be removed. This cannot be undone.`,{danger:true}))return;
   try{const b=writeBatch(db);b.delete(doc(db,'staff',idOf(r.emp)));b.delete(pref);await b.commit();
    all.splice(all.indexOf(r),1);pics.delete(r.emp);say('Employee deleted');list()}catch(x){fail(x)}};
  const $=s=>m.querySelector(s),pref=doc(db,'staffPhotos',idOf(r.emp));
  $('#pr').onclick=()=>print();
  if(boss){$('#bk').onclick=list;$('#ed').onclick=()=>form(r);
   $('#one').onchange=async e=>{try{const img=await createImageBitmap(e.target.files[0]),c=document.createElement('canvas');c.width=240;c.height=300;const k=Math.max(240/img.width,300/img.height),w=img.width*k,ht=img.height*k;c.getContext('2d').drawImage(img,(240-w)/2,(300-ht)/2,w,ht);const b=writeBatch(db);b.set(pref,{data:c.toDataURL('image/jpeg',0.8)});await b.commit();pics.delete(r.emp);say('Photo saved');await profile(r)}catch(x){fail(x)}}}
  else $('#att').onclick=()=>attendance();
  const d=await getDoc(pref);if(d.exists()&&d.data().data.startsWith('data:image/')){$('#pic').src=d.data().data;$('#pic').hidden=false}
 }

 function form(r){
  const v=r||{status:'Active'};
  m.innerHTML=`<form class="box fgrid"><h3>${r?'Edit':'Add'} staff</h3>${F.map(([k,l])=>`${({emp:'Job',cnic:'Personal & appointment',phone:'Contact & education',post1:'Posting during service',type:'Teaching & status',cnicIssue:'Personal, bank & medical details',initDate:'Appointment details',dutyStatus:'Current service & leave',dependents:'Family, history & training'})[k]?`<h4>${({emp:'Job',cnic:'Personal & appointment',phone:'Contact & education',post1:'Posting during service',type:'Teaching & status',cnicIssue:'Personal, bank & medical details',initDate:'Appointment details',dutyStatus:'Current service & leave',dependents:'Family, history & training'})[k]}</h4>`:''}<label>${l}${REQ.includes(k)?' *':''}${CHOICES[k]?`<select name="${k}">${opts(CHOICES[k],v[k],'Select')}</select>`:`<input name="${k}" value="${esc(v[k]||'')}" ${REQ.includes(k)?'required':''} ${k==='emp'&&r?'readonly':''} ${k==='dob'||k==='doa'?'placeholder="dd-mm-yyyy"':''}>`}</label>`).join('')}<div class="bar"><button class="go">Save</button> <button type="button" id="no">Cancel</button></div></form>`;
  m.querySelector('#no').onclick=list;
  m.querySelector('form').onsubmit=async e=>{e.preventDefault();const c=Object.fromEntries(new FormData(e.target));for(const k in c)c[k]=c[k].trim();
   if(!r&&all.some(x=>x.emp===c.emp))return say('This ID already exists');
   try{await save([c]);say('Saved');list()}catch(x){fail(x)}};
 }

 function attendance(){
  const today=new Date().toLocaleDateString('en-CA'),people=all.filter(r=>(r.status||'Active')==='Active');
  m.innerHTML=`<div class="box noprint">${boss?`<label>Daily date <input type="date" id="day" value="${today}"></label> `:''}<label>Monthly report <input type="month" id="mon" value="${today.slice(0,7)}"></label> <button id="rep">Show report</button> <button id="pr">Print / PDF</button> <button id="bk">Back</button></div><div class="box" id="res"></div>`;
  const $=s=>m.querySelector(s);
  const month=async mo=>{const c=collection(db,'staffAttendance'),q=boss?query(c,where('month','==',mo)):query(c,where('emp','==',me.emp),where('month','==',mo));const o={};(await getDocs(q)).forEach(d=>o[d.data().emp]=d.data().d||{});return o};
  const report=async()=>{const mo=$('#mon').value,o=await month(mo);
   $('#res').innerHTML=`<h3>Attendance ${esc(mo)}</h3><table><tr><th>Name</th><th>Present</th><th>Absent</th><th>Leave</th></tr>${people.map(r=>`<tr><td>${esc(r.name)}</td>${['P','A','L'].map(s=>`<td>${Object.values(o[r.emp]||{}).filter(x=>x===s).length}</td>`).join('')}</tr>`).join('')}</table>`};
  const daily=async()=>{const date=$('#day').value;if(!date)return;const mo=date.slice(0,7),dd=date.slice(8),o=await month(mo);
   $('#res').innerHTML=`<table>${people.map((r,i)=>`<tr><td>${esc(r.name)}</td><td><select data-i="${i}">${[['','Not marked'],['P','Present'],['A','Absent'],['L','Leave']].map(([a,b])=>`<option value="${a}" ${(o[r.emp]?.[dd]||'')===a?'selected':''}>${b}</option>`).join('')}</select></td></tr>`).join('')}</table><p><button id="allp">Mark unmarked as Present</button> <button class="go" id="sv">Save attendance</button></p>`;
   const sel=[...m.querySelectorAll('[data-i]')];
   $('#allp').onclick=()=>sel.forEach(s=>s.value=s.value||'P');
   $('#sv').onclick=async()=>{try{const b=writeBatch(db);sel.forEach(s=>{const e=people[s.dataset.i].emp;b.set(doc(db,'staffAttendance',idOf(e)+'_'+mo),{emp:e,month:mo,d:{[dd]:s.value}},{merge:true})});await b.commit();say('Attendance saved')}catch(x){fail(x)}}};
  $('#rep').onclick=()=>report().catch(fail);$('#pr').onclick=()=>print();$('#bk').onclick=()=>boss?list():profile(all[0]).catch(fail);
  if(boss){$('#day').onchange=()=>daily().catch(fail);daily().catch(fail)}else report().catch(fail);
 }
 if(boss)list();else if(all[0])await profile(all[0]);else m.innerHTML='<div class="box">Your staff record has not been added yet.</div>';
}
