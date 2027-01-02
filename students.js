import {doc,getDoc,getDocs,collection,query,where,writeBatch} from "./db.js";
import {wipe} from "./db.js";

// key, column heading, required(1), private(1 = admin/office only)
const F=[['cls','Class',1],['sec','Section'],['adm','Admission / Enrollment No',1],['roll','Roll No'],['doa','Date of Admission'],['status','Student Status'],['name','Student Name',1],['father','Father Name',1],['bform','Student B-Form No.'],['dob','Date of Birth'],['gender','Gender'],['quota','Admission Quota',1],['worker','Worker Name'],['cnic','Worker CNIC',0,1],['relation','Relationship to Student (Father / Mother)'],['factory','Factory Name'],['phone','Father Contact No (WhatsApp)'],['address','Student Address'],['transport','Availing PWWF Transport (Yes/No)'],['route','Bus Route'],['stop','Bus Stop'],['medical','Medical Issue (Yes/No)'],['details','Medical Details',0,1]];
const CHOICES={status:['Active','Left'],gender:['Female','Male'],quota:['Worker','Employee','Private'],relation:['Father','Mother'],transport:['No','Yes'],medical:['No','Yes']};
const norm=s=>String(s).toLowerCase().replace(/[^a-z0-9]/g,'');
const idOf=a=>encodeURIComponent(a).replace(/\./g,'%2E');
import {clearCache} from "./db.js";
let cache=null, owner='';
const pics=new Map(); // photo of each student, read once
function photo(db,adm){
 if(!pics.has(adm))pics.set(adm,getDoc(doc(db,'studentPhotos',idOf(adm))).then(d=>{const v=d.data()?.data;return v?.startsWith('data:image/')?v:''},()=>{pics.delete(adm);return ''}));
 return pics.get(adm);
}
const thumb=async(db,el)=>{const v=await photo(db,el.dataset.p);if(v&&!el.firstElementChild){const i=new Image();i.src=v;i.alt='';el.textContent='';el.append(i);el.classList.add('has')}};

