import {doc,getDoc,getDocs,collection,setDoc,deleteDoc,writeBatch} from "./db.js";
import {today,dmy,newId,idOf} from "./common.js";

// Admin dashboard for the public website (site.html). Everything saved here can be read by anyone.
const TEXT=[['Home page',[['welcome','Welcome message'],['highlights','Academic highlights'],['achievements','School achievements']]],
 ['About the school',[['about','Introduction'],['history','School history'],['vision','Vision (blank = standard text)'],['mission','Mission (blank = standard text)'],['objectives','Educational objectives (blank = standard text)'],['facilities','School facilities'],['standards','Academic standards'],['commitment','Commitment to workers’ children (blank = standard text)']]],
 ['Principal',[['message','Principal’s message']]],
 ['Admissions',[['admission','Admission information'],['eligibility','Eligibility criteria'],['documents','Required documents'],['procedure','Admission procedure']]],
 ['Academics',[['classList','Classes (blank = Nursery to Class IX)'],['subjects','Subjects and programmes'],['calendar','Academic calendar'],['examSystem','Examination system'],['activities','Teaching and learning activities']]]];
const LINE=[['principalName','Principal’s name'],['timings','School timings'],['email','Email'],['whatsapp','WhatsApp mobile number (03…)'],['facebook','Facebook link (https://…)'],['youtube','YouTube link'],['instagram','Instagram link'],['mapQuery','Google Maps location (name or coordinates)'],['n_students','Number of students'],['n_teachers','Number of teachers'],['n_classes','Number of classes'],['n_awards','Number of achievements']];
const CATS=['Notice','Admission','Exam schedule','Holiday','Circular','Event'],ALBUMS=['School activities','Sports','Annual functions','Educational trips','Celebrations','Class activities'];
const grade=p=>p>=80?'A+':p>=70?'A':p>=60?'B':p>=50?'C':p>=40?'D':'F';
const ord=n=>n+(n%100>10&&n%100<14?'th':['th','st','nd','rd'][n%10]||'th');
export function fromExamFile(o){
 if(o?.type!=='backup'||!o.data?.classes)throw new Error('Choose the file made with “Save full backup” in the exam app');
 const D=o.data,set={passPct:40,failLimit:3,minPct:40,failGrade:'F',term:'MID TERM',session:'2026',...D.settings};
 const grades=(D.grades?.length?D.grades:[['A+',80],['A',70],['B',60],['C',50],['D',40],['F',0]].map(([name,from])=>({name,from}))).filter(g=>g.name).sort((a,b)=>b.from-a.from);
 const gradeOf=p=>grades.find(g=>p>=Number(g.from))?.name||set.failGrade,r2=n=>Math.round((n+Number.EPSILON)*100)/100;
 const rows=[];let pending=0;
 const remarkOf=g=>grades.find(x=>x.name===g)?.remark||(D.grades||[]).find(x=>x.name===g)?.remark||REMARK[g]||'';
 D.classes.forEach(c=>{const list=[];
  (c.students||[]).forEach((st,i)=>{
   const subs=(c.subjects||[]).filter(x=>x.name&&(!x.grp||x.grp===st.grp||String(st.grp||'').startsWith(x.grp+' - ')));
   let entered=0,abs=0,fails=0,got=0,max=0;
   const out=subs.map(x=>{const v=st.marks?.[x.id],total=Number(x.total)||0;max+=total;
    if(v!==undefined&&v!==null&&v!==''){entered++;if(v==='A'){abs++;fails++}else{got+=Number(v);if(Number(v)<total*set.passPct/100)fails++}}
    return{s:x.name,total,v:v??'',...mark(v,total,total*set.passPct/100,gradeOf,set.failGrade)}});
   if(!entered)return;if(entered<subs.length||!max){pending++;return}
   const pc=r2(got/max*100),result=abs===subs.length?'Absent':fails>=Number(set.failLimit)||pc<Number(set.minPct)?'Fail':'Pass',n=parseInt(st.roll,10);
   list.push({photo:o.photos?.[st.id]||'',name:st.name||'',father:st.father||'',cls:c.name,roll:String(n>0?n:i+1),subs:out,got,max,pc:String(pc),result,grade:result==='Pass'?gradeOf(pc):result==='Fail'?set.failGrade:'-',pos:'-'})});
  const key=r=>Math.round(r.got/r.max*1e6),top=[...new Set(list.filter(r=>r.result==='Pass').map(key).sort((a,b)=>b-a))];
  const best=Math.max(0,...list.filter(r=>r.result==='Pass').map(r=>r.got/r.max*100));
  list.forEach(r=>{if(r.result==='Pass')r.pos=ord(top.indexOf(key(r))+1);Object.assign(r,{count:(c.students||[]).length,top:best?best.toFixed(2):'',teacher:c.teacher||'',remark:remarkOf(r.grade)})});rows.push(...list)});
 const exam=String(set.term).toLowerCase().replace(/\b[a-z]/g,x=>x.toUpperCase()).trim();
 const head={school:set.school||'',city:set.city||'',address:set.address||'',contact:set.contact||'',email:set.email||'',left:set.leftLogo||'',right:set.rightLogo||''};
 return{exam,session:String(set.session).trim(),rows,pending,head};
}
const REMARK={'A+':'Excellent Performance. Keep it up.',A:'Very Good Performance. Keep it up.',B:'Good Performance. Further improvement is possible.',C:'Satisfactory. Needs more hard work.',D:'Needs improvement. Work harder.',F:'Fail. Needs special attention.'};
// percentage, result and grade of one subject
function mark(v,total,passAt,gradeOf,failGrade){
 if(v==='A')return{p:'-',res:'ABSENT',g:'-'};
 const p=total?+v/total*100:0,pass=+v>=passAt;
 return{p:p.toFixed(2),res:pass?'PASS':'FAIL',g:pass?gradeOf(p):failGrade};
}
// small copy of a student photo for the result card
async function thumb(data){if(!String(data||'').startsWith('data:image/'))return'';
 const img=new Image();img.src=data;await img.decode();const k=Math.min(1,240/Math.max(img.width,img.height)),c=document.createElement('canvas');
 c.width=img.width*k;c.height=img.height*k;const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);x.drawImage(img,0,0,c.width,c.height);return c.toDataURL('image/jpeg',.8)}
