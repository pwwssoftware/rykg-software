import {doc,getDoc,getDocs,collection,setDoc,deleteDoc,runTransaction,clearCache} from "./db.js";
import {idOf,today,dmy,newId,fill} from "./common.js";

const T={
 blank:{who:'',title:'Letter',subject:'',body:''},
 bonafide:{who:'students',title:'Bonafide Certificate',subject:'Bonafide Certificate',body:'This is to certify that {name}, daughter of {father}, Admission No. {adm}, is a bonafide student of class {class} at this school. Date of birth according to school record is {dob}.\n\nThis certificate is issued on request.'},
 leaving:{who:'students',title:'School Leaving Certificate',subject:'School Leaving Certificate',body:'This is to certify that {name}, daughter of {father}, Admission No. {adm}, attended this school from {doa} to ________ and studied up to class {class}. Date of birth according to school record is {dob}.\n\nAll school dues have been cleared. Conduct: Good.'},
 parent:{who:'students',title:'Letter to Parents',subject:'Attendance / progress of your child',body:'Dear {father},\n\nYou are requested to visit the school on ________ to discuss the attendance and progress of {name}, class {class}.\n\nThank you.'},
 experience:{who:'staff',title:'Experience Certificate',subject:'Experience Certificate',body:'This is to certify that {name}, daughter/son/wife of {father}, has been working at this school as {desig} since {doa}.\n\nThis certificate is issued on request.'},
 reply:{who:'',title:'Official Letter',subject:'',body:'Respected Sir / Madam,\n\nWith reference to your letter No. ________ dated ________ on the subject cited above, it is submitted that ________.\n\nSubmitted for your information, please.'}
};

const readURL=f=>new Promise((ok,no)=>{const r=new FileReader();r.onload=()=>ok(r.result);r.onerror=()=>no(r.error);r.readAsDataURL(f)});
const loadImg=src=>new Promise((ok,no)=>{const i=new Image();i.onload=()=>ok(i);i.onerror=()=>no(new Error('This picture cannot be read'));i.src=src});
async function shrink(file,max,type){
 const i=await loadImg(await readURL(file)),k=Math.min(1,max/Math.max(i.width,i.height)),c=document.createElement('canvas');
 c.width=Math.round(i.width*k);c.height=Math.round(i.height*k);const g=c.getContext('2d');g.drawImage(i,0,0,c.width,c.height);
 // signature: make the white paper transparent
 if(type==='image/png'){const d=g.getImageData(0,0,c.width,c.height),p=d.data;for(let n=0;n<p.length;n+=4)if(p[n]>165&&p[n+1]>165&&p[n+2]>165)p[n+3]=0;g.putImageData(d,0,0)}
 return c.toDataURL(type,.85);
}

