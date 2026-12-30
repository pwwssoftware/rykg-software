// One class, one subject: several tests together, student by student
import {getDocs,collection,query,where} from "./db.js";

export async function classSummary(box,{db,cls,sec,subject,tests,esc,say,fail}){
 tests=tests.filter(t=>t.cls===cls&&t.sec===sec&&t.subject===subject).sort((a,b)=>a.date.localeCompare(b.date));
 if(!tests.length){box.textContent='No tests for this class and subject yet.';return}
 const phone={};
 try{(await getDocs(query(collection(db,'students'),where('cls','==',cls),where('sec','==',sec)))).forEach(d=>{const s=d.data(),p=String(s.phone||'').replace(/\D/g,'').replace(/^0092|^92|^0/,'');if(/^3\d{9}$/.test(p))phone[s.adm]='92'+p})}catch(x){fail(x)}
 const title=`${subject} test summary, ${window.cl(cls,sec)}`,day=d=>d.split('-').reverse().join('.');
 box.innerHTML=`<div class="noprint"><p>${tests.map((t,i)=>`<label style="display:inline-block;margin-right:12px"><input type="checkbox" value="${i}" checked> ${day(t.date)} (${esc(t.type)}, ${t.total})</label>`).join('')}</p></div><div data-out></div>`;
 const out=box.querySelector('[data-out]');
 function draw(){
  const pick=[...box.querySelectorAll('input:checked')].map(x=>tests[x.value]),S={};
  pick.forEach((t,i)=>Object.entries(t.marks).forEach(([adm,x])=>{const s=S[adm]??={adm,r:x.r,n:x.n,m:[],got:0,max:0};s.m[i]=x.m;s.max+=t.total;if(x.m!=='A')s.got+=x.m}));
  const rows=Object.values(S).sort((a,b)=>String(a.r).localeCompare(String(b.r),undefined,{numeric:true}));
  const ranks=[...new Set(rows.map(s=>s.pc=s.got/s.max*100))].sort((a,b)=>b-a);rows.forEach(s=>s.pos=ranks.indexOf(s.pc)+1);
  const head=['Roll','Name',...pick.map(t=>`${day(t.date)} (${t.total})`),'Total','%','Position'];
  const data=rows.map(s=>[s.r,s.n,...pick.map((t,i)=>s.m[i]??'-'),`${s.got}/${s.max}`,s.pc.toFixed(1),s.pos]);
  const msg=s=>`${schoolName()}\n${title}\nName: ${s.n} (Roll ${s.r})\n${pick.map((t,i)=>`${day(t.date)}: ${s.m[i]==='A'?'Absent':(s.m[i]??'-')+'/'+t.total}`).join('\n')}\nTotal: ${s.got}/${s.max} (${s.pc.toFixed(1)}%)`;
  const weak=rows.filter(s=>s.pc<40).map(s=>`${s.n} (${s.r})`);
  out.innerHTML=!pick.length?'<p>Tick at least one test.</p>':`${banner(title)}<div style="overflow-x:auto"><table><tr>${head.map(h=>`<th>${esc(h)}</th>`).join('')}<th class="noprint">Send to parent</th></tr>${data.map((r,i)=>`<tr>${r.map(v=>`<td>${esc(v)}</td>`).join('')}<td class="noprint">${phone[rows[i].adm]?`<a target="_blank" rel="noopener" href="https://wa.me/${phone[rows[i].adm]}?text=${encodeURIComponent(msg(rows[i]))}">WhatsApp</a>`:'No number'}</td></tr>`).join('')}</table></div>
  <p><b>Below 40%:</b> ${weak.length?esc(weak.join(', ')):'None'}</p><p class="noprint"><button data-pr>Print / PDF</button> <button data-xl>Export Excel</button></p>`;
  if(!pick.length)return;
  out.querySelector('[data-pr]').onclick=()=>print();
  out.querySelector('[data-xl]').onclick=()=>{const w=XLSX.utils.book_new();XLSX.utils.book_append_sheet(w,XLSX.utils.aoa_to_sheet([head,...data]),'Summary');XLSX.writeFile(w,'test-summary.xlsx')};
 }
 box.querySelectorAll('input').forEach(x=>x.onchange=draw);draw();
}
