// Website sharing: share buttons, tagged links, and the separate count in "webshares"
import {collection,addDoc,getDocs,query,where,orderBy,limit,serverTimestamp,Timestamp} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import {browserId} from "./visits.js";

const VIA={wa:'WhatsApp',fb:'Facebook',copy:'Copy link'},MAX=5000;
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>`&#${c.charCodeAt(0)};`);
const get=k=>{try{return localStorage.getItem(k)}catch{return null}};
const put=(k,v)=>{try{localStorage.setItem(k,v)}catch{}};
// counting must never disturb the website or the app
const save=(db,kind,via,by)=>addDoc(collection(db,'webshares'),{kind,via,by,dev:browserId(),at:serverTimestamp()}).catch(()=>{});

export function shareLink(via,by=''){
 const u=new URL('site.html',location.href);u.search='';u.hash='';
 u.searchParams.set('r',via);if(by)u.searchParams.set('by',by);
 return u.href;
}

// on the public website: count a visit that came through a shared link
export function arrival(db){
 const u=new URL(location.href),via=u.searchParams.get('r'),by=(u.searchParams.get('by')||'').slice(0,128);
 if(!VIA[via])return;
 const key='shv_'+via+'_'+by;let seen=false;
 try{seen=!!sessionStorage.getItem(key);sessionStorage.setItem(key,'1')}catch{}
 // a staff member opening his or her own link is not counted
 if(!seen&&!(by&&get('myshare')===by))save(db,'visit',via,by);
 // clean the address bar, so that copying it later is not counted as this share
 u.searchParams.delete('r');u.searchParams.delete('by');history.replaceState(null,'',u.href);
}

export function shareDialog(db,by=''){
 if(by)put('myshare',by);
 const d=document.createElement('dialog');d.className='ask';
 d.style.cssText='border:0;border-radius:14px;padding:20px;max-width:340px;width:90%';
 const text='Workers Welfare Higher Secondary School (Girls), Rahim Yar Khan';
 const href={wa:'https://wa.me/?text='+encodeURIComponent(text+'\n'+shareLink('wa',by)),fb:'https://www.facebook.com/sharer/sharer.php?u='+encodeURIComponent(shareLink('fb',by))};
 const css='display:block;width:100%;box-sizing:border-box;margin:8px 0;padding:12px;border:1px solid #8888;border-radius:10px;text-align:center;font:600 15px sans-serif;text-decoration:none;color:inherit;background:transparent;cursor:pointer';
 d.innerHTML=`<p><b>Share website</b></p>${['wa','fb'].map(v=>`<a data-v="${v}" href="${esc(href[v])}" target="_blank" rel="noopener" style="${css}">${VIA[v]}</a>`).join('')}<button type="button" data-v="copy" style="${css}">${VIA.copy}</button><p role="status"></p><button type="button" data-x style="${css}">Close</button>`;
 document.body.append(d);d.showModal();
 d.addEventListener('close',()=>d.remove());
 d.addEventListener('click',async e=>{
  if(e.target.closest('[data-x]'))return d.close();
  const b=e.target.closest('[data-v]');if(!b||e.defaultPrevented)return;
  const v=b.dataset.v,out=d.querySelector('[role=status]');
  if(v==='copy'){const url=shareLink('copy',by);
   try{await navigator.clipboard.writeText(url);out.textContent='Link copied.'}
   catch{out.innerHTML=`Copy this link:<input readonly value="${esc(url)}" style="width:100%">`;out.querySelector('input').select()}}
  // wait, so that a share blocked by the admin is not counted
  setTimeout(()=>{if(!e.defaultPrevented)save(db,'share',v,by)},0);
 });
}

// admin report inside the Website dashboard
export async function shareReport(box,{db,say,fail}){
 let days=7;
 const users=new Map((await getDocs(collection(db,'users')).catch(()=>({docs:[]}))).docs.map(d=>[d.id,d.data().name]));
 const who=id=>id?users.get(id)||'Unknown staff code':'Public website / no staff';
 const time=d=>d?d.toLocaleString('en-GB'):'';
 const table=(head,rows)=>`<div style="overflow-x:auto"><table><tr>${head.map(h=>`<th>${h}</th>`).join('')}</tr>${rows.map(r=>`<tr>${r.map(v=>`<td>${esc(v)}</td>`).join('')}</tr>`).join('')}</table></div>`;
 const nums=l=>{const v=l.filter(r=>r.kind==='visit');return[l.length-v.length,v.length,new Set(v.map(r=>r.dev)).size]};
 const HEAD=['Share button used','Visits from links','Different browsers'];
 async function load(){
  box.textContent='Loading…';
  const from=new Date();from.setHours(0,0,0,0);from.setDate(from.getDate()-(days-1));
  const rows=(await getDocs(query(collection(db,'webshares'),...(days?[where('at','>=',Timestamp.fromDate(from))]:[]),orderBy('at','desc'),limit(MAX)))).docs.map(d=>{const r=d.data();return{...r,when:r.at?.toDate?.()}});
  const staff=[...new Set(rows.map(r=>r.by))].map(id=>[who(id),...nums(rows.filter(r=>r.by===id))]).sort((a,b)=>b[2]-a[2]);
  box.innerHTML=`<p><label>Period <select>${[[1,'Today'],[7,'Last 7 days'],[30,'Last 30 days'],[0,'All time']].map(([v,t])=>`<option value="${v}" ${v===days?'selected':''}>${t}</option>`).join('')}</select></label> <button data-a="again">Refresh</button> <button data-a="xl">Export Excel</button></p>
  ${rows.length===MAX?`<p>Only the newest ${MAX} records are counted.</p>`:''}
  <h4>Total</h4>${table(HEAD,[nums(rows)])}
  <h4>By method</h4>${table(['Method',...HEAD],Object.entries(VIA).map(([k,n])=>[n,...nums(rows.filter(r=>r.via===k))]))}
  <h4>By staff member</h4>${table(['Name',...HEAD],staff)}`;
  box.querySelector('select').onchange=e=>{days=+e.target.value;load().catch(fail)};
  box.querySelector('[data-a=again]').onclick=()=>load().catch(fail);
  box.querySelector('[data-a=xl]').onclick=()=>{if(!rows.length)return say('No records');const wb=XLSX.utils.book_new();
   XLSX.utils.book_append_sheet(wb,XLSX.utils.aoa_to_sheet([['Name',...HEAD],...staff]),'By staff');
   XLSX.utils.book_append_sheet(wb,XLSX.utils.aoa_to_sheet([['Time','Name','What','Method','Browser code'],...rows.map(r=>[time(r.when),who(r.by),r.kind==='visit'?'Visit':'Share',VIA[r.via]||r.via,r.dev])]),'All records');
   XLSX.writeFile(wb,'website-shares.xlsx')};
 }
 await load();
}
