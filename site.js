import {initializeApp} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import {getFirestore,doc,getDoc,setDoc} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
const config={apiKey:"AIzaSyDyr-o-_tPbBDW16tiVE8CBhRXZwyvcibA",authDomain:"softwarryk.firebaseapp.com",projectId:"softwarryk",storageBucket:"softwarryk.firebasestorage.app",messagingSenderId:"1090740832791",appId:"1:1090740832791:web:d8005539680cb15e2c2a52"};
const db=getFirestore(guard(initializeApp(config)));
once(db,'site');
arrival(db);
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>`&#${c.charCodeAt(0)};`);
const dmy=v=>String(v||'').split('-').reverse().join('.');
const lines=v=>String(v||'').split('\n').map(x=>x.trim()).filter(Boolean);
const enc=a=>encodeURIComponent(a).replace(/\./g,'%2E');
import guard from "./appcheck.js";
import admissionBlock from "./admission.js";
import {once} from "./visits.js";
import {arrival,shareDialog} from "./share.js";
let W={};
const files=new Map();
const file=id=>{if(!files.has(id))files.set(id,getDoc(doc(db,'website',id)).then(d=>d.data()?.data||'').catch(()=>{files.delete(id);return''}));return files.get(id)};
const DEF={vision:'An educated, confident and responsible young woman in every home of our workers’ community.',
 mission:'To give the children of industrial workers quality education with discipline, confidence and good character.',
 objectives:'Academic excellence\nDiscipline\nConfidence\nCharacter building',
 commitment:'Our first duty is to the children of industrial workers: free education for workers’ children, and affordable fees for private students.'};
const t=k=>W[k]||DEF[k]||'';

const PAGES=[['home','Home'],['School',[['about','About us'],['principal','Principal’s message'],['academics','Academics'],['gallery','Gallery']]],['admissions','Admissions'],['results','Results'],['news','News'],['contact','Contact']];
const sec=(title,body,sub='')=>`<section><div class="wrap"><h2>${esc(title)}</h2>${sub?`<p class="sub">${esc(sub)}</p>`:''}${body}</div></section>`;
const card=(title,text)=>text?`<article class="card"><h3>${esc(title)}</h3><div class="pre">${esc(text)}</div></article>`:'';
const cards=list=>`<div class="grid">${list.join('')}</div>`;
const none=t=>`<p>${esc(t)}</p>`;
const notice=n=>`<article class="card"><span class="date">${esc(dmy(n.date))} · ${esc(n.cat||'Notice')}</span><h3>${esc(n.title)}</h3><div class="pre">${esc(n.text)}</div>${n.pdf?`<p><button class="btn line" data-pdf="${esc(n.pdf)}" data-name="${esc(n.title)}">Download PDF</button></p>`:''}</article>`;
const shots=list=>`<div class="shots">${list.map(g=>`<button data-img="${esc(g.id)}" data-cap="${esc(g.caption||g.cat)}" aria-label="Open photo: ${esc(g.caption||g.cat)}"><img alt="${esc(g.caption||g.cat)}"></button>`).join('')}</div>`;
const principal=(short)=>{const msg=W.message||'';if(!msg&&!W.principalPhoto)return'';
 return sec('Principal’s message',`<div class="person">${W.principalPhoto?`<img data-src="${esc(W.principalPhoto)}" alt="Principal">`:''}<div><div class="pre">${esc(short&&msg.length>400?msg.slice(0,400)+'…':msg)}</div>${W.principalName?`<p><b>${esc(W.principalName)}</b><br>Principal</p>`:''}${short?'<p><a href="#principal">Read full message</a></p>':''}</div></div>`)};
const form=(title,fields,type)=>`<form class="card" data-form="${type}"><h3>${title}</h3>${fields.map(([k,l,kind,req])=>`<label>${l}${kind==='area'?`<textarea name="${k}" rows="4" maxlength="1500" ${req?'required':''}></textarea>`:`<input name="${k}" type="${kind}" maxlength="120" ${req?'required':''}>`}</label>`).join('')}<button class="btn">Send</button><p role="status"></p></form>`;

