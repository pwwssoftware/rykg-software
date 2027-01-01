import {doc,getDoc,getDocs,collection,setDoc,deleteDoc} from "./db.js";
import {idOf} from "./common.js";

export async function bus(m,{db,S,me,esc,say,fail}){
 m.innerHTML='<div class="box load">Loading…</div>';
 const[st,br]=await Promise.all([getDocs(collection(db,'students')),getDocs(collection(db,'busRoutes'))]);
 const riders=st.docs.map(d=>d.data()).filter(s=>(s.status||'Active')==='Active'&&s.transport==='Yes');
 // the transport staff list is kept as one extra record beside the routes
 const STAFF='_transport_staff',routes=br.docs.filter(d=>d.id!==STAFF).map(d=>d.data());
 let team=br.docs.find(d=>d.id===STAFF)?.data().list||[];
 const onRoute=name=>riders.filter(s=>(s.route||'No route').trim().toLowerCase()===name.trim().toLowerCase()).sort((a,b)=>String(a.stop).localeCompare(String(b.stop))||a.name.localeCompare(b.name));
 const phone=p=>{const n=waNumber(p);return n?`<a href="https://wa.me/${n}" target="_blank" rel="noopener">${esc(p)}</a>`:esc(p||'-')};

 function list(){
  routes.sort((a,b)=>a.name.localeCompare(b.name,undefined,{numeric:true}));
  const extra=[...new Set(riders.map(s=>(s.route||'No route').trim()))].filter(n=>!routes.some(r=>r.name.toLowerCase()===n.toLowerCase())).sort();
  m.innerHTML=`<div class="box noprint"><button class="go" id="add">Add route</button> <button id="staff">Edit transport staff</button> <button id="pr">Print / PDF</button></div>
  <div class="box">${banner('Bus Service','Session '+S.year)}${chips([['Routes',routes.length],['Students using bus',riders.length],['Seats',routes.reduce((n,r)=>n+(+r.seats||0),0)]])}
  <table class="bs"><tr><th>Route</th><th>Bus No</th><th>Driver</th><th>Driver phone</th><th>Students / seats</th><th class="noprint">Action</th></tr>${routes.map(r=>{const n=onRoute(r.name).length;return`<tr><td>${esc(r.name)}</td><td>${esc(r.bus||'-')}</td><td>${esc(r.driver||'-')}</td><td>${phone(r.phone)}</td><td>${n} / ${esc(r.seats||'-')}${+r.seats&&n>+r.seats?' <b style="color:#b3261e">Over capacity</b>':''}</td><td class="noprint"><button data-v="${esc(r.name)}">Students</button> <button data-e="${esc(r.name)}">Edit</button></td></tr>`}).join('')}</table>
  <h3>Transport staff</h3>${team.length?`<table class="ts"><tr><th>Photo</th><th>Role</th><th>Employee ID</th><th>Name</th><th>Duties</th><th>Cell number</th></tr>${team.map(t=>`<tr><td data-ph="${esc(t.emp||'')}"></td><td>${esc(t.role)}</td><td>${esc(t.emp||'-')}</td><td>${esc(t.name)}${t.desig?`<br><small>${esc(t.desig)}</small>`:''}</td><td style="white-space:pre-wrap">${esc(t.duty||'-')}</td><td>${phone(t.phone)}</td></tr>`).join('')}</table>`:'<p>No transport staff added yet.</p>'}
  ${extra.length?`<div class="noprint"><h3>Routes in student records without bus details</h3>${extra.map(n=>`<button data-n="${esc(n)}">${esc(n)} (${onRoute(n).length}) – add details</button> `).join('')}</div>`:''}</div>`;
  cardify(m.querySelector('.bs'));if(team.length)cardify(m.querySelector('.ts'));
  m.querySelector('#staff').onclick=editStaff;m.querySelectorAll('[data-ph]').forEach(el=>showPhoto(el,el.dataset.ph));
  m.querySelector('#add').onclick=()=>edit();m.querySelector('#pr').onclick=()=>print();
  m.querySelectorAll('[data-n]').forEach(b=>b.onclick=()=>edit({name:b.dataset.n}));
  m.querySelectorAll('[data-e]').forEach(b=>b.onclick=()=>edit(routes.find(r=>r.name===b.dataset.e),true));
  m.querySelectorAll('[data-v]').forEach(b=>b.onclick=()=>students(routes.find(r=>r.name===b.dataset.v)));
 }

 // photos are read from the staff records, so a new photo shows here too
 const IMG='width:60px;height:75px;object-fit:cover;border-radius:4px';
 const showPhoto=async(el,emp)=>{el.innerHTML='';if(!emp)return;try{const v=(await getDoc(doc(db,'staffPhotos',idOf(emp)))).data()?.data;
  if(v?.startsWith('data:image/')&&(el.dataset.ph===undefined||el.dataset.ph===emp))el.innerHTML=`<img src="${esc(v)}" alt="Photo" style="${IMG}">`}catch(x){}};

 function editStaff(){
  const row=(t={})=>`<div class="box" data-m><label>Role <select data-k="role">${['Incharge','Member'].map(x=>`<option ${t.role===x?'selected':''}>${x}</option>`).join('')}</select></label><label>Employee ID <input data-k="emp" value="${esc(t.emp||'')}" placeholder="Type ID, then press Tab"></label><div data-pic></div><input type="hidden" data-k="desig" value="${esc(t.desig||'')}"><small data-info>${esc(t.desig||'')}</small><label>Name <input data-k="name" value="${esc(t.name||'')}"></label><label>Duties <textarea data-k="duty" rows="2">${esc(t.duty||'')}</textarea></label><label>Cell number <input data-k="phone" type="tel" value="${esc(t.phone||'')}"></label><button type="button" data-x>Remove</button></div>`;
  m.innerHTML=`<form class="box"><h3>Transport staff</h3><div id="rows">${(team.length?team:[{role:'Incharge'}]).map(row).join('')}</div><p><button type="button" id="more">+ Add member</button></p><div class="bar"><button class="go">Save</button> <button type="button" id="bk">Cancel</button></div></form>`;
  const form=m.querySelector('form');
  form.querySelectorAll('[data-m]').forEach(d=>showPhoto(d.querySelector('[data-pic]'),d.querySelector('[data-k="emp"]').value));
  // typing an employee ID fills the fields from the staff record
  form.onchange=async e=>{if(e.target.dataset.k!=='emp')return;
   const d=e.target.closest('[data-m]'),emp=e.target.value.trim(),f=k=>d.querySelector(`[data-k="${k}"]`),info=d.querySelector('[data-info]'),pic=d.querySelector('[data-pic]');
   f('name').value=f('phone').value=f('desig').value='';info.textContent='';pic.innerHTML='';if(!emp)return;
   try{const r=(await getDoc(doc(db,'staff',idOf(emp)))).data();if(e.target.value.trim()!==emp)return;
    if(!r){info.textContent='No staff record with this ID. Check it, or type the details yourself.';return}
    f('name').value=r.name||'';f('phone').value=r.phone||r.phone2||'';f('desig').value=info.textContent=r.desig||'';showPhoto(pic,emp)}catch(x){fail(x)}};
  form.onclick=e=>{if(e.target.dataset.x!==undefined)e.target.closest('[data-m]').remove()};
  m.querySelector('#more').onclick=()=>m.querySelector('#rows').insertAdjacentHTML('beforeend',row({role:'Member'}));
  m.querySelector('#bk').onclick=list;
  form.onsubmit=async e=>{e.preventDefault();
   const all=[...form.querySelectorAll('[data-m]')].map(d=>Object.fromEntries([...d.querySelectorAll('[data-k]')].map(x=>[x.dataset.k,x.value.trim()])));
   if(all.some(t=>!t.name&&(t.duty||t.phone)))return say('Enter the name of each member');
   const next=all.filter(t=>t.name).sort((a,b)=>(a.role==='Incharge'?0:1)-(b.role==='Incharge'?0:1));
   try{await setDoc(doc(db,'busRoutes',STAFF),{list:next});team=next;say('Saved');list()}catch(z){fail(z)}};
 }

 function students(r){
  const l=onRoute(r.name);
  m.innerHTML=`<div class="box noprint"><button id="bk">Back</button> <button id="pr">Print / PDF</button> <button id="xl">Export Excel</button> <button id="sh">Share on WhatsApp</button></div><div class="box"><div class="bl" style="background:#fff;color:#000">${banner('Bus Route – '+r.name,`Bus: ${r.bus||'-'} | Driver: ${r.driver||'-'} ${r.phone||''} | Students: ${l.length}`)}${r.stops?`<p style="white-space:pre-wrap"><b>Stops and pick-up times</b>\n${esc(r.stops)}</p>`:''}<table class="grid-t"><tr><th>Sr.</th><th>Stop</th><th>Student</th><th>Father</th><th>Class</th><th>Contact</th></tr>${l.map((s,i)=>`<tr><td>${i+1}</td><td>${esc(s.stop||'-')}</td><td>${esc(s.name)}</td><td>${esc(s.father||'')}</td><td>${esc(cl(s.cls,s.sec))}</td><td>${esc(s.phone||'')}</td></tr>`).join('')}</table></div></div>`;
  m.querySelector('#bk').onclick=list;m.querySelector('#pr').onclick=()=>print();
  m.querySelector('#xl').onclick=()=>XLSX.writeFile(XLSX.utils.table_to_book(m.querySelector('.grid-t'),{raw:true}),'bus-route.xlsx');
  m.querySelector('#sh').onclick=e=>share(e.target,m.querySelector('.bl'),'Bus route '+r.name,r.phone);
 }

 function edit(r={},exists){
  const inp=(l,id,v,extra='')=>`<label>${l}<input id="${id}" value="${esc(v||'')}" ${extra}></label>`;
  m.innerHTML=`<form class="box fgrid"><h3>${exists?'Edit':'Add'} route</h3>${inp('Route name (same as in student records)','rn2',r.name,exists?'readonly':'required')}${inp('Bus number','bn2',r.bus)}${inp('Driver name','dn',r.driver)}${inp('Driver phone','dp',r.phone,'type="tel"')}${inp('Conductor / helper','cd2',r.helper)}${inp('Seats','se',r.seats,'type="number" min="1"')}
  <label>Stops and pick-up times, one per line<textarea id="sp" rows="6">${esc(r.stops||'')}</textarea></label><button type="button" id="sample">Download sample Excel sheet</button>
  <div class="bar"><button class="go">Save</button> <button type="button" id="bk">Cancel</button>${exists?' <button type="button" id="del">Delete route</button>':''}</div></form>`;
  const v=id=>m.querySelector('#'+id).value.trim();
  m.querySelector('#bk').onclick=list;
  document.getElementById('sample').onclick=()=>{
   const ws=XLSX.utils.aoa_to_sheet([['Type stop names and times (like 7:15 AM). Then copy column D and paste it into "Stops and pick-up times".'],[],['Sr.','Stop name','Pick-up time','Copy this into the app']]);
   const ex=[['Example Chowk','7:00 AM'],['Example Colony Gate','7:08 AM'],['Example Bazaar','7:15 AM']];
   for(let n=0;n<30;n++){const row=n+4,[stop='',time='']=ex[n]||[],joined=stop?stop+' - '+time:'';
    XLSX.utils.sheet_add_aoa(ws,[[n+1,stop,time]],{origin:'A'+row});
    ws['D'+row]={t:'s',v:joined,f:`IF(B${row}="","",B${row}&IF(C${row}="",""," - "&IF(ISNUMBER(C${row}),TEXT(C${row},"hh:mm AM/PM"),C${row})))`}}
   ws['!ref']='A1:D33';ws['!cols']=[{wch:6},{wch:32},{wch:14},{wch:46}];
   const wb=XLSX.utils.book_new();XLSX.utils.book_append_sheet(wb,ws,'Route');XLSX.writeFile(wb,'bus_stops_sample.xlsx')};
  m.querySelector('form').onsubmit=async e=>{e.preventDefault();
   const x={name:v('rn2'),bus:v('bn2'),driver:v('dn'),phone:v('dp'),helper:v('cd2'),seats:v('se'),stops:v('sp')};
   if(!x.name)return say('Enter the route name');
   const same=routes.findIndex(y=>y.name.toLowerCase()===x.name.toLowerCase());
   if(!exists&&same>=0)return say('This route already exists');
   try{await setDoc(doc(db,'busRoutes',idOf(x.name)),x);same<0?routes.push(x):routes[same]=x;say('Saved');list()}catch(z){fail(z)}};
  if(exists)m.querySelector('#del').onclick=async()=>{if(!await ask(`Delete route ${r.name}? Student records are not changed.`,{danger:true}))return;
   try{await deleteDoc(doc(db,'busRoutes',idOf(r.name)));routes.splice(routes.indexOf(r),1);say('Deleted');list()}catch(z){fail(z)}};
 }
 list();
}
