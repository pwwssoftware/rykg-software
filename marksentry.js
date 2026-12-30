// Marks entry: A button, auto-save, device draft, Excel import, paste, undo, check before saving
import {doc,setDoc} from "./db.js";

export function marksEntry(b,{db,e,subject,p,id,list,old,me,esc,say,fail}){
 const key='draft_'+me.id+'_'+id,typed=new Set();let server={...old},timer,undo;
 const draft=()=>{try{return JSON.parse(localStorage.getItem(key))||{}}catch{return {}}};
 const val=v=>v==='A'?'A':/^\d+(\.\d+)?$/.test(v)&&+v<=p.total?+v:v===''?'':null;
 const had=draft(),start=s=>String(had[s.adm]??old[s.adm]??'');
 b.innerHTML=`<form novalidate><h3>${esc(`${subject} – ${cl(e.cls,e.sec)} (total ${p.total})`)}</h3>
 <p dir="rtl" style="color:#c00;font-weight:bold">غیر حاضر طالبہ کے لیے A لکھیں یا A کا بٹن دبائیں۔</p><p data-info role="status"></p>
 <p><button type="button" data-sample>Sample Excel sheet</button> <label>Import Excel <input type="file" data-file accept=".xlsx,.xls,.csv"></label></p>
 <details><summary>Paste a column of marks</summary><textarea data-paste rows="5" placeholder="One mark per line, in the same order as the list"></textarea><button type="button" data-fill>Fill from the top</button></details>
 <p><button type="button" data-undo hidden>Undo import / paste</button></p>
 <table>${list.map(s=>`<tr><td>${esc(s.roll)}</td><td>${esc(s.name)}</td><td style="white-space:nowrap"><input data-m size="5" inputmode="decimal" enterkeyhint="next" aria-label="Marks of ${esc(s.name)}" value="${esc(start(s))}"> <button type="button" data-a>A</button></td></tr>`).join('')}</table><button class="go">Check and save</button></form>`;
 const f=b.querySelector('form'),q=x=>f.querySelector(x),boxes=[...f.querySelectorAll('[data-m]')];
 const now=x=>x.value.trim().toUpperCase();
 const diff=()=>list.map((s,i)=>({s,i,v:now(boxes[i]),was:String(server[s.adm]??'')})).filter(x=>x.v!==x.was);
 let status='';
 function paint(){
  boxes.forEach(x=>x.style.background=val(now(x))===null?'#f8b4b4':'');
  const bad=boxes.filter(x=>val(now(x))===null).length,left=boxes.filter(x=>!now(x)).length;
  q('[data-info]').textContent=`Remaining: ${left} of ${list.length}. ${bad?`Wrong entries (red): ${bad}. `:''}${status}`;
  try{const d=diff();d.length?localStorage.setItem(key,JSON.stringify(Object.fromEntries(d.map(x=>[x.s.adm,x.v])))):localStorage.removeItem(key)}catch{}
 }
 async function push(marks){
  status=navigator.onLine?'Saving…':'No internet: kept on this device.';paint();
  try{await setDoc(doc(db,'examMarks',id),{examId:e.id,cls:e.cls,sec:e.sec,subject,marks});server={...marks};status='Saved online.';paint();return true}
  catch(x){status='Not saved online. Your entries are kept on this device.';paint();fail(x);return false}
 }
 // auto-save only new typed marks; changing an already saved mark needs "Check and save"
 function auto(){
  const marks={...server};let n=0;
  diff().forEach(x=>{const v=val(x.v);if(typed.has(x.i)&&old[x.s.adm]===undefined&&v!==null){v===''?delete marks[x.s.adm]:marks[x.s.adm]=v;n++}});
  if(n)push(marks);
 }
 const touch=x=>{typed.add(boxes.indexOf(x));status='';paint();clearTimeout(timer);timer=setTimeout(auto,2000)};
 const next=i=>boxes[i+1]?.focus();
 boxes.forEach((x,i)=>{x.oninput=()=>touch(x);
  x.onkeydown=ev=>{if(ev.key==='Enter'){ev.preventDefault();next(i)}};
  x.onpaste=ev=>{const t=ev.clipboardData.getData('text');if(t.trim().includes('\n')){ev.preventDefault();fill(t,i)}}});
 f.querySelectorAll('[data-a]').forEach((btn,i)=>btn.onclick=()=>{boxes[i].value=now(boxes[i])==='A'?'':'A';touch(boxes[i]);next(i)});
 // imports and pastes are never auto-saved
 function bulk(changes){
  undo=boxes.map(x=>x.value);clearTimeout(timer);
  changes.forEach(([i,v])=>{if(boxes[i]&&v!==''){boxes[i].value=v;typed.delete(i)}});
  q('[data-undo]').hidden=false;status='Check the marks, then press "Check and save".';paint();
 }
 const fill=(t,from)=>bulk(t.replace(/\n+$/,'').split('\n').map((l,n)=>[from+n,l.split('\t').pop().trim().toUpperCase()]));
 q('[data-fill]').onclick=()=>fill(q('[data-paste]').value,0);
 q('[data-undo]').onclick=()=>{boxes.forEach((x,i)=>x.value=undo[i]);typed.clear();q('[data-undo]').hidden=true;status='Undone.';paint()};
 q('[data-sample]').onclick=()=>{const w=XLSX.utils.book_new();XLSX.utils.book_append_sheet(w,XLSX.utils.aoa_to_sheet([['Roll','Admission No','Name','Marks'],...list.map(s=>[s.roll,s.adm,s.name,''])]),'Marks');XLSX.writeFile(w,`marks-${subject}.xlsx`)};
 q('[data-file]').onchange=async ev=>{try{
  const w=XLSX.read(await ev.target.files[0].arrayBuffer()),rows=XLSX.utils.sheet_to_json(w.Sheets[w.SheetNames[0]],{defval:''});ev.target.value='';
  const col=re=>Object.keys(rows[0]||{}).find(k=>re.test(k)),cr=col(/roll/i),ca=col(/adm/i),cm=col(/mark/i);
  if(!cm||(!cr&&!ca))return say('The sheet needs a Marks column and a Roll or Admission No column');
  const missed=[],ch=[];
  rows.forEach((r,n)=>{const a=String(r[ca]??'').trim(),ro=String(r[cr]??'').trim();
   const i=list.findIndex(s=>a?String(s.adm).trim()===a:ro&&String(s.roll).trim()===ro);
   i<0?missed.push(n+2):ch.push([i,String(r[cm]).trim().toUpperCase()])});
  bulk(ch);if(missed.length)await ask('No student found for sheet rows: '+missed.join(', '));
 }catch(x){fail(x)}};
 f.onsubmit=async ev=>{ev.preventDefault();clearTimeout(timer);
  const wrong=boxes.find(x=>val(now(x))===null);if(wrong){wrong.focus();return say(`Enter 0 to ${p.total}, or A, in the red boxes`)}
  const marks={...server};list.forEach((s,i)=>{const v=val(now(boxes[i]));v===''?delete marks[s.adm]:marks[s.adm]=v});
  const changed=list.map((s,i)=>old[s.adm]!==undefined&&String(old[s.adm])!==now(boxes[i])?`Roll ${s.roll}: ${old[s.adm]} → ${now(boxes[i])||'blank'}`:'').filter(Boolean);
  const count=t=>boxes.filter(x=>t(now(x))).length;
  if(!await ask(`Entered: ${count(v=>v)}. Absent: ${count(v=>v==='A')}. Remaining: ${count(v=>!v)}. ${changed.length?'These saved marks will change: '+changed.join('; ')+'. ':''}Save?`))return;
  if(await push(marks)){old=marks;say('Marks saved')}
 };
 const online=()=>{if(!f.isConnected)return removeEventListener('online',online);auto()};
 addEventListener('online',online);
 status=Object.keys(had).length?'Unsaved entries from this device are restored. Press "Check and save".':'';paint();
}
