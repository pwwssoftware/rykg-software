// Staff-ID logins: bulk creation, slips, WhatsApp, forced password change
import {initializeApp,deleteApp} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import {getAuth,createUserWithEmailAndPassword,updatePassword,signOut} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import {doc,getDoc,getDocs,setDoc,updateDoc,collection,onSnapshot} from "./db.js";
import {idOf} from "./common.js";
import guard from "./appcheck.js";

const DOMAIN='@rykg.local';
const slug=v=>String(v).toLowerCase().replace(/[^a-z0-9._-]/g,'').replace(/^\.+|\.+$/g,'');
export const toEmail=v=>v.includes('@')?v.trim():slug(v)+DOMAIN;
export const noEmail=e=>String(e).endsWith(DOMAIN);
const newPass=()=>[...crypto.getRandomValues(new Uint32Array(10))].map(n=>'abcdefghjkmnpqrstuvwxyz23456789'[n%31]).join('');

// log out at once when the account is switched off
let stop;
export function watch(db,auth,uid){stop?.();if(uid)stop=onSnapshot(doc(db,'users',uid),d=>{if(!d.metadata.fromCache&&(!d.exists()||!d.data().active)){stop();signOut(auth)}},()=>signOut(auth))}

export function changePassword(app,{db,auth,say,fail}){
 app.className='';app.innerHTML=`<div class="lg"><form class="box"><h2>Change your password</h2><p>You must set your own password before continuing.</p>
 <label>New password (8+)<input id="p1" type="password" minlength="8" required></label><label>Type it again<input id="p2" type="password" required></label>
 <button class="go">Save</button><button type="button" id="lo">Log out</button></form></div>`;
 app.querySelector('#lo').onclick=()=>signOut(auth);
 app.querySelector('form').onsubmit=async e=>{e.preventDefault();const a=app.querySelector('#p1').value;
  if(a!==app.querySelector('#p2').value)return say('The two passwords are different');
  try{await updatePassword(auth.currentUser,a);await updateDoc(doc(db,'users',auth.currentUser.uid),{mustChange:false});location.reload()}
  catch(x){if(x.code==='auth/requires-recent-login'){say('Please log in again');signOut(auth)}else fail(x)}};
}

async function create(db,config,base,data){
 const extra=guard(initializeApp(config,'new'+Date.now()+Math.random())),auth=getAuth(extra);
 try{for(let n=1;n<10;n++){
  const username=slug(base)+(n>1?'-'+n:''),password=newPass();let c;
  try{c=await createUserWithEmailAndPassword(auth,username+DOMAIN,password)}catch(x){if(x.code==='auth/email-already-in-use')continue;throw x}
  try{await setDoc(doc(db,'users',c.user.uid),{...data,email:username+DOMAIN,active:true,mustChange:true})}catch(x){await c.user.delete();throw x}
  return {username,password,id:c.user.uid};
 }throw new Error('Too many logins for this ID')}finally{await deleteApp(extra)}
}

const phoneOf=p=>{const d=String(p?.phone||'').replace(/\D/g,'').replace(/^0092|^92|^0/,'');return /^3\d{9}$/.test(d)?'92'+d:''};
const staffOf=async(db,emp)=>(await getDoc(doc(db,'staff',idOf(emp)))).data()||{};
const text=r=>`${schoolName()}\nName: ${r.name}\nUsername: ${r.username}\nTemporary password: ${r.password}\nOpen: ${location.origin+location.pathname}\nChange the password at first login.`;

function slips(box,made,esc){
 box.innerHTML=`<p><b>${made.length} logins created.</b> Save the Word file or send them now. Passwords are not stored and disappear when you leave this screen.</p><button class="go" data-doc>Save Word file (slips)</button>
 <table>${made.map(r=>`<tr><td>${esc(r.name)}</td><td dir="ltr">${esc(r.username)}</td><td dir="ltr">${r.password}</td><td>${r.phone?`<a target="_blank" rel="noopener" href="https://wa.me/${r.phone}?text=${encodeURIComponent(text(r))}">Send on WhatsApp</a>`:'No mobile number in Staff'}</td></tr>`).join('')}</table>`;
 box.querySelector('[data-doc]').onclick=()=>{
  const html=`<html><meta charset="utf-8"><body style="font-family:Calibri">${made.map(r=>`<table width="100%" style="border:2px dashed #000;margin-bottom:14pt;page-break-inside:avoid"><tr><td style="padding:8pt">✂ ${esc(text(r)).replace(/\n/g,'<br>')}</td></tr></table>`).join('')}</body></html>`;
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob(['\ufeff'+html],{type:'application/msword'}));a.download='login-slips.doc';a.click()};
}

