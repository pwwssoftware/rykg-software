import {doc,getDocs,collection,query,where,setDoc,deleteDoc} from "./db.js";
import {today,dmy,newId,fill} from "./common.js";

const T={
 'Write my own':'',
 'Holiday notice':'Dear parent, the school will remain closed on ________. {school}',
 'Parent meeting':'Dear {father}, please attend the parent-teacher meeting on ________ about {name} (class {class}). {school}',
 'Absent today':'Dear {father}, {name} (class {class}) was absent from school today. Please tell us the reason. {school}',
 'Fee reminder':'Dear {father}, a fee of Rs {due} is pending for {name} (class {class}). Please pay. {school}'
};

export async function messages(m,{db,S,me,esc,say,fail}){
 m.innerHTML='<div class="box load">Loading…</div>';
 const[st,bs,log]=await Promise.all([getDocs(collection(db,'students')),getDocs(collection(db,'feeBills')),getDocs(collection(db,'messages'))]);
 const students=st.docs.map(d=>d.data()).filter(s=>(s.status||'Active')==='Active');
 const history=log.docs.map(d=>d.data());
 // pending amount = balance of the latest bill (it already includes arrears)
 const latest={},dues={};bs.docs.map(d=>d.data()).forEach(b=>{if(!latest[b.adm]||b.month>latest[b.adm].month)latest[b.adm]=b});
 for(const b of Object.values(latest)){const v=['tuition','transport','other','admission','arrears','fine'].reduce((n,k)=>n+(b[k]||0),0)-(b.discount||0)-(b.paid||0);if(v>0)dues[b.adm]=v}
 const uniq=k=>[...new Set(students.map(s=>s[k]).filter(Boolean))].sort((a,b)=>a.localeCompare(b,undefined,{numeric:true}));
 const opts=(a,first)=>`<option value="">${first}</option>`+a.map(x=>`<option>${esc(x)}</option>`).join('');
 m.innerHTML=`<div class="box noprint"><select id="fc">${opts(uniq('cls'),'All classes')}</select> <select id="fr">${opts(uniq('route'),'All bus routes')}</select> <select id="fq">${opts(uniq('quota'),'All quotas')}</select> <label><input type="checkbox" id="fd"> Fee defaulters only</label>
 <p><label style="flex:1">Message type <select id="ty">${Object.keys(T).map(k=>`<option>${k}</option>`).join('')}</select></label></p>
 <p><textarea id="tx" rows="4" style="width:100%" placeholder="Write the message. You can use {name} {father} {class} {due} {school}"></textarea></p>
 <p><button class="go" id="mk">Make list</button></p></div><div class="box" id="res"></div><div class="box" id="hist"></div>`;
 const $=s=>m.querySelector(s);
 const hist=()=>{history.sort((a,b)=>b.date.localeCompare(a.date)||b.id.localeCompare(a.id));
  $('#hist').innerHTML=`<h3>Message history</h3><table class="mh2"><tr><th>Date</th><th>Message</th><th>Students</th><th>By</th><th>Action</th></tr>${history.slice(0,30).map(h=>`<tr><td>${esc(dmy(h.date))}</td><td>${esc(h.text)}</td><td>${h.count}</td><td>${esc(h.by)}</td><td><button data-u="${esc(h.id)}">Use again</button>${rolesOf(me).includes('admin')?` <button data-d="${esc(h.id)}">Delete</button>`:''}</td></tr>`).join('')}</table>`;
  cardify($('.mh2'));
  $('#hist').querySelectorAll('[data-u]').forEach(b=>b.onclick=()=>{$('#ty').value='Write my own';$('#tx').value=history.find(h=>h.id===b.dataset.u).text;scrollTo(0,0)});
  $('#hist').querySelectorAll('[data-d]').forEach(b=>b.onclick=async()=>{if(!await ask('Delete this history entry?',{danger:true}))return;try{await deleteDoc(doc(db,'messages',b.dataset.d));history.splice(history.findIndex(h=>h.id===b.dataset.d),1);hist()}catch(x){fail(x)}})};
 $('#ty').onchange=()=>{$('#tx').value=T[$('#ty').value];if($('#ty').value==='Fee reminder')$('#fd').checked=true};
 $('#mk').onclick=async()=>{
  const text=$('#tx').value.trim();if(!text)return say('Write a message first');
  if(text.includes('________'))return say('Fill in the blank ______ first');
  const c=$('#fc').value,r=$('#fr').value,q=$('#fq').value;
  const list=students.filter(s=>(!c||s.cls===c)&&(!r||s.route===r)&&(!q||s.quota===q)&&(!($('#fd').checked||text.includes('{due}'))||dues[s.adm]))
   .sort((a,b)=>a.cls.localeCompare(b.cls,undefined,{numeric:true})||a.name.localeCompare(b.name));
  if(!list.length){$('#res').innerHTML='<p>No students match.</p>';return}
  const msg=s=>fill(text,{name:s.name,father:s.father,class:cl(s.cls,s.sec),due:dues[s.adm]?.toLocaleString('en-PK'),school:schoolName()});
  const noPhone=list.filter(s=>!waNumber(s.phone)).length;
  $('#res').innerHTML=`<p>${list.length} students${noPhone?`, ${noPhone} without a valid phone number`:''}. Press <b>Send</b> for each parent; WhatsApp opens with the message ready.</p><table class="ml"><tr><th>Student</th><th>Class</th><th>Phone</th><th>WhatsApp</th></tr>${list.map(s=>{const n=waNumber(s.phone);return`<tr><td>${esc(s.name)}</td><td>${esc(cl(s.cls,s.sec))}</td><td>${esc(s.phone||'-')}</td><td>${n?`<a target="_blank" rel="noopener" href="https://wa.me/${n}?text=${encodeURIComponent(msg(s))}">Send</a>`:'No number'}</td></tr>`}).join('')}</table><p><button id="cp">Copy all numbers</button></p>`;
  cardify($('.ml'));
  $('#res').querySelectorAll('a').forEach(a=>a.onclick=()=>a.textContent='Opened ✓');
  $('#cp').onclick=()=>navigator.clipboard.writeText([...new Set(list.map(s=>waNumber(s.phone)).filter(Boolean))].join('\n')).then(()=>say('Numbers copied'),()=>say('Could not copy'));
  const entry={id:newId(),date:today(),text,count:list.length,by:me.name};
  try{await setDoc(doc(db,'messages',entry.id),entry);history.push(entry);hist()}catch(x){fail(x)}
 };
 hist();
}
