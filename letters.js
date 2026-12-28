import {doc,getDoc,getDocs,collection,setDoc,deleteDoc} from "./db.js";
import {idOf,today,dmy,newId,fill} from "./common.js";

const T={
 blank:{who:'',title:'Letter',subject:'',body:''},
 bonafide:{who:'students',title:'Bonafide Certificate',subject:'Bonafide Certificate',body:'This is to certify that {name}, daughter/son of {father}, Admission No. {adm}, is a bonafide student of class {class} at this school. Date of birth according to school record is {dob}.\n\nThis certificate is issued on request.'},
 leaving:{who:'students',title:'School Leaving Certificate',subject:'School Leaving Certificate',body:'This is to certify that {name}, daughter/son of {father}, Admission No. {adm}, attended this school from {doa} to ________ and studied up to class {class}. Date of birth according to school record is {dob}.\n\nAll school dues have been cleared. Conduct: Good.'},
 parent:{who:'students',title:'Letter to Parents',subject:'Attendance / progress of your child',body:'Dear {father},\n\nYou are requested to visit the school on ________ to discuss the attendance and progress of {name}, class {class}.\n\nThank you.'},
 experience:{who:'staff',title:'Experience Certificate',subject:'Experience Certificate',body:'This is to certify that {name}, daughter/son/wife of {father}, has been working at this school as {desig} since {doa}.\n\nThis certificate is issued on request.'}
};

export async function letters(m,{db,S,me,esc,say,fail}){
 m.innerHTML='<div class="box load">Loading…</div>';
 const saved=(await getDocs(collection(db,'letters'))).docs.map(d=>d.data());
 const lists={};
 const people=async who=>lists[who]??=(await getDocs(collection(db,who))).docs.map(d=>d.data()).sort((a,b)=>String(a.name).localeCompare(String(b.name)));
 const label=(who,p)=>who==='students'?`${p.name} – ${p.father||''} (${p.adm})`:`${p.name} – ${p.desig||''} (${p.emp})`;

 function list(){
  saved.sort((a,b)=>b.date.localeCompare(a.date)||b.id.localeCompare(a.id));
  m.innerHTML=`<div class="box noprint"><button class="go" id="new">New letter</button></div><div class="box"><h3>Saved letters</h3><table class="lt"><tr><th>Date</th><th>Ref No</th><th>Subject</th><th>To</th><th>Action</th></tr>${saved.map(x=>`<tr><td>${esc(dmy(x.date))}</td><td>${esc(x.ref)}</td><td>${esc(x.subject)}</td><td>${esc(x.to)}</td><td><button data-o="${esc(x.id)}">Open</button>${me.role==='admin'?` <button data-d="${esc(x.id)}">Delete</button>`:''}</td></tr>`).join('')}</table></div>`;
  cardify(m.querySelector('.lt'));
  m.querySelector('#new').onclick=()=>edit();
  m.querySelectorAll('[data-o]').forEach(b=>b.onclick=()=>edit(saved.find(x=>x.id===b.dataset.o)));
  m.querySelectorAll('[data-d]').forEach(b=>b.onclick=async()=>{const x=saved.find(y=>y.id===b.dataset.d);if(!await ask(`Delete the letter "${x.subject}"?`,{danger:true}))return;
   try{await deleteDoc(doc(db,'letters',x.id));saved.splice(saved.indexOf(x),1);say('Deleted');list()}catch(e){fail(e)}});
 }

 function edit(old){
  const L=old?{...old}:{id:newId(),date:today(),ref:'',to:'',subject:'',body:'',signer:'Principal',title:'Letter'};
  m.innerHTML=`<form class="box fgrid noprint"><h3>${old?'Edit':'New'} letter</h3>
  <label>Type<select id="ty">${Object.entries(T).map(([k,v])=>`<option value="${k}">${v.title}</option>`).join('')}</select></label>
  <label id="pl" hidden>Person<input id="ps" list="pd" placeholder="Type a name to search"><datalist id="pd"></datalist></label>
  <label>Date<input type="date" id="dt" value="${esc(L.date)}" required></label><label>Ref No<input id="rf2" value="${esc(L.ref)}"></label>
  <label>To<input id="to" value="${esc(L.to)}"></label><label>Subject<input id="sj" value="${esc(L.subject)}" required></label>
  <label>Signed by<input id="sg" value="${esc(L.signer)}"></label>
  <label>Letter text<textarea id="bd" rows="10" required>${esc(L.body)}</textarea></label>
  <div class="bar"><button class="go">Save</button> <button type="button" id="pr">Print / PDF</button> <button type="button" id="sh">Share on WhatsApp</button> <button type="button" id="bk">Back</button></div></form><div class="box" id="res"></div>`;
  const $=s=>m.querySelector(s);let person=null;
  const read=()=>Object.assign(L,{date:$('#dt').value,ref:$('#rf2').value.trim(),to:$('#to').value.trim(),subject:$('#sj').value.trim(),signer:$('#sg').value.trim(),body:$('#bd').value});
  const show=()=>{read();$('#res').innerHTML=`<style>@page{size:A4 portrait;margin:14mm}</style><div class="lp" style="background:#fff;color:#000;font:14px/1.7 Arial,sans-serif;padding:8px">${banner(L.title,'')}<p style="display:flex;justify-content:space-between"><span>Ref: ${esc(L.ref||'______')}</span><span>Date: ${esc(dmy(L.date))}</span></p>${L.to?`<p>To: ${esc(L.to)}</p>`:''}<p><b>Subject: ${esc(L.subject)}</b></p><div style="white-space:pre-wrap;min-height:260px">${esc(L.body)}</div><p style="margin-top:60px;text-align:right"><span style="border-top:1.5px solid #000;padding:4px 30px 0">${esc(L.signer)}</span></p></div>`};
  const apply=()=>{const t=T[$('#ty').value],p=person||{};
   const data={name:p.name,father:p.father,adm:p.adm,dob:p.dob,doa:p.doa,desig:p.desig,class:p.cls?cl(p.cls,p.sec):''};
   L.title=t.title;$('#sj').value=t.subject;$('#bd').value=person?fill(t.body,data):t.body;
   $('#to').value=$('#ty').value==='parent'&&person?p.father:'';show()};
  $('#ty').value=Object.keys(T).find(k=>T[k].title===L.title)||'blank';
  $('#ty').onchange=async()=>{const who=T[$('#ty').value].who;person=null;$('#ps').value='';$('#pl').hidden=!who;apply();
   if(who){try{$('#pd').innerHTML=(await people(who)).map(p=>`<option value="${esc(label(who,p))}"></option>`).join('')}catch(e){fail(e)}}};
  $('#ps').onchange=()=>{const who=T[$('#ty').value].who;person=(lists[who]||[]).find(p=>label(who,p)===$('#ps').value)||null;apply()};
  m.querySelector('form').oninput=e=>{if(!['ty','ps'].includes(e.target.id))show()};
  m.querySelector('form').onsubmit=async e=>{e.preventDefault();read();try{await setDoc(doc(db,'letters',L.id),{...L,by:me.name});const i=saved.findIndex(x=>x.id===L.id);i<0?saved.push({...L}):saved[i]={...L};say('Letter saved')}catch(x){fail(x)}};
  $('#pr').onclick=()=>{show();print()};
  $('#sh').onclick=e=>{show();share(e.target,$('.lp'),L.subject||'Letter',person?.phone)};
  $('#bk').onclick=list;show();
 }
 list();
}