export function bulkPanel(m,{db,config,S,SUBJECTS,list,esc,say,fail}){
 const box=document.createElement('div');box.className='box';
 box.innerHTML=`<h3>Create logins from the time table</h3><button data-b="in">All class in-charges</button> <button data-b="all">All teachers</button> <button data-nt>Non-teaching staff</button><div></div>`;
 m.prepend(box);const out=box.querySelector('div');
 box.querySelectorAll('[data-b]').forEach(b=>b.onclick=async()=>{try{
  out.textContent='Reading time table…';
  const {fromTimetable}=await import('./ttlink.js'),teachers=(await getDoc(doc(db,'timetable','main'))).data()?.teachers||[];
  const rows=[],skipped=[];
  for(const t of teachers){
   if(!t.emp){skipped.push(t.short+' (not linked to Staff)');continue}
   const [r,p]=await Promise.all([fromTimetable(db,t.emp,S,SUBJECTS),staffOf(db,t.emp)]);
   if(!r||(b.dataset.b==='in'&&!r.incharge.length))continue;
   if(list.some(u=>u.emp===t.emp)){skipped.push((p.name||t.short)+' (already has a login)');continue}
   const [cls='',sec='']=(r.incharge[0]||'').split('|');
   rows.push({emp:t.emp,name:p.name||t.short,desig:p.desig||'',phone:phoneOf(p),cls,sec,role:cls?'classteacher':'teacher',teach:r.teach,note:[r.incharge.length>1?'in-charge of more than one class, only the first is set':'',r.missed.length?'add by hand: '+r.missed.join(', '):''].filter(Boolean).join('; ')});
  }
  out.innerHTML=`<table><tr><th></th><th>Name</th><th>Post</th><th>In-charge</th><th>Subjects</th></tr>${rows.map((r,i)=>`<tr><td><input type="checkbox" checked value="${i}"></td><td>${esc(r.name)} (${esc(r.emp)})</td><td>${esc(r.desig)}</td><td>${esc((r.cls+' '+r.sec).trim())}</td><td>${esc(r.teach.map(k=>k.split('|').join(' ')).join(', '))}<br><small>${esc(r.note)}</small></td></tr>`).join('')}</table>
  ${skipped.length?`<p>Skipped: ${esc(skipped.join(', '))}</p>`:''}${rows.length?'<button class="go" data-go>Create ticked logins</button>':'<p>Nothing to create.</p>'}`;
  const go=out.querySelector('[data-go]');if(!go)return;
  go.onclick=async()=>{const pick=[...out.querySelectorAll('input:checked')].map(x=>rows[x.value]),made=[];go.disabled=true;
   for(const {phone,desig,note,...data} of pick){
    try{go.textContent=`Creating ${made.length+1} of ${pick.length}…`;made.push({...await create(db,config,data.emp,{...data,sections:[...new Set(data.teach.map(k=>k.split('|').slice(0,2).join('|')))]}),name:data.name,phone})}
    catch(x){fail(x);break}
   }
   slips(out,made,esc)};
 }catch(x){out.textContent='';fail(x)}});
 // office staff: the admin chooses who gets a login and what each one may do
 box.querySelector('[data-nt]').onclick=async()=>{try{
  out.textContent='Reading staff…';
  const rows=(await getDocs(collection(db,'staff'))).docs.map(d=>d.data()).filter(p=>p.emp&&p.type!=='Teaching'&&(!p.status||p.status==='Active')&&!list.some(u=>u.emp===p.emp)).sort((a,b)=>String(a.name).localeCompare(String(b.name)));
  const ROLES=[['office','Office'],['librarian','Assistant Librarian'],['labattendant','Lab Attendant'],['sportsincharge','Physical Instructor'],['exam','Exam branch'],['timetable','Time table in-charge'],['admin','Admin (full control)']];
  out.innerHTML=rows.length?`<table><tr><th></th><th>Name</th><th>Post</th><th>Access</th></tr>${rows.map((p,i)=>`<tr data-i="${i}"><td><input type="checkbox"></td><td>${esc(p.name)} (${esc(p.emp)})${p.type?'':'<br><small>Staff type not set</small>'}</td><td>${esc(p.desig||'')}</td><td><select>${ROLES.map(([v,t])=>`<option value="${v}">${t}</option>`).join('')}</select></td></tr>`).join('')}</table><button class="go" data-go>Create ticked logins</button>`:'<p>Every non-teaching staff member already has a login.</p>';
  const go=out.querySelector('[data-go]');if(!go)return;
  go.onclick=async()=>{const pick=[...out.querySelectorAll('[data-i]')].filter(tr=>tr.querySelector('input').checked).map(tr=>({p:rows[tr.dataset.i],role:tr.querySelector('select').value})),made=[];
   if(!pick.length)return say('Tick at least one person');
   const strong=pick.filter(x=>['admin','exam'].includes(x.role)).map(x=>`${x.p.name} (${x.role})`);
   if(strong.length&&!await ask(`These people will get wide powers: ${strong.join(', ')}. Continue?`))return;
   go.disabled=true;
   for(const {p,role} of pick){
    try{go.textContent=`Creating ${made.length+1} of ${pick.length}…`;made.push({...await create(db,config,p.emp,{name:p.name,emp:p.emp,role,cls:'',sec:'',teach:[],sections:[]}),name:p.name,phone:phoneOf(p)})}
    catch(x){fail(x);break}
   }
   slips(out,made,esc)};
 }catch(x){out.textContent='';fail(x)}};
 // new login for the same Staff ID; the old one is switched off, records stay
 m.querySelectorAll('[data-nl]').forEach(b=>b.onclick=async()=>{const u=list.find(x=>x.id===b.dataset.nl);
  if(!await ask(`Make a new login for ${u.name}? The old login will be disabled.`))return;
  try{const {id,email,active,mustChange,...data}=u,p=u.emp?await staffOf(db,u.emp):{};
   const r=await create(db,config,u.emp||u.name,data);await updateDoc(doc(db,'users',id),{active:false});
   slips(out,[{...r,name:u.name,phone:phoneOf(p)}],esc);out.scrollIntoView()}catch(x){fail(x)}});
}

