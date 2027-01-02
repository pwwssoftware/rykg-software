// Term settings for many classes at once: marks-entry dates, date sheet, totals, pass rules
import {doc,getDoc,writeBatch,Timestamp} from "./db.js";

export async function setupBox(before,{db,all,esc,say,fail,done,part}){
 const terms=[...new Set(all.filter(e=>!e.hidden).map(e=>e.name+' | '+e.session))];if(!terms.length)return;
 const D=(await getDoc(doc(db,'groups','setup'))).data()||{on:[],list:[]};
 const box=document.createElement('details');box.className='box noprint';
 box.innerHTML=`<summary>Term settings: marks entry dates, date sheet, total marks</summary><p><select data-term><option value="">Select exam</option>${terms.map(t=>`<option>${esc(t)}</option>`).join('')}</select></p><div></div>`;
 before.before(box);const out=box.querySelector('div');box.open=true;
 const groupSubs=cls=>D.on.includes(cls)?D.list.filter(g=>g.cls===cls&&g.active).flatMap(g=>[...g.comp,...g.el]):[];
 box.querySelector('[data-term]').onchange=ev=>{
  const list=all.filter(e=>e.name+' | '+e.session===ev.target.value&&!e.locked);
  if(!list.length){out.textContent=ev.target.value?'All classes of this exam are locked.':'';return}
  const subs=[...new Set(list.flatMap(e=>[...e.papers.map(p=>p.s),...groupSubs(e.cls)]))];
  const day=t=>t?t.toDate().toLocaleDateString('en-CA',{timeZone:'Asia/Karachi'}):'';
  out.innerHTML=`<p><button type="button" data-all>سب پر ٹک / Tick all</button> <button type="button" data-none>سب کے ٹک ہٹائیں / Untick all</button></p><p>${list.map(e=>`<label style="display:inline-block;margin-right:12px"><input type="checkbox" value="${esc(e.id)}"> ${esc(cl(e.cls,e.sec))} <small>${e.openAt?`(${day(e.openAt)} to ${day(e.closeAt)})`:'(no dates)'}</small></label>`).join('')}</p>
  <p>Blank boxes keep the old values.</p><div class="fgrid"><label>Marks entry from<input type="date" data-from></label><label>Last day<input type="date" data-to></label><label>Pass %<input type="number" data-pass min="0" max="100"></label><label>Fails allowed (0 to 3)<input type="number" data-allow min="0" max="3"></label><label>Lowest % for A+, A, B, C, D<input data-grades placeholder="80,70,60,50,40"></label></div>
  <div style="overflow-x:auto"><table><tr><th>Subject</th><th>Total</th><th>Date</th><th>Time</th></tr>${subs.map(s=>`<tr data-s="${esc(s)}"><td>${esc(s)}</td><td><input type="number" min="1" size="5"></td><td><input type="date"></td><td><input size="12"></td></tr>`).join('')}</table></div><button class="go">Apply to ticked classes</button>`;
  const tick=on=>out.querySelectorAll('input[type=checkbox]').forEach(x=>x.checked=on);
  out.querySelector('[data-all]').onclick=()=>tick(true);out.querySelector('[data-none]').onclick=()=>tick(false);
  out.querySelector('.go').onclick=async()=>{try{
   const ids=[...out.querySelectorAll('input:checked')].map(x=>x.value),v=k=>out.querySelector(`[data-${k}]`).value,from=v('from'),to=v('to');
   if(!ids.length)return say('Tick a class');
   const grades=v('grades').split(',').map(Number);
   if(v('grades')&&!(grades.length===5&&grades.every((x,i)=>x>0&&x<=100&&(!i||x<grades[i-1]))))return say('Give 5 grade limits, highest first, e.g. 80,70,60,50,40');
   if(!from!==!to||from>to)return say('Check both marks entry dates');
   const set=Object.fromEntries([...out.querySelectorAll('[data-s]')].map(tr=>{const [t,d,h]=[...tr.querySelectorAll('input')].map(x=>x.value.trim());return [tr.dataset.s,{...(+t>0?{total:+t}:{}),...(d?{date:d}:{}),...(h?{time:h}:{})}]}));
   if(!await ask(`Apply to ${ids.length} classes? If you changed a total where marks are already entered, check those marks.`))return;
   const b=writeBatch(db);
   for(const e of list.filter(x=>ids.includes(x.id))){
    const have=e.papers.map(p=>p.s),add=[...new Set(groupSubs(e.cls))].filter(s=>!have.includes(s)).map(s=>({s,total:100,date:'',time:''}));
    b.set(doc(db,'exams',e.id),{papers:[...e.papers,...add].map(p=>({...p,...set[p.s]})),
     ...(from?{openAt:Timestamp.fromDate(new Date(from+'T00:00:00+05:00')),closeAt:Timestamp.fromDate(new Date(to+'T23:59:59+05:00'))}:{}),
     ...(v('grades')?{grades}:{}),...(v('pass')!==''?{pass:+v('pass')}:{}),...(v('allow')!==''?{allow:+v('allow')}:{})},{merge:true});
   }
   await b.commit();say('Saved');done();
  }catch(x){fail(x)}};
 };
 if(part){const sel=box.querySelector('[data-term]');sel.value=terms[0];sel.onchange({target:sel});
  sel.parentElement.hidden=true;box.querySelector('summary').textContent=part==='rules'?'Exam rules':'Date sheet and total marks';
  const hide=out.querySelector(part==='rules'?'table':'.fgrid');if(hide)(part==='rules'?hide.parentElement:hide).hidden=true}
}
