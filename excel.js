// Excel proformas: date sheet for many classes, and one marks sheet per class (all subjects)
import {doc,getDoc,getDocs,collection,query,where,writeBatch} from "./db.js";

import {parseGrid,clsKey} from "./headsheet.js";

const txt=v=>String(v??'').trim();
function tools(box,label,download,upload,fail){
 const d=document.createElement('p');d.className='noprint';
 d.innerHTML=`<b>${label}:</b> <button type="button">Download Excel</button> <label>Upload filled file <input type="file" accept=".xlsx,.xls"></label>`;
 box.prepend(d);
 d.querySelector('button').onclick=()=>download().catch(fail);
 d.querySelector('input').onchange=async ev=>{try{const w=XLSX.read(await ev.target.files[0].arrayBuffer(),{cellDates:true});ev.target.value='';await upload(w)}catch(x){fail(x)}};
}
const rowsOf=w=>XLSX.utils.sheet_to_json(w.Sheets[w.SheetNames[0]],{defval:''});
const save=(rows,info,name)=>{const w=XLSX.utils.book_new();XLSX.utils.book_append_sheet(w,XLSX.utils.aoa_to_sheet(rows),'Sheet');XLSX.utils.book_append_sheet(w,XLSX.utils.aoa_to_sheet([['id',info]]),'Info');XLSX.writeFile(w,name)};
const infoOf=w=>txt(w.Sheets.Info?.B1?.v);
// Excel date, 2027-03-15 or 15.03.2027
function isoDate(v){
 if(v instanceof Date)return new Date(+v+432e5).toISOString().slice(0,10);
 const s=txt(v);if(!s)return '';
 let m=s.match(/^(\d{1,2})[./-](\d{1,2})[./-](\d{4})$/);const r=m?`${m[3]}-${m[2].padStart(2,'0')}-${m[1].padStart(2,'0')}`:s;
 return /^\d{4}-\d\d-\d\d$/.test(r)&&!isNaN(new Date(r))?r:null;
}

export function dateTools(box,{db,term,list,groupSubs,say,fail,done}){
 const h=document.createElement('p');h.innerHTML='<b>Head office date sheet:</b> <input type="file" accept=".xlsx,.xls">';box.prepend(h);
 h.querySelector('input').onchange=async ev=>{try{
  const w=XLSX.read(await ev.target.files[0].arrayBuffer(),{cellDates:true});ev.target.value='';
  const {out,twice}=parseGrid(XLSX.utils.sheet_to_json(w.Sheets[w.SheetNames[0]],{header:1,defval:''}),isoDate);
  const next=[],notes=[];
  for(const e of list){const found=out[clsKey(e.cls)],name=cl(e.cls,e.sec);if(!found){notes.push(`${name}: no column in the file`);continue}
   const grouped=groupSubs(e.cls),papers=e.papers.map(p=>({...p,...(found[p.s]?{date:found[p.s]}:{})})),skipped=[];
   for(const [s,date] of Object.entries(found)){if(papers.some(p=>p.s===s))continue;
    if(s!=='Ethics'&&(!grouped.length||grouped.includes(s)))papers.push({s,total:100,date,time:''});else skipped.push(s)}
   const extra=papers.filter(p=>!found[p.s]).map(p=>p.s);
   if(skipped.length)notes.push(`${name} not added: ${skipped.join(', ')}`);
   if(extra.length)notes.push(`${name} has no date: ${extra.join(', ')}`);
   next.push([e,papers])}
  if(!next.length)return say('No class in the file matches this exam');
  if(!await ask(`Put these dates into ${next.length} classes? ${twice.length?'Two dates for: '+twice.join(', ')+'. ':''}${notes.join('; ')}`))return;
  const b=writeBatch(db);next.forEach(([e,papers])=>b.set(doc(db,'exams',e.id),{papers},{merge:true}));await b.commit();say('Saved');done();
 }catch(x){fail(x)}};
 const subs=e=>[...new Set([...e.papers.map(p=>p.s),...groupSubs(e.cls)])];
 tools(box,'Date sheet and total marks',async()=>save([['Class','Section','Subject','Date (dd.mm.yyyy)','Time','Total'],...list.flatMap(e=>subs(e).map(s=>{const p=e.papers.find(x=>x.s===s)||{total:100};return [e.cls,e.sec,s,p.date||'',p.time||'',p.total]}))],term,'datesheet.xlsx'),
 async w=>{
  if(infoOf(w)&&infoOf(w)!==term)return say('This file belongs to another exam: '+infoOf(w));
  const next=new Map(),bad=[];
  rowsOf(w).forEach((r,i)=>{const col=re=>r[Object.keys(r).find(k=>re.test(k))];
   const e=list.find(x=>x.cls===txt(col(/^class/i))&&x.sec===txt(col(/^section/i))),s=txt(col(/^subject/i)),date=isoDate(col(/^date/i)),time=txt(col(/^time/i)),total=txt(col(/^total/i));
   if(!e||!subs(e).includes(s)||date===null||(total&&!(+total>0)))return bad.push(i+2);
   const papers=next.get(e)||e.papers.map(p=>({...p}));let p=papers.find(x=>x.s===s);if(!p)papers.push(p={s,total:100,date:'',time:''});
   if(date)p.date=date;if(time)p.time=time;if(total)p.total=+total;next.set(e,papers)});
  if(bad.length)return ask('Nothing was saved. Correct these Excel rows (class, subject, date or total): '+bad.join(', '));
  if(!next.size||!await ask(`Update the date sheet of ${next.size} classes?`))return;
  const b=writeBatch(db);next.forEach((papers,e)=>b.set(doc(db,'exams',e.id),{papers},{merge:true}));await b.commit();say('Saved');done();
 },fail);
}