const views={
 home(){const stats=[['students','Students'],['teachers','Teachers'],['classes','Classes'],['awards','Achievements']].filter(([k])=>W['n_'+k]);
  return `<div class="hero" ${W.heroPhoto?`data-bg="${esc(W.heroPhoto)}"`:''}><div class="wrap"><div class="tags"><span>Free Education for Workers’ Children</span><span>Affordable Fees for Private Students</span></div>
  <h1>${esc(W.name)}</h1><p>${esc(W.welcome||'Welcome. We educate girls with discipline, confidence and strong character.')}</p>
  <div class="acts"><a class="btn gold" href="#admissions">Admissions</a><a class="btn line" href="#results">Results</a><a class="btn line" href="#gallery">Gallery</a><a class="btn line" href="#contact">Contact</a><button class="btn line" data-share>Share website</button></div></div></div>
  ${W.notices?.length?sec('Latest news & announcements',cards(W.notices.slice(0,3).map(notice))+'<p><a href="#news">All notices</a></p>'):''}
  ${principal(true)}
  ${sec('About our school',`<div class="pre">${esc(W.about||t('commitment'))}</div><p><a href="#about">More about us</a></p>`)}
  ${stats.length?`<section class="stats"><div class="wrap"><div class="grid">${stats.map(([k,l])=>`<div><b>${esc(W['n_'+k])}</b>${l}</div>`).join('')}</div></div></section>`:''}
  ${W.highlights||W.achievements?sec('Highlights & achievements',cards([card('Academic highlights',W.highlights),card('School achievements',W.achievements)])):''}
  ${W.gallery?.length?sec('Photo gallery',shots(W.gallery.slice(0,6))+'<p><a href="#gallery">See all photos</a></p>'):''}`},
 about:()=>sec('About our school',`<div class="pre">${esc(W.about||t('commitment'))}</div>`+cards([card('History',W.history),card('Vision',t('vision')),card('Mission',t('mission')),card('Educational objectives',t('objectives')),card('Facilities',W.facilities),card('Academic standards',W.standards),card('Our commitment to workers’ children',t('commitment'))])),
 principal:()=>principal(false)||sec('Principal’s message',none('The message will be published soon.')),
 academics:()=>sec('Academics',cards([card('Classes',W.classList||'Nursery to Class IX'),card('Subjects and programmes',W.subjects),card('Academic calendar',W.calendar),card('Examination system',W.examSystem),card('Teaching and learning activities',W.activities),card('School timings',W.timings)]),'Nursery to Class IX'),
 admissions:()=>admissionBlock+sec('Admissions: KG to Class IX',cards([card('Admission information',W.admission||'Please contact the school office for admission details.'),card('Eligibility',W.eligibility),card('Required documents',W.documents),card('Admission procedure',W.procedure)])
  +(W.notices||[]).filter(n=>n.cat==='Admission').map(notice).join(''))
  +sec('Online admission inquiry',form('Send an inquiry',[['name','Parent / guardian name','text',1],['phone','Mobile number','tel',1],['child','Child’s name','text',0],['class','Class wanted','text',1],['message','Message','area',0]],'admission')),
 news:()=>sec('Notice board',`<div class="chips noprint">${['All',...new Set((W.notices||[]).map(n=>n.cat||'Notice'))].map((c,i)=>`<button data-cat="${esc(c)}" class="${i?'':'on'}">${esc(c)}</button>`).join('')}</div><div class="grid" id="list">${(W.notices||[]).map(notice).join('')||none('No notices yet.')}</div>`),
 gallery:()=>sec('Gallery',W.gallery?.length?`<div class="chips">${['All',...new Set(W.gallery.map(g=>g.cat))].map((c,i)=>`<button data-gcat="${esc(c)}" class="${i?'':'on'}">${esc(c)}</button>`).join('')}</div><div id="list">${shots(W.gallery)}</div>`:none('Photos will be added soon.')),
 results(){const R=W.results||[];return sec('Results portal',R.length?`<form class="card noprint" id="rf"><label>Examination and session<select name="x">${R.map((r,i)=>`<option value="${i}">${esc(r.exam+' – '+r.session)}</option>`).join('')}</select></label><label>Student’s B-Form or father’s CNIC number<input name="r" inputmode="numeric" maxlength="15" placeholder="31303-1234567-8" autocomplete="off" required></label><button class="btn">Show result</button></form><div id="res" role="status"></div>`:none('No result has been published yet.'))},
 contact(){const q=encodeURIComponent(W.mapQuery||`${W.name}, ${W.address}`);return sec('Contact us',cards([card('Address',W.address),`<article class="card"><h3>Phone</h3><a href="tel:${esc(String(W.phone).replace(/[^\d+]/g,''))}">${esc(W.phone)}</a></article>`,W.email?`<article class="card"><h3>Email</h3><a href="mailto:${esc(W.email)}">${esc(W.email)}</a></article>`:'',card('School timings',W.timings)]))
  +sec('Send us a message',form('Contact form',[['name','Your name','text',1],['phone','Mobile number','tel',1],['message','Message','area',1]],'contact'))
  +sec('Find us',`<iframe title="School location on Google Maps" loading="lazy" src="https://www.google.com/maps?q=${q}&output=embed"></iframe>`)},
 search(term){const q=term.toLowerCase(),hit=s=>String(s).toLowerCase().includes(q);
  const texts=[['about','About us',[t('commitment'),W.about,W.history,W.facilities,t('vision'),t('mission')]],['principal','Principal’s message',[W.message,W.principalName]],['academics','Academics',[W.subjects,W.calendar,W.examSystem,W.activities,W.classList]],['admissions','Admissions',[W.admission,W.eligibility,W.documents,W.procedure]],['contact','Contact',[W.address,W.phone,W.email,W.timings]]].filter(([,n,v])=>hit(n)||v.some(x=>x&&hit(x)));
  const found=(W.notices||[]).filter(n=>hit(n.title+' '+n.text+' '+n.cat));
  return sec(`Search: ${term}`,(texts.length?`<ul>${texts.map(([p,n])=>`<li><a href="#${p}">${n}</a></li>`).join('')}</ul>`:'')+cards(found.map(notice))+(texts.length||found.length?'':none('Nothing found.')))}
};