// results are filed under a fingerprint of the B-Form number, so the number itself is never put on the website
const digits=v=>String(v||'').replace(/\D/g,'');
const sha=async t=>[...new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(t)))].map(b=>b.toString(16).padStart(2,'0')).join('');
const plain=v=>String(v||'').toLowerCase().replace(/[^\p{L}\p{N}]/gu,'');
const ROMAN={i:1,ii:2,iii:3,iv:4,v:5,vi:6,vii:7,viii:8,ix:9,x:10,xi:11,xii:12};
const klass=v=>String(v||'').toLowerCase().replace(/class|[\s.]/g,'').split('-').map(p=>ROMAN[p]||p).join('');
// finds the B-Form number of each exam app result in the Students tab (name + father name, then class and roll)
export function addBforms(rows,students){
 const all=students.filter(s=>(s.status||'Active')==='Active');
 for(const r of rows){let hit=all.filter(s=>plain(s.name)===plain(r.name)&&plain(s.father)===plain(r.father));
  if(hit.length>1)hit=hit.filter(s=>[s.cls,s.cls+s.sec].some(c=>klass(c)===klass(r.cls)));
  if(hit.length>1)hit=hit.filter(s=>+s.roll===+r.roll);
  r.bform=hit.length===1?hit[0].bform:''}
}
const read=f=>new Promise((ok,no)=>{const r=new FileReader();r.onload=()=>ok(r.result);r.onerror=no;r.readAsDataURL(f)});
async function photo(f){const img=await createImageBitmap(f);let max=1600,q=.82,out;
 do{const k=Math.min(1,max/Math.max(img.width,img.height)),c=document.createElement('canvas');c.width=img.width*k;c.height=img.height*k;const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);x.drawImage(img,0,0,c.width,c.height);out=c.toDataURL('image/jpeg',q);max*=.85;q-=.04}while(out.length>700000);return out}