// bring existing logins up to date with the time table (shows the changes first)
export function syncPanel(box,{db,S,SUBJECTS,list,esc,say,fail}){
 const b=document.createElement('button'),out=document.createElement('div');b.textContent='Update assignments from time table';box.append(' ',b,out);
 b.onclick=async()=>{try{const {fromTimetable}=await import('./ttlink.js'),changes=[],nice=a=>a.map(k=>k.split('|').join(' ')).join(', ');
  for(const u of list){if(!u.emp||!['teacher','classteacher'].some(r=>rolesOf(u).includes(r)))continue;const r=await fromTimetable(db,u.emp,S,SUBJECTS);if(!r)continue;
   const had=u.teach||[],add=r.teach.filter(k=>!had.includes(k)),gone=had.filter(k=>!r.teach.includes(k)),inc=!u.cls&&r.incharge[0];
   if(add.length||gone.length||inc)changes.push({u,add,gone,inc,teach:r.teach})}
  out.innerHTML=changes.length?changes.map((c,i)=>`<p><label><input type="checkbox" value="${i}" ${c.gone.length?'':'checked'}> <b>${esc(c.u.name)}</b> ${c.add.length?'Add: '+esc(nice(c.add))+'. ':''}${c.gone.length?'Remove: '+esc(nice(c.gone))+'. ':''}${c.inc?'In-charge: '+esc(nice([c.inc])):''}</label></p>`).join('')+'<button class="go">Apply ticked</button>':'<p>All logins match the time table.</p>';
  const go=out.querySelector('.go');if(go)go.onclick=async()=>{try{for(const x of out.querySelectorAll('input:checked')){const {u,teach,inc}=changes[x.value],[cls,sec]=(inc||'').split('|');
     await updateDoc(doc(db,'users',u.id),{teach,sections:[...new Set(teach.map(k=>k.split('|').slice(0,2).join('|')))],...(inc?{cls,sec,role:'classteacher'}:{})})}
    say('Updated. Open Users again to see it.');out.textContent=''}catch(x){fail(x)}};
 }catch(x){fail(x)}};
}