function chrome(){
 const logo=W.logo?.startsWith('data:image/')?W.logo:'./icon-192.png';
 const li=([id,n])=>Array.isArray(n)?`<li><button class="drop" aria-haspopup="true" aria-expanded="false">${id} ▾</button><ul>${n.map(li).join('')}</ul></li>`:`<li><a href="#${id}" data-p="${id}">${n}</a></li>`;
 $('#top').innerHTML=`<div class="wrap bar"><a class="brand" href="#home"><img src="${esc(logo)}" alt="School logo"><span>${esc(W.name.split(',')[0].trim())}<small style="display:block;font:600 12px Inter,system-ui,sans-serif;color:#8a6d0f">${esc(W.city??'Rahim Yar Khan')}</small></span></a><form id="sf" role="search"><input id="find" type="search" placeholder="Search…" aria-label="Search the website"></form><button id="ham" aria-label="Menu" aria-expanded="false">☰</button><nav aria-label="Main"><ul>${PAGES.map(li).join('')}</ul></nav></div>`;
 const social=[['facebook','Facebook'],['youtube','YouTube'],['instagram','Instagram']].filter(([k])=>/^https:\/\//.test(W[k]||''));
 $('#foot').innerHTML=`<div class="wrap"><div class="grid"><div><h3>${esc(W.name)}</h3><p>${esc(W.address)}<br>Phone: ${esc(W.phone)}${W.email?'<br>'+esc(W.email):''}</p></div><div><h3>Quick links</h3><a href="#admissions">Admissions</a><a href="#results">Results</a><a href="#news">Notice board</a><a href="#gallery">Gallery</a></div><div><h3>Important pages</h3><a href="#about">About us</a><a href="#principal">Principal’s message</a><a href="#academics">Academics</a><a href="#contact">Contact</a></div>${social.length?`<div><h3>Follow us</h3>${social.map(([k,n])=>`<a href="${esc(W[k])}" target="_blank" rel="noopener">${n}</a>`).join('')}</div>`:''}</div><p class="noprint"><button class="btn line" data-share>Share website</button></p><small>© ${new Date().getFullYear()} ${esc(W.name)}. Website designed and developed by Ahmed Fraz.</small></div>`;
 let n=String(W.whatsapp||'').replace(/\D/g,'').replace(/^00/,'').replace(/^0/,'92');
 if(n.length>=11){$('#wa').href='https://wa.me/'+n;$('#wa').hidden=false}
 $('#ham').onclick=()=>$('#ham').setAttribute('aria-expanded',$('nav').classList.toggle('open'));
 $$('.drop').forEach(b=>b.onclick=()=>b.setAttribute('aria-expanded',b.parentElement.classList.toggle('open')));
 $('#sf').onsubmit=e=>{e.preventDefault();const v=$('#find').value.trim();if(v)location.hash='search='+encodeURIComponent(v)};
}

async function lazy(){
 for(const i of $$('img[data-src]'))file(i.dataset.src).then(d=>{if(d.startsWith('data:image/'))i.src=d});
 for(const b of $$('[data-img]'))file(b.dataset.img).then(d=>{if(d.startsWith('data:image/'))b.firstChild.src=d});
 const h=$('[data-bg]');if(h){const d=await file(h.dataset.bg);if(d.startsWith('data:image/'))h.style.backgroundImage=`linear-gradient(90deg,#0b1f4dee,#0b1f4d88),url("${d}")`}
}

function show(){
 let [page,arg]=location.hash.slice(1).split('=');if(page==='main')return;
 if(!views[page])page='home';
 let term='';try{term=decodeURIComponent(arg||'')}catch{}
 $('#main').innerHTML=views[page](term);
 $$('nav a').forEach(a=>a.classList.toggle('on',a.dataset.p===page));
 $('nav').classList.remove('open');$$('nav li').forEach(l=>l.classList.remove('open'));$('#ham').setAttribute('aria-expanded','false');
 document.activeElement?.blur();scrollTo(0,0);lazy();
 if(page==='results'&&$('#rf'))results($('#rf'));
}

function resultCard(x,r,h){
 const logo=v=>v?.startsWith('data:image/')?`<img src="${esc(v)}" alt="">`:'<span></span>';
 const title=(x.exam+(/exam/i.test(x.exam)?'':' Examination')+' - Session '+x.session).toUpperCase();
 const low=(v,bad)=>bad?`<u><b>${esc(v)}</b></u>`:esc(v);
 const contact=[h.contact&&'Contact: '+h.contact,h.email&&'Email: '+h.email].filter(Boolean).map(esc).join(' &nbsp; ');
 const row=(a,b,c,d)=>`<tr><th>${a}</th>${c?`<td>${esc(b)}</td><th>${c}</th><td>${esc(d)}</td>`:`<td colspan="3">${esc(b)}</td>`}</tr>`;
 return `<div class="result"><div class="rhead">${logo(h.left||W.logo)}<div><b>${esc((h.school||W.name).toUpperCase())}</b>${[h.city||(/rahim yar khan/i.test(h.address||'')?'':'Rahim Yar Khan'),h.address].filter(Boolean).map(v=>`<div>${esc(v)}</div>`).join('')}<div>${contact}</div><strong>${esc(title)}</strong></div>${logo(h.right)}</div>
 <table class="info">${r.photo?.startsWith('data:image/')?`<tr><th>STUDENT’S NAME:</th><td colspan="2">${esc(r.name)}</td><td rowspan="2" class="face"><img src="${esc(r.photo)}" alt="Student photo"></td></tr><tr><th>FATHER’S NAME:</th><td colspan="2">${esc(r.father)}</td></tr>`:row('STUDENT’S NAME:',r.name)+row('FATHER’S NAME:',r.father)}${row('ROLL NO.:',r.roll,'CLASS:',r.cls)}${row('POSITION IN CLASS:',r.pos,'FIRST POSITION HOLDER PERCENTAGE:',r.top?r.top+'%':'-')}${row('NO. OF STUDENTS IN CLASS:',r.count??'-','CLASS TEACHER:',r.teacher||'-')}</table>
 <table class="marks"><tr><th colspan="7">PROGRESS IN SUBJECTS</th></tr><tr><th>Sr. No.</th><th>Subjects</th><th>Total Marks</th><th>Obtaining Marks</th><th>Subject Percentage</th><th>Subject Result</th><th>Subject Grade</th></tr>
 ${r.subs.map((s,i)=>{const bad=s.res==='FAIL'||s.res==='ABSENT';return`<tr><td>${i+1}</td><td>${esc(s.s)}</td><td>${esc(s.total)}</td><td>${low(s.v,bad)}</td><td>${low(s.p&&s.p!=='-'?s.p+'%':'-',bad)}</td><td>${low(s.res||'-',bad)}</td><td>${esc(s.g||'-')}</td></tr>`}).join('')}
 <tr class="all"><td colspan="2">Over All Result Status</td><td>${esc(r.max)}</td><td>${esc(r.got)}</td><td>${esc(r.pc)}%</td><td>${low(r.result,r.result!=='Pass')}</td><td>${esc(r.grade)}</td></tr>
 <tr class="all"><td colspan="2">Teacher’s Remarks</td><td colspan="5">${esc(r.remark||'')}</td></tr></table></div>`;
}

function results(f){
 f.onsubmit=async e=>{e.preventDefault();const x=W.results[f.x.value],out=$('#res');out.innerHTML='<p>Searching…</p>';
  const n=f.r.value.replace(/\D/g,'');if(n.length!==13){out.innerHTML='<p>Enter the 13 digit B-Form or CNIC number.</p>';return}
  try{const id=[...new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(n)))].map(b=>b.toString(16).padStart(2,'0')).join('');
   const r=(await getDoc(doc(db,'publicResults',enc([x.session,x.exam,id].join('_'))))).data();
   if(!r){out.innerHTML='<p>No result found. Check the examination and number.</p>';return}
   let h={};try{h=JSON.parse(await file(x.head))||{}}catch{}
   out.innerHTML=(r.many||[r]).map(v=>resultCard(x,v,h)).join('')+`<p class="noprint"><button class="btn" id="pr">Print / Save as PDF</button></p>`;
   $('#pr').onclick=()=>print();
  }catch(x){console.error(x);out.innerHTML='<p>The result could not be loaded. Please try again later.</p>'}};
}