export async function website(m,{db,S,me,esc,say,fail}){
 const {shareDialog,shareReport}=await import('./share.js');
 m.innerHTML='<div class="box load">Loading…</div>';
 const ref=doc(db,'website','main'),W={published:false,notices:[],gallery:[],results:[],...((await getDoc(ref)).data()||{})};
 const url=new URL('site.html',location.href).href;
 const put=async()=>{await setDoc(ref,{...W,name:S.name,city:S.city??'Rahim Yar Khan',address:S.address||'Hussain Abad Labour Colony, Rahim Yar Khan',phone:S.phone||'068-5953318',logo:S.logo||''})};
 const upload=async data=>{const id='file_'+newId();await setDoc(doc(db,'website',id),{data});return id};
 const drop=id=>id&&deleteDoc(doc(db,'website',id)).catch(()=>{});
 const run=async(btn,job)=>{btn&&(btn.disabled=true);try{const note=await job();say(note||'Saved');draw()}catch(x){fail(x);btn&&(btn.disabled=false)}};
 const opts=a=>a.map(x=>`<option>${esc(x)}</option>`).join('');
 function draw(){
  const open=[...m.querySelectorAll('details[open]')].map(d=>d.id);
  const part=(id,title,body)=>`<details class="box" id="${id}" ${open.includes(id)?'open':''}><summary><b>${title}</b></summary>${body}</details>`;
  m.innerHTML=`<div class="box"><h3>Website dashboard</h3><p>Anyone on the internet can read the website. Do not type private details here.</p><p><a href="${esc(url)}" target="_blank" rel="noopener">Open website</a></p></div>`
  +part('p0','Website shares','<div id="shares">Loading…</div>')
  +part('p1','School information and text',`<form id="tf"><p><label><input type="checkbox" name="published" ${W.published?'checked':''}> Show the website to the public</label></p>
   ${LINE.map(([k,l])=>`<p><label>${l}<br><input name="${k}" value="${esc(W[k]||'')}" style="width:100%"></label></p>`).join('')}
   ${TEXT.map(([g,list])=>`<h4>${g}</h4>${list.map(([k,l])=>`<p><label>${l}<br><textarea name="${k}" rows="4" style="width:100%">${esc(W[k]||'')}</textarea></label></p>`).join('')}`).join('')}<button class="go">Save website</button></form>`)
  +part('p2','Main photo and principal’s photo',[['heroPhoto','Home page photo (school building or activity)'],['principalPhoto','Principal’s photograph']].map(([k,l])=>`<p><label>${l}<br><input type="file" accept="image/*" data-one="${k}"></label> ${W[k]?`<button data-rm="${k}">Remove current photo</button>`:''}</p>`).join(''))
  +part('p3','News and notices',`<form id="nf" class="fgrid"><label>Date<input type="date" name="date" value="${today()}" required></label><label>Type<select name="cat">${opts(CATS)}</select></label><label>Title<input name="title" required maxlength="120"></label><label>Details<textarea name="text" rows="3"></textarea></label><label>PDF file (optional, up to 700 KB)<input type="file" name="pdf" accept="application/pdf"></label><button class="go">Publish notice</button></form>${W.notices.map((n,i)=>`<p><b>${esc(dmy(n.date))} – ${esc(n.title)}</b>${n.pdf?' (PDF)':''} <button data-nd="${i}">Remove</button></p>`).join('')}`)
  +part('p4','Gallery',`<form id="gf" class="fgrid"><label>Album<select name="cat">${opts(ALBUMS)}</select></label><label>Caption<input name="caption" maxlength="120"></label><label>Photos<input type="file" name="files" accept="image/*" multiple required></label><button class="go">Upload</button></form>${W.gallery.map((g,i)=>`<p>${esc(g.cat)} – ${esc(g.caption||'(no caption)')} <button data-gd="${i}">Remove</button></p>`).join('')}`)
  +part('p5','Results on the website',`<p>Only publish after checking marks. A result opens with the student’s B-Form number. Anyone who knows that number can see it. Students with missing marks or no B-Form number in the Students tab are left out.</p><p><label><input type="checkbox" id="wp"> Show student photos on result cards</label><br><small>Anyone who knows the B-Form number will see the photo. Take parents’ permission first.</small></p><p><select id="ex"><option value="">Loading exams…</option></select> <button class="go" id="pub">Publish</button></p><p><label><b>Or import from the separate exam app</b><br>In that app: Share &amp; backup → Save full backup. Then choose the file here.<br><input type="file" id="exf" accept=".json,application/json"></label></p>${W.results.map((r,i)=>`<p><b>${esc(r.exam+' – '+r.session)}</b> (${r.count??r.ids.length} students) <button data-un="${i}">Unpublish</button></p>`).join('')}`)
  +part('p6','Messages and admission inquiries','<button id="iq">Show messages</button><div id="inq"></div>');
  const $=s=>m.querySelector(s);
  const sh=$('#shares'),shb=document.createElement('p');shb.innerHTML='<button class="go">Share website</button>';sh.before(shb);
  shb.firstChild.onclick=()=>shareDialog(db,me.id);
  shareReport(sh,{db,say,fail}).catch(e=>{sh.textContent='The share count could not be loaded. Check the Firebase rules.';console.error(e)});
  $('#tf').onsubmit=e=>{e.preventDefault();const f=e.target;run(f.querySelector('button'),async()=>{W.published=f.published.checked;[...LINE,...TEXT.flatMap(x=>x[1])].forEach(([k])=>W[k]=f.elements[k].value.trim());await put()})};
  m.querySelectorAll('[data-one]').forEach(i=>i.onchange=()=>i.files[0]&&run(i,async()=>{const k=i.dataset.one,old=W[k];W[k]=await upload(await photo(i.files[0]));await put();await drop(old)}));
  m.querySelectorAll('[data-rm]').forEach(b=>b.onclick=()=>run(b,async()=>{const k=b.dataset.rm,old=W[k];W[k]='';await put();await drop(old)}));
  $('#nf').onsubmit=e=>{e.preventDefault();const f=e.target,pdf=f.elements.pdf.files[0];if(pdf&&pdf.size>700000)return say('The PDF is larger than 700 KB');
   run(f.querySelector('button'),async()=>{const n={date:f.elements.date.value,cat:f.elements.cat.value,title:f.elements.title.value.trim(),text:f.elements.text.value.trim()};if(pdf)n.pdf=await upload(await read(pdf));
    W.notices=[n,...W.notices].sort((a,b)=>b.date.localeCompare(a.date));const old=W.notices.splice(60);await put();await Promise.all(old.map(x=>drop(x.pdf)))})};
  $('#gf').onsubmit=e=>{e.preventDefault();const f=e.target;run(f.querySelector('button'),async()=>{for(const file of f.elements.files.files){if(W.gallery.length>=150)break;W.gallery.unshift({id:await upload(await photo(file)),cat:f.elements.cat.value,caption:f.elements.caption.value.trim()});await put()}})};
  m.querySelectorAll('[data-nd]').forEach(b=>b.onclick=async()=>{if(!await ask('Remove this notice?',{danger:true}))return;run(b,async()=>{const[n]=W.notices.splice(+b.dataset.nd,1);await put();await drop(n.pdf)})});
  m.querySelectorAll('[data-gd]').forEach(b=>b.onclick=async()=>{if(!await ask('Remove this photo?',{danger:true}))return;run(b,async()=>{const[g]=W.gallery.splice(+b.dataset.gd,1);await put();await drop(g.id)})});
  m.querySelectorAll('[data-un]').forEach(b=>b.onclick=async()=>{if(!await ask('Remove this result from the website?',{danger:true}))return;run(b,async()=>{const r=W.results[+b.dataset.un];await erase(await idsOf(r));W.results.splice(+b.dataset.un,1);await put();await drop(r.head);await drop(r.index)})});
  $('#iq').onclick=()=>inbox($('#inq')).catch(fail);
  $('#exf').onchange=e=>importFile(e.target).catch(fail);
  exams($('#ex'),$('#pub')).catch(fail);
 }
 async function erase(ids){for(let i=0;i<ids.length;i+=100){const b=writeBatch(db);ids.slice(i,i+100).forEach(id=>b.delete(doc(db,'publicResults',id)));await b.commit()}}
 async function exams(sel,btn){
  const all=(await getDocs(collection(db,'exams'))).docs.map(examData);
  const keys=[...new Set(all.filter(e=>!e.hidden).map(e=>e.session+'|'+e.name))];
  sel.innerHTML='<option value="">Select exam</option>'+keys.map(k=>`<option value="${esc(k)}">${esc(k.split('|').reverse().join(' – '))}</option>`).join('');
  btn.onclick=async()=>{const k=sel.value;if(!k)return say('Select an exam');if(!await ask('Publish this result on the public website?'))return;
   run(btn,async()=>{const[session,exam]=k.split('|'),docs=[],classes=[],skipped=[];
    // classes 9 to 12: each student sits only the subjects of the group chosen for him or her
    const G=(await getDoc(doc(db,'groups','setup'))).data();
    for(const e of all.filter(e=>!e.hidden&&e.session===session&&e.name===exam)){
     const many=(S.classes.find(c=>c.name===e.cls)?.sections||'').split(',').filter(x=>x.trim()).length>1,label=many?`${e.cls} ${e.sec}`:e.cls;
     const on=G?.on.includes(e.cls),ids=new Map();
     const map=on?(await getDoc(doc(db,'groups',encodeURIComponent('choice_'+e.cls+'_'+e.sec)))).data()?.map||{}:{};
     const list=(await getDocs(collection(db,'students'))).docs.map(d=>{const s=d.data();ids.set(s,d.id);return s}).filter(s=>s.cls===e.cls&&s.sec===e.sec&&(s.status||'Active')==='Active');
     const marks={};(await getDocs(collection(db,'examMarks'))).docs.map(d=>d.data()).filter(x=>x.examId===e.id).forEach(x=>marks[x.subject]=x.marks);
     const rows=[];
     let noGroup=0,noMarks=0,noRoll=0;
     list.forEach(s=>{const g=on?G.list.find(x=>x.id===map[ids.get(s)]?.g):null;if(on&&!g){noGroup++;return}
      const own=g?e.papers.filter(p=>[...g.comp,...g.el].some(x=>subName(x)===subName(p.s))):e.papers;
      let got=0,max=0,failed=0,missing=false;const subs=own.map(p=>{const v=marks[p.s]?.[s.adm];if(v===undefined||v==='')missing=true;const n=v==='A'?0:+v||0;got+=n;max+=p.total;if(n/p.total*100<e.pass)failed++;return{s:p.s,total:p.total,v:v??'',...mark(v,p.total,p.total*e.pass/100,grade,'F')}});
      if(missing||!max){noMarks++;return}if(!String(s.roll||'').trim()){noRoll++;return}
      const pc=got/max*100,pass=failed<=e.allow&&pc>=e.pass;
      rows.push({group:g?.id||'',adm:s.adm,bform:s.bform,count:list.length,teacher:e.incharge||'',name:s.name,father:s.father||'',cls:label,roll:String(s.roll).trim(),subs,got,max,pc:pc.toFixed(2),result:pass?'Pass':'Fail',grade:pass?grade(pc):'F',pos:'-'})});
     // positions and top marks are separate for each group
     for(const k of new Set(rows.map(r=>r.group))){const same=rows.filter(r=>r.group===k),passed=same.filter(r=>r.result==='Pass');
      const top=[...new Set(passed.map(r=>r.got))].sort((a,b)=>b-a),best=top.length?passed.find(r=>r.got===top[0]).pc:'';
      same.forEach(r=>{delete r.group;r.top=best;r.remark=REMARK[r.grade]||'';if(r.result==='Pass')r.pos=ord(top.indexOf(r.got)+1);docs.push(r)})}
     const why=[noGroup&&`${noGroup} without a subject group`,noMarks&&`${noMarks} with missing marks`,noRoll&&`${noRoll} without a roll number`].filter(Boolean);
     if(why.length)skipped.push(`${label}: ${why.join(', ')}`);
     if(rows.length)classes.push(label)}
    const left=skipped.length?` Not included – ${skipped.join('; ')}.`:'';
    if(!docs.length)throw new Error('Nothing to publish.'+left);
    const note=await publish(session,exam,docs,classes,{school:S.name,city:S.city||'',address:S.address||'Labour Colony, Hussain Abad, Rahim Yar Khan',contact:S.phone||'0685953318',email:W.email||'',left:S.logo||'',right:S.logo2||''});
    if(left)alert((note||'Published.')+left);
    return note})};
 }
 // the list of published records is kept in a document only the admin can read
 const idsOf=async r=>r.ids||((await getDoc(doc(db,'website',r.index))).data()?.ids)||[];
 async function publish(session,exam,rows,classes,head){
  const docs=new Map(),seen=new Map(),noB=[];
  for(const r of rows){const n=digits(r.bform);if(n.length!==13){noB.push(r.name);continue}
   const id=idOf([session,exam,await sha(n)].join('_'));seen.set(id,(seen.get(id)||0)+1);docs.set(id,r)}
  let shared=0;seen.forEach((n,id)=>{if(n>1){shared+=n;docs.delete(id)}});
  if(!docs.size)throw new Error('Nothing to publish: no matching student has a 13 digit B-Form number in the Students tab');
  const old=W.results.find(r=>r.exam===exam&&r.session===session);if(old)await erase(await idsOf(old));
  const headId=await upload(JSON.stringify(head)),index='idx_'+newId();
  await setDoc(doc(db,'website',index),{ids:[...docs.keys()]});
  // photos go on the website only when the admin ticks the box
  const pics=m.querySelector('#wp').checked;
  for(const[,r]of docs){let p='';if(pics)try{p=await thumb(r.photo||(r.adm&&(await getDoc(doc(db,'studentPhotos',idOf(r.adm)))).data()?.data))}catch(x){console.error(x)}
   delete r.adm;delete r.photo;delete r.bform;if(p)r.photo=p}
  const list=[...docs];for(let i=0;i<list.length;i+=40){const b=writeBatch(db);list.slice(i,i+40).forEach(([id,r])=>b.set(doc(db,'publicResults',id),r));await b.commit()}
  W.results=[{exam,session,count:list.length,index,head:headId},...W.results.filter(r=>r!==old)];await put();await drop(old?.head);await drop(old?.index);
  if(noB.length||shared)return`Published ${list.length}. Left out: ${noB.length} without a matching 13 digit B-Form${noB.length?' ('+noB.slice(0,5).join(', ')+(noB.length>5?', …':'')+')':''}, ${shared} sharing a B-Form number.`;
 }
 async function importFile(input){
  const file=input.files[0];if(!file)return;input.value='';
  const x=fromExamFile(JSON.parse(await file.text()));
  if(!x.rows.length)return say('No student has complete marks in this file');
  const classes=[...new Set(x.rows.map(r=>r.cls))],replaces=W.results.some(r=>r.exam===x.exam&&r.session===x.session);
  if(!await ask(`Publish ${x.exam} – ${x.session}: ${x.rows.length} students, classes ${classes.join(', ')}.${x.pending?` ${x.pending} student(s) with missing marks are left out.`:''}${replaces?' This REPLACES the published result of the same name.':''}`))return;
  run(input,async()=>{
   addBforms(x.rows,(await getDocs(collection(db,'students'))).docs.map(d=>d.data()));
   return publish(x.session,x.exam,x.rows,classes,{...x.head,city:S.city||x.head.city})});
 }
 async function inbox(out){
  const list=(await getDocs(collection(db,'inquiries'))).docs.map(d=>({id:d.id,...d.data()})).sort((a,b)=>String(b.at).localeCompare(String(a.at)));
  out.innerHTML=list.map(x=>`<p><b>${esc(x.type==='admission'?'Admission':'Message')}</b> – ${esc(dmy(String(x.at).slice(0,10)))}<br>${esc(x.name)} · ${esc(x.phone)}${x.child?` · Child: ${esc(x.child)}`:''}${x.class?` · Class: ${esc(x.class)}`:''}<br>${esc(x.message)}<br><button data-q="${esc(x.id)}">Delete</button></p>`).join('')||'<p>No messages yet.</p>';
  out.querySelectorAll('[data-q]').forEach(b=>b.onclick=async()=>{if(!await ask('Delete this message?',{danger:true}))return;try{await deleteDoc(doc(db,'inquiries',b.dataset.q));b.parentElement.remove()}catch(x){fail(x)}});
 }
 draw();
}