export function marksTools(box,{db,e,roster,ids,say,fail}){
 async function load(){
  const list=await roster(e),G=(await getDoc(doc(db,'groups','setup'))).data(),on=G?.on.includes(e.cls);
  const map=on?(await getDoc(doc(db,'groups',encodeURIComponent('choice_'+e.cls+'_'+e.sec)))).data()?.map||{}:{};
  const takes=(s,sub)=>{const g=on&&G.list.find(x=>x.id===map[ids[e.cls+'|'+e.sec].get(s)]?.g);return !g||[...g.comp,...g.el].includes(sub)};
  const snap=await getDocs(query(collection(db,'examMarks'),where('examId','==',e.id),where('cls','==',e.cls),where('sec','==',e.sec)));
  const old={};snap.forEach(d=>old[d.data().subject]=d.data().marks);
  return {list,takes,old};
 }
 tools(box,'Whole class marks',async()=>{const {list,takes,old}=await load();
  save([['Roll','Admission No','Name',...e.papers.map(p=>p.s)],...list.map(s=>[s.roll,s.adm,s.name,...e.papers.map(p=>takes(s,p.s)?old[p.s]?.[s.adm]??'':'—')])],e.id,`marks-${e.cls}-${e.sec}.xlsx`)},
 async w=>{
  if(infoOf(w)!==e.id)return say('Upload the file downloaded for this exam and class');
  const {list,takes,old}=await load(),next={},bad=[],changed=[];let count=0;
  rowsOf(w).forEach(r=>{const adm=txt(r['Admission No']),s=list.find(x=>adm?txt(x.adm)===adm:txt(x.roll)===txt(r.Roll));
   if(!s)return bad.push(`Unknown student: ${r.Name}`);
   e.papers.forEach(p=>{const v=txt(r[p.s]).toUpperCase(),was=old[p.s]?.[s.adm];
    if(v===''||v==='—'||v==='-'||!takes(s,p.s))return;
    if(v!=='A'&&!(/^\d+(\.\d+)?$/.test(v)&&+v<=p.total))return bad.push(`Roll ${s.roll} ${p.s}: ${v}`);
    if(was!==undefined&&String(was)===v)return;
    if(was!==undefined)changed.push(`Roll ${s.roll} ${p.s}: ${was} → ${v}`);
    (next[p.s]??={...old[p.s]})[s.adm]=v==='A'?'A':+v;count++})});
  if(bad.length)return ask('Nothing was saved. Correct these in Excel: '+bad.join('; '));
  if(!count)return say('No new marks in the file');
  if(!await ask(`${count} marks in ${Object.keys(next).length} subjects. ${changed.length?'These saved marks will change: '+changed.join('; ')+'. ':''}Save?`))return;
  const b=writeBatch(db);for(const [subject,marks] of Object.entries(next))b.set(doc(db,'examMarks',e.id+'_'+encodeURIComponent(subject).replace(/\./g,'%2E')),{examId:e.id,cls:e.cls,sec:e.sec,subject,marks});
  await b.commit();say('Marks saved');
 },fail);
}