document.addEventListener('submit',async e=>{const f=e.target.closest('[data-form]');if(!f)return;e.preventDefault();
 const out=f.querySelector('[role=status]'),b=f.querySelector('button'),data=Object.fromEntries([...new FormData(f)].map(([k,v])=>[k,String(v).trim()]));
 b.disabled=true;out.textContent='Sending…';
 try{await setDoc(doc(db,'inquiries',Date.now().toString(36)+Math.random().toString(36).slice(2,8)),{...data,type:f.dataset.form,at:new Date().toISOString()});f.reset();out.textContent='Thank you. Your message has been sent.'}
 catch(x){console.error(x);out.textContent=`Sorry, the message was not sent. Please call ${W.phone}.`}
 b.disabled=false});

let album=[],at=0;
const view=async()=>{const b=album[at],d=await file(b.dataset.img);$('#box img').src=d;$('#box img').alt=b.dataset.cap;$('#box figcaption').textContent=b.dataset.cap};
const step=n=>{at=(at+n+album.length)%album.length;view()};
document.addEventListener('click',async e=>{
 if(e.target.closest('[data-share]'))return shareDialog(db);
 const g=e.target.closest('[data-img]');if(g){album=$$('[data-img]');at=album.indexOf(g);await view();$('#box').showModal();return}
 const p=e.target.closest('[data-pdf]');if(p){p.disabled=true;const d=await file(p.dataset.pdf);p.disabled=false;
  if(!d.startsWith('data:application/pdf')){p.textContent='File not available';return}
  const a=document.createElement('a');a.href=d;a.download=p.dataset.name.replace(/[^\p{L}\p{N} ]/gu,'').trim()+'.pdf';a.click();return}
 const c=e.target.closest('[data-cat],[data-gcat]');if(c){const gal=c.dataset.gcat!==undefined,v=gal?c.dataset.gcat:c.dataset.cat;
  [...c.parentElement.children].forEach(x=>x.classList.toggle('on',x===c));
  $('#list').innerHTML=gal?shots(W.gallery.filter(g=>v==='All'||g.cat===v)):W.notices.filter(n=>v==='All'||(n.cat||'Notice')===v).map(notice).join('');lazy()}
});
$('#boxx').onclick=()=>$('#box').close();$('#boxp').onclick=()=>step(-1);$('#boxn').onclick=()=>step(1);
$('#box').onkeydown=e=>{if(e.key==='ArrowLeft')step(-1);if(e.key==='ArrowRight')step(1)};

try{
 W=(await getDoc(doc(db,'website','main'))).data();
 if(!W?.published)throw new Error('closed');
 document.title=W.name;chrome();addEventListener('hashchange',show);show();
}catch(e){console.error(e);$('#main').innerHTML='<section><div class="wrap"><h2>Website not available</h2><p>Please try again later. School phone: 068-5953318</p></div></section>'}
$('#loader').hidden=true;
