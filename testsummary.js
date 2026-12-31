// One class, one subject: several tests together, student by student
import {getDocs,collection,query,where} from "./db.js";

export async function classSummary(box,{db,cls,sec,subject,tests,esc,say,fail}){
 tests=tests.filter(t=>t.cls===cls&&t.sec===sec&&(!subject||t.subject===subject)).sort((a,b)=>a.date.localeCompare(b.date));
 if(!tests.length){box.textContent='No tests yet.';return}
 const phone={},gone=new Set();
 try{(await getDocs(query(collection(db,'students'),where('cls','==',cls),where('sec','==',sec)))).forEach(d=>{const s=d.data();if((s.status||'Active')!=='Active')gone.add(String(s.adm));const p=String(s.phone||'').replace(/\D/g,'').replace(/^0092|^92|^0/,'');if(/^3\d{9}$/.test(p))phone[s.adm]='92'+p})}catch(x){fail(x)}
 const name=`${subject||'All subjects'} test summary, ${window.cl(cls,sec)}`,day=d=>d.split('-').reverse().join('.');
 box.innerHTML=`<div class="noprint"><p><button data-p="week">This week</button> <button data-p="month">This month</button> <button data-p="all">All tests</button> <label>From <input type="date" data-from></label> <label>To <input type="date" data-to></label> <label>Show <select data-view><option value="each">Every test</option><option value="sum">Combined</option></select></label></p><p>${tests.map((t,i)=>`<label style="display:inline-block;margin-right:12px"><input type="checkbox" value="${i}" checked> ${day(t.date)} ${esc(t.subject)} (${esc(t.type)}, ${t.total})</label>`).join('')}</p></div><div data-out></div>`;
 const out=box.querySelector('[data-out]');
 function draw(){
  const pick=[...box.querySelectorAll('input:checked')].map(x=>tests[x.value]),S={},each=box.querySelector('[data-view]').value==='each';
  const title=name+(pick.length?`, ${day(pick[0].date)} to ${day(pick.at(-1).date)} (${pick.length} tests)`:'');
  // combined: one column per subject; otherwise one column per test
  const cols=each?pick.map((t,i)=>({h:`${day(t.date)} ${t.subject} (${t.total})`,html:`${esc(t.subject)}<br>${day(t.date).slice(0,5)}<br>/${t.total}`,i:[i]})):[...new Set(pick.map(t=>t.subject))].map(j=>({h:j,i:pick.map((t,i)=>t.subject===j?i:-1).filter(i=>i>=0)}));
  const cell=(s,c)=>{const have=c.i.filter(i=>s.m[i]!==undefined);if(!have.length)return '-';if(have.every(i=>s.m[i]==='A'))return 'A';
   const got=have.reduce((a,i)=>a+(s.m[i]==='A'?0:s.m[i]),0);return each?got:`${got}/${have.reduce((a,i)=>a+pick[i].total,0)}`};
  pick.forEach((t,i)=>Object.entries(t.marks).forEach(([adm,x])=>{if(gone.has(adm))return;const s=S[adm]??={adm,r:x.r,n:x.n,m:[],got:0,max:0};s.m[i]=x.m;s.max+=t.total;if(x.m!=='A')s.got+=x.m}));
  const rows=Object.values(S).sort((a,b)=>String(a.r).localeCompare(String(b.r),undefined,{numeric:true}));
  const ranks=[...new Set(rows.map(s=>s.pc=s.got/s.max*100))].sort((a,b)=>b-a);rows.forEach(s=>s.pos=ranks.indexOf(s.pc)+1);
  const head=['Roll','Name',...cols.map(c=>c.h),'Total','Overall %','Position'];
  const headHtml=['Roll','Name',...cols.map(c=>c.html||esc(c.h)),'Total','Overall<br>%','Posi-<br>tion'];
  // smaller print when there are many tests, so all columns stay on the sheet
  const n=cols.length,size=n>30?6:n>22?7:n>14?8:n>8?10:12;
  const data=rows.map(s=>[s.r,s.n,...cols.map(c=>cell(s,c)),`${s.got}/${s.max}`,s.pc.toFixed(1),s.pos]);
  const msg=s=>`${schoolName()}\n${title}\nName: ${s.n} (Roll ${s.r})\n${cols.map(c=>{const v=cell(s,c);return `${c.h}: ${v==='A'?'Absent':v}`}).join('\n')}\nTotal: ${s.got}/${s.max} (${s.pc.toFixed(1)}%)`;
  const weak=rows.filter(s=>s.pc<40).map(s=>`${s.n} (${s.r})`);
  out.innerHTML=!pick.length?'<p>Tick at least one test.</p>':`<style>@media print{@page{size:A4 landscape;margin:6mm}.tsw{overflow:visible!important}.tsw table{width:100%!important;min-width:0!important;font-size:${size}px!important}.tsw th,.tsw td{padding:2px!important;white-space:normal!important;border:1px solid #000!important;text-align:center}.tsw td:nth-child(2){text-align:left}.tsw tr{break-inside:avoid}}</style>${banner(title)}<div class="tsw" style="overflow-x:auto"><table><thead><tr>${headHtml.map(h=>`<th>${h}</th>`).join('')}<th class="noprint">Send to parent</th></tr></thead>${data.map((r,i)=>`<tr>${r.map(v=>`<td>${esc(v)}</td>`).join('')}<td class="noprint">${phone[rows[i].adm]?`<a target="_blank" rel="noopener" href="https://wa.me/${phone[rows[i].adm]}?text=${encodeURIComponent(msg(rows[i]))}">WhatsApp</a>`:'No number'}</td></tr>`).join('')}</table></div>
  <p><b>Below 40%:</b> ${weak.length?esc(weak.join(', ')):'None'}</p><p class="noprint"><button data-pr>Print / PDF</button> <button data-xl>Export Excel</button></p>`;
  if(!pick.length)return;
  out.querySelector('[data-pr]').onclick=()=>print();
  out.querySelector('[data-xl]').onclick=()=>{const w=XLSX.utils.book_new();XLSX.utils.book_append_sheet(w,XLSX.utils.aoa_to_sheet([head,...data]),'Summary');XLSX.writeFile(w,'test-summary.xlsx')};
 }
 const ticks=[...box.querySelectorAll('input[type=checkbox]')],q=k=>box.querySelector(k),iso=d=>d.toLocaleDateString('en-CA');
 function range(){const a=q('[data-from]').value,b=q('[data-to]').value;ticks.forEach(x=>{const d=tests[x.value].date;x.checked=(!a||d>=a)&&(!b||d<=b)});draw()}
 box.querySelectorAll('[data-p]').forEach(btn=>btn.onclick=()=>{const d=new Date(),p=btn.dataset.p;
  if(p==='week')d.setDate(d.getDate()-(d.getDay()+6)%7);if(p==='month')d.setDate(1);
  q('[data-from]').value=p==='all'?'':iso(d);q('[data-to]').value=p==='all'?'':iso(new Date());range()});
 q('[data-from]').onchange=q('[data-to]').onchange=range;
 ticks.forEach(x=>x.onchange=draw);q('[data-view]').onchange=draw;draw();
}