export async function students(m,{db,S,me,esc,say,fail}){
 const staff=['admin','office'].some(r=>rolesOf(me).includes(r));
 if(!staff&&!(rolesOf(me).includes('classteacher')&&me.cls)){m.innerHTML='<div class="box">No class has been assigned to you. Ask the admin.</div>';return}
 if(!cache||owner!==me.id){
  m.innerHTML='<div class="box load">Loading students…</div>';
  const ref=collection(db,'students');
  const snap=await getDocs(staff?ref:query(ref,where('cls','==',me.cls),where('sec','==',me.sec)));
  const priv={};
  if(staff)(await getDocs(collection(db,'studentPrivate'))).forEach(d=>priv[d.id]=d.data());
  cache=snap.docs.map(d=>({...d.data(),...priv[d.id]}));owner=me.id;
 }
 const hide=rolesOf(me).includes('admin')?[]:me.hide||[];
 const fields=F.filter(f=>(staff||!f[3])&&!hide.includes(f[0]));
 const secs=c=>(S.classes.find(x=>x.name===c)?.sections||'').split(',').map(s=>s.trim()).filter(Boolean);
 const opts=(a,v,first)=>(first?`<option value="">${first}</option>`:'')+a.map(x=>`<option ${x===v?'selected':''}>${esc(x)}</option>`).join('');

 // returns a clean record, or an error message
 function check(r){
  if(!String(r.sec??'').trim()){const only=secs(S.classes.find(x=>norm(x.name)===norm(r.cls))?.name);if(only.length===1)r.sec=only[0]}
  for(const[k,label,req]of F){r[k]=String(r[k]??'').trim();if(req&&!r[k])return label+' is missing'}
  const c=S.classes.find(x=>norm(x.name)===norm(r.cls));if(!c)return 'Unknown class: '+r.cls;r.cls=c.name;
  const s=secs(c.name).find(x=>norm(x)===norm(r.sec));if(!s)return 'Unknown section: '+r.sec;r.sec=s;
  for(const k in CHOICES){if(!r[k])continue;const v=CHOICES[k].find(x=>norm(x)===norm(r[k]));if(!v)return `${F.find(f=>f[0]===k)[1]}: "${r[k]}" is not allowed`;r[k]=v}
  return r;
 }
 async function save(rows){
  const known=new Set(cache.map(x=>x.adm));
  for(let i=0;i<rows.length;i+=200){
   const b=writeBatch(db),part=rows.slice(i,i+200);
   for(const r of part){
    const pub={},pri={};F.forEach(([k,,,p])=>{if(k in r)(p?pri:pub)[k]=r[k]});
    b.set(doc(db,'students',idOf(r.adm)),pub,{merge:true});
    if(Object.keys(pri).length)b.set(doc(db,'studentPrivate',idOf(r.adm)),pri,{merge:true});
   }
   await b.commit();
   part.forEach(r=>known.has(r.adm)?Object.assign(cache.find(x=>x.adm===r.adm),r):cache.push({...r}));
  }
 }
 const excel=(rows,name)=>{const ws=XLSX.utils.aoa_to_sheet([['Sr.',...fields.map(f=>f[1])],...rows.map((r,i)=>[i+1,...fields.map(f=>r[f[0]]||'')])]),wb=XLSX.utils.book_new();XLSX.utils.book_append_sheet(wb,ws,'Students');XLSX.writeFile(wb,name)};

 // small passport-size JPEG, stored in Firestore (free plan)
 async function putPhoto(adm,file){
  const img=await createImageBitmap(file),c=document.createElement('canvas');c.width=240;c.height=300;
  const k=Math.max(240/img.width,300/img.height),w=img.width*k,h=img.height*k;
  c.getContext('2d').drawImage(img,(240-w)/2,(300-h)/2,w,h);
  const b=writeBatch(db);b.set(doc(db,'studentPhotos',idOf(adm)),{data:c.toDataURL('image/jpeg',0.8)});await b.commit();pics.delete(adm);
 }

 async function classProfile(){
  const slots=[...new Set(cache.map(r=>r.cls+'|'+r.sec))].sort((a,b)=>a.localeCompare(b,undefined,{numeric:true}));
  const info={};(await getDocs(collection(db,'classInfo'))).forEach(d=>info[d.id]=d.data().incharge);
  m.innerHTML=`<div class="box noprint"><label>Class <select id="cs">${slots.map(k=>`<option value="${esc(k)}">${esc(cl(...k.split('|')))}</option>`).join('')}</select></label> <label>Class Incharge <input id="ci"></label> ${staff?'<button id="sv">Save incharge</button> ':''}${staff?'<label><input type="checkbox" id="cn" checked> Include parent CNIC</label> ':''}<label>Style <select id="st"><option value="both">List + photo profile</option><option value="list">List only</option><option value="card">Photo profile only</option></select></label> <p><button class="go" id="mk">Make profile</button> <button id="pp">Print / PDF</button> <button id="bk">Back</button></p></div><div id="out" class="box"></div>`;
  const $=x=>m.querySelector(x),key=()=>idOf($('#cs').value),fill=()=>{$('#ci').value=info[key()]||'';$('#out').innerHTML=''};
  $('#cs').onchange=fill;fill();$('#bk').onclick=list;$('#pp').onclick=()=>$('#out').innerHTML?print():say('Click Make profile first');
  if(staff)$('#sv').onclick=async()=>{try{const b=writeBatch(db);b.set(doc(db,'classInfo',key()),{incharge:$('#ci').value.trim()});await b.commit();info[key()]=$('#ci').value.trim();say('Saved')}catch(x){fail(x)}};
  $('#mk').onclick=async()=>{try{
   const[cls,sec]=$('#cs').value.split('|'),style=$('#st').value;
   const rows=cache.filter(r=>r.cls===cls&&r.sec===sec&&(r.status||'Active')==='Active').sort(byStudent);
   const n=q=>rows.filter(r=>r.quota===q).length,img=v=>v?.startsWith('data:image/')?`<img src="${esc(v)}" alt="">`:'';
   const head=banner(`Class Profile – Session ${S.year}`,`Class: ${cl(cls,sec)} | Class Incharge: ${$('#ci').value.trim()||'________'} | Total: ${rows.length} | Worker: ${n('Worker')} | Employee: ${n('Employee')} | Private: ${n('Private')} | Transport: ${rows.filter(r=>r.transport==='Yes').length}`);
   const cols=[['roll','Roll'],['adm','Adm No'],['name','Student Name'],['father','Father Name'],['dob','Date of Birth'],['doa','Admission Date'],['bform','B-Form No'],['phone','Contact'],['address','Address'],['transport','Transport'],['route','Route']];
   if($('#cn')?.checked)cols.splice(4,0,['cnic','Parent CNIC']);
   $('#out').textContent='Loading photos…';const faces=await Promise.all(rows.map(r=>photo(db,r.adm)));
   let html=style==='card'?'':`<table class="pl"><thead><tr><th colspan="${cols.length+1}" class="t">${head}</th></tr><tr><th>Photo</th>${cols.map(c=>`<th>${c[1]}</th>`).join('')}</tr></thead><tbody>${rows.map((r,i)=>`<tr><td>${faces[i]?`<img class="th" src="${esc(faces[i])}" alt="">`:''}</td>${cols.map(c=>`<td>${esc(r[c[0]]||'')}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
   if(style!=='list'){$('#out').textContent='Loading photos…';
    const pics=await Promise.all(rows.map(r=>getDoc(doc(db,'studentPhotos',idOf(r.adm))).then(d=>d.data()?.data,()=>'')));
    for(let i=0;i<rows.length;i+=4)html+=`<div class="pg${i||style==='both'?' nx':''}">${head}<div class="cards">${rows.slice(i,i+4).map((r,j)=>`<div class="cd"><div class="pic">${img(pics[i+j])}</div><div>${cols.map(c=>`${c[1]}: <b>${esc(r[c[0]]||'-')}</b>`).join('<br>')}</div></div>`).join('')}</div></div>`}
   $('#out').innerHTML=`<style>@page{size:A4 landscape;margin:8mm}.ph{display:flex;align-items:center;text-align:center;gap:8px;margin-bottom:6px;font-weight:normal}.ph div{flex:1}.ph span{width:70px}.ph img{width:70px;height:70px;object-fit:contain}
    .pl th,.pl td{border:1px solid #555;padding:2px 4px;font-size:11px;text-align:left}.pl .th{width:34px;height:42px;object-fit:cover;display:block}.pl .t{border:0}.pl tr{break-inside:avoid}
    .nx{break-before:page}.cards{display:grid;grid-template-columns:1fr 1fr;gap:6px}.cd{display:flex;gap:8px;border:1px solid #333;padding:6px;font-size:11px;line-height:1.45;break-inside:avoid}.pic{width:80px;height:100px;border:1px solid #999;flex:none}.pic img{width:100%;height:100%;object-fit:cover}</style>${html}`;
  }catch(x){fail(x)}};
 }

 function list(){
  m.innerHTML=`<div class="box noprint"><input id="q" placeholder="Search name, father, admission or roll no">
  <select id="so" title="Sort order"><option value="name">Sort: Name A–Z</option><option value="roll">Sort: Roll number</option><option value="adm">Sort: Admission number</option></select> <select id="fc">${opts(S.classes.map(c=>c.name),'','All classes')}</select> <input id="fs" placeholder="Section" size="6">
  <select id="fq">${opts(CHOICES.quota,'','All quotas')}</select> <select id="ft">${opts(CHOICES.transport,'','Transport: all')}</select> <select id="fx">${opts(CHOICES.status,'Active','All statuses')}</select>
  <details class="opts"><summary>More options</summary><p>${staff?'<button class="go" id="add">Add student</button> <label>Import Excel <input type="file" id="im" accept=".xlsx,.xls,.csv"></label> <button id="tp">Blank template</button> <button id="rn">Arrange roll numbers</button> <label>Upload photos <input type="file" id="ph" accept="image/*" multiple></label> ':''}<button id="cp">Class profile</button> <button id="ex">Export Excel</button> <button id="pr">Print / PDF</button> <button id="re">Refresh</button></p>${rolesOf(me).includes('admin')?'<p><button id="sa">Select all</button> <button id="sn">Clear selection</button> <button id="ds" class="go danger" disabled>Delete selected</button> <button id="rz" class="go danger">Reset ALL student data</button></p>':''}</details></div><div class="box" id="res"></div>`;
  const $=s=>m.querySelector(s);let shown=[],limit=50;const admin=rolesOf(me).includes('admin'),sel=new Set();
  $('#so').value=stuOrder();
  const count=()=>{if(admin){$('#ds').textContent=`Delete selected (${sel.size})`;$('#ds').disabled=!sel.size}};
  const draw=()=>{
   const q=$('#q').value.toLowerCase(),eq=(v,id)=>!$(id).value||norm(v)===norm($(id).value);
   shown=cache.filter(r=>[r.name,r.father,r.adm,r.roll].join(' ').toLowerCase().includes(q)&&eq(r.cls,'#fc')&&eq(r.sec,'#fs')&&eq(r.quota,'#fq')&&eq(r.transport||'No','#ft')&&eq(r.status||'Active','#fx'))
    .sort((a,b)=>a.cls.localeCompare(b.cls,undefined,{numeric:true})||byStudent(a,b));
   $('#res').innerHTML=`${chips([['Students',shown.length],...CHOICES.quota.map(q=>[q,shown.filter(r=>r.quota===q).length]),['Transport',shown.filter(r=>r.transport==='Yes').length]])}<style>.stu .fa{display:none}
@media screen{
 table.stu,table.stu tbody{display:block!important}table.stu tr:first-child{display:none!important}
 table.stu tr{display:flex!important;align-items:center;gap:10px;border:1px solid var(--line);border-radius:14px;padding:8px 10px;margin:0 0 8px;cursor:pointer}
 table.stu tr:hover{border-color:var(--ink)}
 table.stu td{display:none!important}
 table.stu td.nm{display:block!important;flex:1;border:0;padding:0;text-align:start;background:none!important}table.stu td.nm::before{content:none}
 table.stu .who{display:grid;grid-template-columns:auto 1fr;column-gap:12px;align-items:center;width:100%;border:0;background:none;box-shadow:none;transform:none;text-align:start}
 table.stu .who s{grid-row:span 2;width:48px;height:60px;border-radius:10px;margin:0;font-size:20px}
 table.stu .nn{align-self:end;font-size:16px;font-weight:700}table.stu .fa{display:block;align-self:start;font-size:13px;font-weight:400;opacity:.7}
 #app:has(details.opts[open]) table.stu td.ck{display:block!important;border:0;padding:0;background:none!important}#app:has(details.opts[open]) table.stu td.ck::before{content:none}
}</style><table class="stu"><tr>${admin?'<th>Select</th>':''}<th>Sr.</th><th>Roll</th><th>Adm No</th><th>Name</th><th>Father</th>${staff&&!hide.includes('cnic')?'<th>Parent CNIC</th>':''}<th>Class</th><th>Quota</th></tr>${shown.slice(0,limit).map((r,i)=>`<tr>${admin?`<td class="ck"><input type="checkbox" data-s="${esc(r.adm)}" ${sel.has(r.adm)?'checked':''}></td>`:''}<td>${i+1}</td><td>${esc(r.roll||'')}</td><td>${esc(r.adm)}</td><td class="nm"><button class="who" data-v="${esc(r.adm)}"><s data-p="${esc(r.adm)}">${esc((r.name||'?')[0])}</s><span class="nn">${esc(r.name)}</span><small class="fa">${esc(r.father)}</small></button></td><td>${esc(r.father)}</td>${staff&&!hide.includes('cnic')?`<td>${esc(r.cnic||'-')}</td>`:''}<td>${esc(cl(r.cls,r.sec))}</td><td><em class="tag ${esc(r.quota)}">${esc(r.quota)}</em></td></tr>`).join('')}</table>${shown.length>limit?'<p class="noprint"><button id="more">Show more</button></p>':''}`;
   $('#res').querySelectorAll('[data-s]').forEach(c=>c.onchange=()=>{c.checked?sel.add(c.dataset.s):sel.delete(c.dataset.s);count()});count();
   cardify($('#res table'));
   // load a photo only when its row comes on screen
   const seen=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting){seen.unobserve(e.target);thumb(db,e.target)}}),{rootMargin:'200px'});
   $('#res').querySelectorAll('s[data-p]').forEach(s=>seen.observe(s));const mb=$('#more');if(mb)mb.onclick=()=>{limit+=100;draw()};
   $('#res').querySelectorAll('[data-v]').forEach(b=>b.onclick=()=>profile(cache.find(x=>x.adm===b.dataset.v)));
   // the whole row opens the student, not only the name
   $('#res').querySelectorAll('table.stu tr').forEach(tr=>tr.onclick=e=>{if(!e.target.closest('button,input,td.ck'))tr.querySelector('[data-v]')?.click()});
  };
  m.querySelectorAll('#q,#fs').forEach(e=>e.oninput=()=>{sel.clear();draw()});m.querySelectorAll('select').forEach(e=>e.onchange=()=>{if(e.id==='so')try{localStorage.setItem('rollOrder',e.value)}catch{}sel.clear();draw()});
  if(admin){
   $('#sa').onclick=()=>{shown.forEach(r=>sel.add(r.adm));draw()};$('#sn').onclick=()=>{sel.clear();draw()};
   $('#ds').onclick=async()=>{const adms=[...sel];if(await ask(`Permanently delete ${adms.length} selected student(s) with their photos? Type DELETE to confirm.`,{input:true,danger:true})!=='DELETE')return;
    try{$('#ds').disabled=true;for(let i=0;i<adms.length;i+=100){const part=adms.slice(i,i+100),b=writeBatch(db);part.forEach(a=>['students','studentPrivate','studentPhotos'].forEach(c=>b.delete(doc(db,c,idOf(a)))));await b.commit();cache=cache.filter(r=>!part.includes(r.adm));say(`Deleted ${Math.min(i+100,adms.length)} of ${adms.length}`)}}catch(x){cache=null;return fail(x)}
    sel.clear();list()};
   $('#rz').onclick=async()=>{if(await ask('This permanently deletes ALL students (every class and status), their private details, history and photos. Download a backup first (Settings > Backup). Type RESET to confirm.',{input:true,danger:true})!=='RESET')return;
    try{await wipe(db,['studentPhotos','studentHistory','studentPrivate','students'],say);cache=[];say('All student data cleared');list()}catch(x){cache=null;fail(x)}};
  }
  $('#cp').onclick=()=>classProfile().catch(fail);
  $('#ex').onclick=()=>excel(shown,'students.xlsx');$('#pr').onclick=async()=>{limit=Infinity;draw();say('Loading photos…');await Promise.all([...$('#res').querySelectorAll('s[data-p]')].map(s=>thumb(db,s)));print()};
  $('#re').onclick=()=>{clearCache();pics.clear();cache=null;students(m,{db,S,me,esc,say,fail}).catch(fail)};
  if(staff){$('#rn').onclick=()=>arrange($('#fc').value,$('#fs').value).catch(fail);$('#add').onclick=()=>form();$('#tp').onclick=()=>excel([],'student-template.xlsx');$('#im').onchange=e=>preview(e.target.files[0]).catch(fail);
   $('#ph').onchange=async e=>{const files=[...e.target.files],missed=[];let n=0;
    const pool=cache.filter(x=>(!$('#fc').value||norm(x.cls)===norm($('#fc').value))&&(!$('#fs').value||norm(x.sec)===norm($('#fs').value)));
    const found=[],taken=new Set();
    for(const f of files){const hit=match(f.name,pool);
     if(typeof hit==='string')missed.push(`${f.name} (${hit})`);else if(taken.has(hit.adm))missed.push(`${f.name} (second photo for ${hit.name})`);else{taken.add(hit.adm);found.push([f,hit])}}
    e.target.value='';
    if(found.length&&!await ask(`${found.length} of ${files.length} files matched to students${$('#fc').value?' of class '+$('#fc').value:''}. ${found.slice(0,8).map(([f,r])=>`${f.name} → ${r.name} (${cl(r.cls,r.sec)}, ${r.adm})`).join('; ')}${found.length>8?'; …':''}. ${missed.length?missed.length+' will not be saved. ':''}Save these photos?`))return;
    for(const[f,r]of found){try{await putPhoto(r.adm,f);say(`Uploaded ${++n} of ${found.length}`)}catch(x){missed.push(f.name+' (upload failed)');console.error(x)}}
    await ask(`${n} photos saved.`+(missed.length?` Not saved: ${missed.slice(0,30).join(', ')}`:''))}}
  draw();
 }

 // file name = admission number, student name, "Name - Father" or "Name (roll 5)"
 function match(file,pool){
  let base=file.replace(/\.[^.]+$/,'').trim();const key=norm(base);
  const byAdm=cache.find(x=>norm(x.adm)===key&&key);if(byAdm)return byAdm;
  const roll=/\(\s*roll\s*(\d+)[^)]*\)/i.exec(base)?.[1];base=base.replace(/\([^)]*\)| copy\b/gi,'');
  const k=norm(base);if(!k)return 'file name not recognised';
  let hits=pool.filter(x=>norm(x.name)===k);
  if(!hits.length)hits=pool.filter(x=>norm(x.name+x.father)===k);
  if(roll&&hits.length>1)hits=hits.filter(x=>+x.roll===+roll);
  if(hits.length>1){const active=hits.filter(x=>(x.status||'Active')==='Active');if(active.length===1)hits=active}
  return hits.length===1?hits[0]:hits.length?'same name more than once: select the class first':'no student with this name';
 }

 async function preview(file){
  const wb=XLSX.read(await file.arrayBuffer()),data=XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]],{defval:''});
  const good=[],bad=[],seen=new Set();
  data.forEach((row,i)=>{
   const r={};
   for(const[h,v]of Object.entries(row)){const f=F.find(f=>norm(f[1])===norm(h));if(!f)continue;
    let x=v;if(typeof v==='number'&&['doa','dob'].includes(f[0]))x=XLSX.SSF.format('dd-mm-yyyy',v);
    if(f[0]==='phone'&&/^3\d{9}$/.test(String(v)))x='0'+v;r[f[0]]=x}
   const c=check(r);
   if(typeof c==='string')bad.push(`Row ${i+2}: ${c}`);
   else if(seen.has(c.adm))bad.push(`Row ${i+2}: admission no ${c.adm} is repeated`);
   else{seen.add(c.adm);for(const k in c)if(c[k]==='')delete c[k];
    if(!cache.some(x=>x.adm===c.adm))c.status=c.status||'Active';good.push(c)}
  });
  const old=good.filter(r=>cache.some(x=>x.adm===r.adm)).length;
  m.innerHTML=`<div class="box"><h3>Import preview</h3><p>${good.length-old} new, ${old} to update, ${bad.length} with errors (these will be skipped).</p><p>${bad.slice(0,50).map(esc).join('<br>')}</p><button class="go" id="ok" ${good.length?'':'disabled'}>Save ${good.length} students</button> <button id="no">Cancel</button></div>`;
  m.querySelector('#no').onclick=list;
  m.querySelector('#ok').onclick=async e=>{e.target.disabled=true;try{giveRolls(good);await save(good);say('Import complete');list()}catch(x){cache=null;fail(x)}};
 }

 const sameClass=(a,b)=>a.cls===b.cls&&norm(a.sec)===norm(b.sec)&&(a.status||'Active')==='Active';
 // a new student without a roll number gets the next free one in the class
 function giveRolls(list){const used=[...cache];
  for(const c of list){const old=cache.find(x=>x.adm===c.adm);
   if(!c.roll&&!old?.roll&&(c.status||old?.status||'Active')==='Active'){const d={...old,...c};c.roll=String(Math.max(0,...used.filter(x=>sameClass(x,d)).map(x=>+x.roll||0))+1)}
   used.push({...old,...c})}}
 async function arrange(cls,sec){
  if(!cls)return say('First choose a class (and section) from the list above');
  const rows=cache.filter(r=>r.cls===cls&&(!sec||norm(r.sec)===norm(sec))&&(r.status||'Active')==='Active');
  if(!rows.length)return say('No students in this class');
  if(new Set(rows.map(r=>norm(r.sec))).size>1)return say('Type the section too');
  const how=await ask(`Give roll numbers 1 to ${rows.length} to class ${cls} ${sec}. Type NAME to arrange A–Z, or ROLL to keep the present order and only close gaps and repeats.`,{input:true});
  const w=String(how||'').trim().toUpperCase();if(w!=='NAME'&&w!=='ROLL')return;
  const txt=(a,b)=>String(a||'').trim().localeCompare(String(b||'').trim(),undefined,{sensitivity:'base'});
  rows.sort((a,b)=>(w==='ROLL'?(+a.roll||1e9)-(+b.roll||1e9):0)||txt(a.name,b.name)||txt(a.father,b.father));
  for(let i=0;i<rows.length;i+=100){const b=writeBatch(db),part=rows.slice(i,i+100);part.forEach((r,j)=>b.set(doc(db,'students',idOf(r.adm)),{roll:String(i+j+1)},{merge:true}));await b.commit();part.forEach((r,j)=>r.roll=String(i+j+1))}
  clearCache();say('Roll numbers arranged');list();
 }

 function profile(r){
  m.innerHTML=`<div class="box">${cv('STUDENT PROFILE',r.name,fields.filter(f=>f[0]!=='name'&&!(f[0]==='sec'&&cl(r.cls,r.sec)===r.cls)).map(([k,l])=>[k==='cnic'?'Parent CNIC No':l,r[k]]))}${staff?'<p class="noprint"><label>Add / change photo <input type="file" id="one" accept="image/*"></label></p>':''}<p class="noprint"><button id="bk">Back</button> ${staff?'<button class="go" id="ed">Edit</button> ':''}<button id="pr">Print / PDF</button> <button id="sh">Share on WhatsApp</button></p></div>`;
  m.querySelector('#sh').onclick=e=>share(e.target,m.querySelector('.cv'),r.name,r.phone);
  m.querySelector('#bk').onclick=list;m.querySelector('#pr').onclick=()=>print();
  const pic=m.querySelector('#pic');
  getDoc(doc(db,'studentPhotos',idOf(r.adm))).then(d=>{if(d.exists()&&d.data().data.startsWith('data:image/')){pic.src=d.data().data;pic.hidden=false}}).catch(()=>{});
  if(staff){m.querySelector('#ed').onclick=()=>form(r);
   m.querySelector('#one').onchange=e=>putPhoto(r.adm,e.target.files[0]).then(()=>{say('Photo saved');profile(r)}).catch(fail)}
 }

 function form(r){
  const v=r||{status:'Active',gender:'Female'};
  m.innerHTML=`<form class="box fgrid"><h3>${r?'Edit':'Add'} student</h3>${F.map(([k,l,req])=>{const sec={cls:'Enrollment',name:'Student',worker:'Parent / worker',transport:'Transport & health'}[k];const c=k==='cls'?S.classes.map(x=>x.name):CHOICES[k];
   return `${sec?`<h4>${sec}</h4>`:''}<label ${hide.includes(k)?'hidden':''}>${l}${req?' *':''}${c?`<select name="${k}" ${req?'required':''}>${opts(c,v[k],'Select')}</select>`:`<input name="${k}" value="${esc(v[k]||'')}" ${req?'required':''} ${k==='adm'&&r?'readonly':''} ${k==='doa'||k==='dob'?'placeholder="dd-mm-yyyy"':''}>`}</label>`}).join('')}
  <div class="bar"><button class="go">Save</button> <button type="button" id="no">Cancel</button></div></form>`;
  m.querySelector('#no').onclick=list;
  m.querySelector('form').onsubmit=async e=>{e.preventDefault();
   const c=check(Object.fromEntries(new FormData(e.target)));
   if(typeof c==='string')return say(c);
   if(!r){try{if((await getDoc(doc(db,'students',idOf(c.adm)))).exists())return say('This admission number already exists')}catch(x){return fail(x)}}
   if(c.roll&&cache.some(x=>x.adm!==c.adm&&sameClass(x,c)&&+x.roll===+c.roll))return say('Roll number '+c.roll+' is already used in this class');
   try{giveRolls([c]);await save([c]);say('Saved');list()}catch(x){fail(x)}};
 }
 list();
}