export async function letters(m,{db,S,me,esc,say,fail}){
 m.innerHTML='<div class="box load">Loading…</div>';
 const admin=rolesOf(me).includes('admin'),ref=id=>doc(db,'letters',id),get=async id=>(await getDoc(ref(id))).data();
 // documents starting with "_" hold the letter settings, signature and dispatch counter
 const saved=(await getDocs(collection(db,'letters'))).docs.map(d=>d.data()).filter(x=>x.id);
 let cfg={prefix:'',signer:'Principal',cc:'',officeSign:false,...await get('_config')},sign=(await get('_sign'))?.img||'';
 const lists={};
 const people=async who=>lists[who]??=(await getDocs(collection(db,who))).docs.map(d=>d.data()).sort((a,b)=>String(a.name).localeCompare(String(b.name)));
 const label=(who,p)=>who==='students'?`${p.name} – ${p.father||''} (${p.adm})`:`${p.name} – ${p.desig||''} (${p.emp})`;
 const maySign=()=>admin||cfg.officeSign;

 function list(){
  saved.sort((a,b)=>b.date.localeCompare(a.date)||b.id.localeCompare(a.id));
  m.innerHTML=`<div class="box noprint"><div class="bar"><button class="go" id="new">New letter</button> <button class="go" id="bona">Bonafide from student database</button> <button class="go" id="rep">Reply to official letter</button>${admin?' <button id="set">Signature &amp; letter settings</button>':''}</div></div><div class="box"><h3>Saved letters</h3><table class="lt"><tr><th>Date</th><th>Dispatch No</th><th>Subject</th><th>To</th><th>Status</th><th>Action</th></tr>${saved.map(x=>`<tr><td>${esc(dmy(x.date))}</td><td>${esc(x.ref)}</td><td>${esc(x.subject)}</td><td>${esc(x.to)}</td><td>${x.issued?'Issued':'Draft'}</td><td><button data-o="${esc(x.id)}">Open</button>${admin?` <button data-d="${esc(x.id)}">Delete</button>`:''}</td></tr>`).join('')}</table></div>`;
  cardify(m.querySelector('.lt'));
  m.querySelector('#new').onclick=()=>edit();
  m.querySelector('#bona').onclick=()=>edit(null,'bonafide');
  m.querySelector('#rep').onclick=()=>edit(null,'reply');
  if(admin)m.querySelector('#set').onclick=settings;
  m.querySelectorAll('[data-o]').forEach(b=>b.onclick=()=>edit(saved.find(x=>x.id===b.dataset.o)));
  m.querySelectorAll('[data-d]').forEach(b=>b.onclick=async()=>{const x=saved.find(y=>y.id===b.dataset.d);if(!await ask(`Delete the letter "${x.subject}"?${x.issued?' Its dispatch number will not be used again.':''}`,{danger:true}))return;
   try{await deleteDoc(ref(x.id));saved.splice(saved.indexOf(x),1);say('Deleted');list()}catch(e){fail(e)}});
 }

 async function settings(){
  const year=today().slice(0,4),last=(await get('_dispatch'))?.['y'+year]||0;
  m.innerHTML=`<form class="box fgrid noprint"><h3>Signature &amp; letter settings</h3>
  <label>Dispatch number starts with<input id="px" value="${esc(cfg.prefix)}" placeholder="e.g. WWHSS"></label>
  <label>Last dispatch number already used in ${year}<input type="number" min="0" id="ln" value="${last}"></label>
  <label>Signed by<input id="sn" value="${esc(cfg.signer)}"></label>
  <label>Usual CC (one per line)<textarea id="cc" rows="3">${esc(cfg.cc)}</textarea></label>
  <label>Principal's signature (photo of the signature on white paper)<input type="file" id="sf" accept="image/*"></label>
  <div id="sp" style="background:#fff;padding:6px"></div>
  <label><input type="checkbox" id="os" ${cfg.officeSign?'checked':''}> Office users may also issue letters with this signature</label>
  <div class="bar"><button class="go">Save settings</button> <button type="button" id="rm">Remove signature</button> <button type="button" id="bk">Back</button></div></form>`;
  const $=s=>m.querySelector(s);let img=sign;
  const preview=()=>$('#sp').innerHTML=img?`<img src="${esc(img)}" alt="signature" style="max-height:90px">`:'<span style="color:#666">No signature yet</span>';preview();
  $('#sf').onchange=async e=>{try{if(e.target.files[0]){img=await shrink(e.target.files[0],500,'image/png');preview()}}catch(x){fail(x)}};
  $('#rm').onclick=()=>{img='';$('#sf').value='';preview()};
  $('#bk').onclick=list;
  m.querySelector('form').onsubmit=async e=>{e.preventDefault();
   const next={prefix:$('#px').value.trim(),signer:$('#sn').value.trim()||'Principal',cc:$('#cc').value.trim(),officeSign:$('#os').checked},n=Math.max(0,Math.floor(+$('#ln').value||0));
   try{await setDoc(ref('_config'),next);await setDoc(ref('_sign'),{img});if(n!==last)await setDoc(ref('_dispatch'),{['y'+year]:n},{merge:true});cfg=next;sign=img;say('Settings saved');list()}catch(x){fail(x)}};
 }

 function edit(old,type,draft){
  const L=old?{...old}:{id:newId(),date:today(),ref:'',to:'',subject:'',body:'',signer:cfg.signer,cc:cfg.cc,reference:'',title:'Letter',...draft};
  const locked=!!L.issued;let person=null,type0=old?Object.keys(T).find(k=>T[k].title===L.title)||'blank':type||'blank';
  m.innerHTML=`<form class="box fgrid noprint"><h3>${locked?'Issued letter '+esc(L.ref):old?'Edit draft':'New letter'}</h3>
  <fieldset ${locked?'disabled':''} style="display:contents">
  <label ${old||draft?'hidden':''}>Type<select id="ty">${Object.entries(T).map(([k,v])=>`<option value="${k}">${v.title}</option>`).join('')}</select></label>
  <label id="cll" hidden>Class<select id="cls"></select></label>
  <label id="pl" hidden><span id="plt">Student</span><input id="ps" placeholder="Type name or admission no. to search"><select id="pk" size="6"></select></label>
  <label>Date<input type="date" id="dt" value="${esc(L.date)}" required></label>
  <label>Dispatch No<input id="rf2" value="${esc(L.ref)}" placeholder="Given automatically when issued" readonly></label>
  <label>To<textarea id="to" rows="2" dir="auto">${esc(L.to)}</textarea></label><label>Subject<input id="sj" value="${esc(L.subject)}" dir="auto" required></label>
  <label>Reference (their letter no. and date)<input id="rfc" value="${esc(L.reference||'')}" dir="auto"></label>
  <label>Letter text<textarea id="bd" rows="12" dir="auto" required>${esc(L.body)}</textarea></label>
  <label>Signed by<input id="sg" value="${esc(L.signer)}"></label>
  <label>CC (one per line)<textarea id="ccx" rows="3" dir="auto">${esc(L.cc||'')}</textarea></label>
  </fieldset>
  <div class="bar">${locked?'<button type="button" id="cp">Copy as new draft</button>':`<button type="button" class="go" id="is">Issue (dispatch no.${maySign()?' + signature':''})</button> <button>Save draft</button>`} <button type="button" id="pr">Print / PDF</button> <button type="button" id="sh">Share on WhatsApp</button> <button type="button" id="bk">Back</button></div></form><div class="box" id="res"></div>`;
  const $=s=>m.querySelector(s);
  const read=()=>locked?L:Object.assign(L,{date:$('#dt').value,to:$('#to').value.trim(),subject:$('#sj').value.trim(),reference:$('#rfc').value.trim(),signer:$('#sg').value.trim(),cc:$('#ccx').value.trim(),body:$('#bd').value});
  const show=()=>{read();const cc=String(L.cc||'').split('\n').map(x=>x.trim()).filter(Boolean);
   $('#res').innerHTML=`<style>@page{size:A4 portrait;margin:14mm}</style><div class="lp" style="background:#fff;color:#000;font:14px/1.7 Arial,sans-serif;padding:8px">${banner(L.title,'')}${L.issued?'':'<p class="noprint" style="color:#b00;text-align:center"><b>DRAFT – not yet issued</b></p>'}<p style="display:flex;justify-content:space-between"><span>Dispatch No: ${esc(L.ref||'______')}</span><span>Date: ${esc(dmy(L.date))}</span></p>${L.to?`<p dir="auto" style="white-space:pre-wrap">To: ${esc(L.to)}</p>`:''}<p dir="auto"><b>Subject: ${esc(L.subject)}</b></p>${L.reference?`<p dir="auto">Reference: ${esc(L.reference)}</p>`:''}<div dir="auto" style="white-space:pre-wrap;min-height:220px">${esc(L.body)}</div><div style="display:flex;justify-content:flex-end;margin-top:30px;break-inside:avoid"><div style="text-align:center;min-width:200px"><div style="height:70px;display:flex;align-items:flex-end;justify-content:center">${L.signed&&sign?`<img class="sig" src="${esc(sign)}" alt="signature" style="max-height:70px;max-width:200px">`:''}</div><div style="border-top:1.5px solid #000;padding-top:4px"><b>${esc(L.signer)}</b><br>${esc(schoolName())}<br>${esc(S.city||'Rahim Yar Khan')}</div></div></div>${cc.length?`<div dir="auto" style="margin-top:20px;font-size:13px;break-inside:avoid"><b>CC:</b><br>${cc.map((x,i)=>`${i+1}. ${esc(x)}`).join('<br>')}</div>`:''}</div>`};
  const apply=()=>{const t=T[$('#ty').value],p=person||{};
   const data={name:p.name,father:p.father,adm:p.adm,dob:p.dob&&dmy(p.dob),doa:p.doa&&dmy(p.doa),desig:p.desig,class:p.cls?cl(p.cls,p.sec):''};
   L.title=t.title;$('#sj').value=t.subject;$('#bd').value=person?fill(t.body,data):t.body;
   $('#to').value=$('#ty').value==='parent'&&person?p.father||'':'';show()};
  const picks=()=>{const who=T[$('#ty').value].who,q=$('#ps').value.trim().toLowerCase(),c=who==='students'?$('#cls').value:'';
   const found=(lists[who]||[]).filter(p=>(!c||p.cls+'|'+p.sec===c)&&label(who,p).toLowerCase().includes(q));
   $('#pk').innerHTML=found.slice(0,200).map(p=>`<option value="${esc(label(who,p))}" ${p===person?'selected':''}>${esc(label(who,p))}</option>`).join('')||'<option value="">Nobody found</option>'};
  const choose=async()=>{const who=T[$('#ty').value].who;person=null;$('#ps').value='';$('#pl').hidden=!who;$('#cll').hidden=who!=='students';
   if(!who)return;$('#plt').textContent=who==='students'?'Student (from database)':'Staff member (from database)';
   try{const all=await people(who);
    if(who==='students'){const keys=[...new Map(all.map(p=>[p.cls+'|'+p.sec,cl(p.cls,p.sec)])).entries()].sort((a,b)=>String(a[1]).localeCompare(String(b[1]),undefined,{numeric:true}));
     $('#cls').innerHTML='<option value="">All classes</option>'+keys.map(([k,v])=>`<option value="${esc(k)}">${esc(v)}</option>`).join('')}
    picks()}catch(e){fail(e)}};
  if(!locked){
   $('#ty').value=type0;
   $('#ty').onchange=()=>{apply();choose()};
   $('#cls').onchange=picks;$('#ps').oninput=picks;
   $('#pk').onchange=()=>{const who=T[$('#ty').value].who;person=(lists[who]||[]).find(p=>label(who,p)===$('#pk').value)||null;apply()};
   if(!old&&!draft){apply();choose()}
  }
  const keep=()=>{const i=saved.findIndex(x=>x.id===L.id);i<0?saved.push({...L}):saved[i]={...L}};
  m.querySelector('form').oninput=e=>{if(!['ty','ps','pk','cls'].includes(e.target.id))show()};
  m.querySelector('form').onsubmit=async e=>{e.preventDefault();if(locked)return;read();try{await setDoc(ref(L.id),{...L,by:me.name});keep();say('Draft saved')}catch(x){fail(x)}};
  if(!locked)$('#is').onclick=async()=>{
   if(!m.querySelector('form').reportValidity())return;read();
   if(/_{4,}/.test(L.to+L.body+L.reference)&&!await ask('The letter still has blank lines (______). Issue it anyway?'))return;
   if(!await ask(`Issue this letter?${maySign()&&sign?' The signature will be added.':''} It cannot be edited afterwards.`))return;
   const b=$('#is');b.disabled=true;
   try{
    const year=L.date.slice(0,4),done=await runTransaction(db,async tx=>{
     const was=(await tx.get(ref(L.id))).data();if(was?.issued)return was;
     const n=((await tx.get(ref('_dispatch'))).data()?.['y'+year]||0)+1;
     // an older letter that already has a typed number keeps it
     const out={...L,ref:L.ref||[cfg.prefix,String(n).padStart(3,'0'),year].filter(Boolean).join('/'),issued:true,signed:!!(maySign()&&sign),by:me.name};
     if(!L.ref)tx.set(ref('_dispatch'),{['y'+year]:n},{merge:true});tx.set(ref(L.id),out);return out});
    clearCache();Object.assign(L,done);keep();say('Issued: '+L.ref);edit(L);
   }catch(x){b.disabled=false;fail(x)}
  };
  if(locked)$('#cp').onclick=()=>{const {issued,signed,by,...c}=L;edit(null,type0,{...c,id:newId(),ref:'',date:today()})};
  const ready=async()=>{show();const i=$('#res .sig');if(i)await i.decode().catch(()=>{})};
  $('#pr').onclick=async()=>{await ready();print()};
  $('#sh').onclick=async e=>{const b=e.target;await ready();share(b,$('.lp'),L.subject||'Letter',person?.phone)};
  $('#bk').onclick=list;show();
 }
 list();
}
