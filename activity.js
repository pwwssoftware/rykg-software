// Admin view of logins, logouts, visits and unknown visitors
import {collection,getDocs,query,where,orderBy,limit,writeBatch,Timestamp} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

const MAX=3000;
const NAMES={login:'Logged in',logout:'Logged out',visit:'Opened app (already logged in)',failed:'Wrong password / login failed',guest:'Opened login page (not logged in)',site:'Visited public website'};
const OUTSIDE=['failed','guest','site'];

export async function activity(m,{db,esc,say,fail}){
 let days=1,rows=[];
 const ref=collection(db,'activity');
 const users=new Map((await getDocs(collection(db,'users'))).docs.map(d=>[d.id,d.data()]));
 // the name comes from the Users list, not from the record itself
 const name=r=>r.uid?users.get(r.uid)?.name||'Deleted user':r.type==='failed'?`Tried ID: ${r.name||'-'}`:'Unknown visitor';
 const time=d=>d?d.toLocaleString('en-GB',{day:'2-digit',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit'}):'';
 const table=(head,body)=>`<div style="overflow-x:auto"><table><tr>${head.map(h=>`<th>${h}</th>`).join('')}</tr>${body.map(r=>`<tr>${r.map(v=>`<td>${esc(v)}</td>`).join('')}</tr>`).join('')}</table></div>`;

 async function load(){
  m.innerHTML='<div class="box load">Loading…</div>';
  const from=new Date();from.setHours(0,0,0,0);from.setDate(from.getDate()-(days-1));
  const snap=await getDocs(query(ref,where('at','>=',Timestamp.fromDate(from)),orderBy('at','desc'),limit(MAX)));
  rows=snap.docs.map(d=>{const r=d.data();return{...r,when:r.at?.toDate?.()}});
  draw();
 }
 function draw(){
  const count=(l,t)=>l.filter(r=>r.type===t).length;
  const group=(list,key)=>[...list.reduce((o,r)=>o.set(key(r),[...(o.get(key(r))||[]),r]),new Map()).values()];
  const staff=group(rows.filter(r=>r.uid),r=>r.uid).map(l=>[name(l[0]),count(l,'login'),count(l,'logout'),count(l,'login')+count(l,'visit'),time(l[0].when),l[0].device]);
  const outside=group(rows.filter(r=>!r.uid&&OUTSIDE.includes(r.type)),r=>r.dev).map(l=>[l[0].dev,l[0].device,count(l,'site'),count(l,'guest'),count(l,'failed'),time(l[0].when)]);
  const detail=rows.slice(0,500).map(r=>[time(r.when),name(r),NAMES[r.type]||r.type,r.device,r.dev]);
  m.innerHTML=`<div class="box noprint"><h3>Activity log</h3><p><label>Period <select id="days">${[[1,'Today'],[7,'Last 7 days'],[30,'Last 30 days'],[90,'Last 90 days']].map(([v,t])=>`<option value="${v}" ${v===days?'selected':''}>${t}</option>`).join('')}</select></label> <button id="again">Refresh</button> <button id="xl">Export Excel</button> <button id="old" class="go danger">Delete records older than 90 days</button></p>
  <p>Logins: <b>${count(rows,'login')}</b> &nbsp; Logouts: <b>${count(rows,'logout')}</b> &nbsp; Failed logins: <b>${count(rows,'failed')}</b> &nbsp; Unknown browsers: <b>${outside.length}</b></p>${rows.length===MAX?`<p>Only the newest ${MAX} records are counted. Choose a shorter period.</p>`:''}</div>
  <div class="box"><h3>Staff users</h3>${table(['Name','Logins','Logouts','Visits','Last seen','Device'],staff)}</div>
  <div class="box"><h3>Unknown visitors (not logged in)</h3><p>A staff member before logging in can also appear here. The same browser code in the full list shows who it was.</p>${table(['Browser code','Device','Website visits','Login page','Failed logins','Last seen'],outside)}</div>
  <div class="box"><h3>Full list (newest first)</h3>${table(['Time','Who','What','Device','Browser code'],detail)}</div>`;
  const $=s=>m.querySelector(s);
  $('#days').onchange=e=>{days=+e.target.value;load().catch(fail)};
  $('#again').onclick=()=>load().catch(fail);
  $('#xl').onclick=()=>{const wb=XLSX.utils.book_new();XLSX.utils.book_append_sheet(wb,XLSX.utils.aoa_to_sheet([['Time','Who','What','Device','Browser code'],...rows.map(r=>[time(r.when),name(r),NAMES[r.type]||r.type,r.device,r.dev])]),'Activity');XLSX.writeFile(wb,'activity-log.xlsx')};
  $('#old').onclick=async()=>{try{
   if(!await ask('Delete all activity records older than 90 days?',{danger:true}))return;
   const before=Timestamp.fromDate(new Date(Date.now()-90*864e5));let n=0;
   for(;;){const docs=(await getDocs(query(ref,where('at','<',before),limit(400)))).docs;if(!docs.length)break;
    const b=writeBatch(db);docs.forEach(d=>b.delete(d.ref));await b.commit();n+=docs.length}
   say(`${n} old records deleted`)}catch(x){fail(x)}};
 }
 await load();
}
