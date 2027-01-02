// Import the head office date sheet: classes across the top, one row per date
import {doc,getDoc,getDocs,collection,query,where,writeBatch} from "./db.js";
import {SUBJECTS} from "./tests.js";
const norm=s=>String(s).toLowerCase().replace(/[^a-z0-9]/g,'');
const ALIAS={english:'Eng',eng:'Eng',urdu:'Urdu',maths:'Math',math:'Math',science:'G. Sci',gscience:'G. Sci',compscience:'Comp.',compsci:'Comp.',heco:'H.Eco',nazraquran:'N.Q',tquran:'T.Q',gk:'G.K',healthphysicaledu:'Health & Physical Edu.',physics:'Phy',phy:'Phy',chemistry:'Che',biology:'Bio',bio:'Bio',pakstudies:'P.S',eco:'Eco.',civics:'Civics',civis:'Civics',sociology:'Sociology',stats:'Statistics',education:'Education',libsciecne:'Lib. Science',libscience:'Lib. Science',agri:'Agri',geohistory:'Geo & Hist.'};

// one cell of the sheet -> the subjects it holds (practicals are only listed on the date sheet)
export function subjects(cell){
 if(/practical/i.test(cell))return[];
 let t=cell.replace(/geo\.?\s*\/\s*history/i,'geohistory').replace(/(islami?y?at(\s*\([ce]\))?)\s*\/\s*ethics/i,'$1');
 return t.split('/').map(x=>x.trim()).filter(x=>norm(x)).map(x=>{const m=/^islami?y?at\s*(\(([ce])\))?/i.exec(x);
  return m?(m[2]?`Isl (${m[2].toUpperCase()})`:'Isl'):ALIAS[norm(x)]||x});
}

export function parse(rows,classNames,toDate){
 const h=rows.findIndex(r=>r.some(v=>norm(v)==='date')&&r.some(v=>norm(v)==='day'));
 if(h<0)throw new Error('The sheet needs a row with the headings Date and Day');
 const head=rows[h],d=head.findIndex(v=>norm(v)==='date'),dy=head.findIndex(v=>norm(v)==='day');
 const key=v=>norm(v)==='x'?'10':norm(v)==='ix'?'9':norm(v);
 const cols=head.map((v,i)=>({i,cls:classNames.find(n=>norm(n)===key(v)),label:v})).filter(c=>c.i!==d&&c.i!==dy&&String(c.label??'').trim());
 const out={},unknown=cols.filter(c=>!c.cls).map(c=>c.label);
 for(const r of rows.slice(h+1)){if(!r[d])continue;const date=toDate(r[d]);
  for(const c of cols){if(!c.cls)continue;const p=String(r[c.i]??'').replace(/\s*\n\s*/g,' ').trim();if(!norm(p))continue;
   (out[c.cls]??=[]).push({date,day:String(r[dy]??'').trim(),p})}}
 return{classes:out,unknown};
}

// head office spellings -> our subject names
const SKIP='-';
// what a sheet name means: a remembered answer, else one of our subjects; null = ask the user
export function meaning(s,saved,known){
 const k=norm(s);if(Object.hasOwn(saved,k))return saved[k];
 const hit=known.find(n=>norm(n)===k)||known.find(n=>subName(n)===subName(s));if(hit)return hit;
 if(s==='Isl'||k==='islamicstudies'||k==='islamicstudy')return known.find(n=>norm(n)==='isl')||'Isl';
 if(k==='sstudies'||k==='socialstudies'||k==='sst')return known.find(n=>norm(n)==='sst')||null;
 return null;
}

export function importBox(out,{db,S,all,k,esc,say,fail,addClasses,done}){
 const[name,session]=k.split(' | ');
 out.innerHTML=`<div class="xf-card"><p><label>Paper time (same for all) <input data-time placeholder="e.g. 9:00 AM"></label></p><p><label>Head office date sheet (Excel) <input type="file" data-file accept=".xlsx,.xls"></label></p></div><div data-pre></div>`;
 const pre=out.querySelector('[data-pre]');
 out.querySelector('[data-file]').onchange=async ev=>{try{
  const file=ev.target.files[0];if(!file)return;
  const wb=XLSX.read(await file.arrayBuffer()),rows=XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]],{header:1,defval:''});
  const x=parse(rows,S.classes.map(c=>c.name),v=>{if(typeof v==='number')return XLSX.SSF.format('yyyy-mm-dd',v);
   const m=/^(\d{1,2})[-\/.](\d{1,2})[-\/.](\d{4})$/.exec(String(v).trim());return m?`${m[3]}-${m[2].padStart(2,'0')}-${m[1].padStart(2,'0')}`:String(v)});
  const found=Object.keys(x.classes);if(!found.length)throw new Error('No class column was recognised');
  // names are remembered in groups/subjectNames (the exam branch may write there)
  const namesRef=doc(db,'groups','subjectNames'),saved=(await getDoc(namesRef)).data()?.names||{};
  const known=[...new Set([...all.flatMap(e=>e.papers.map(p=>p.s)),...SUBJECTS])];
  const onSheet=[...new Map(found.flatMap(c=>x.classes[c].flatMap(r=>subjects(r.p))).map(s=>[norm(s),s])).values()];
  const options=[...new Set([...known,'SST','S.Studies','Isl'])];
  const pickRow=s=>{const v=meaning(s,saved,known),o=(val,text)=>`<option value="${esc(val)}" ${v===val?'selected':''}>${esc(text)}</option>`;
   return `<tr><td>${esc(s)}${v===null?' <b style="color:#b3261e">New name</b>':''}</td><td><select data-name="${norm(s)}">${o('','— Choose subject —')}${options.map(n=>o(n,n)).join('')}${options.includes(s)?'':o(s,'New subject: '+s)}${o(SKIP,'Not a subject, skip')}</select></td></tr>`};
  const isNew=s=>meaning(s,saved,known)===null;onSheet.sort((a,b)=>isNew(b)-isNew(a));
  pre.innerHTML=`<div class="xf-card"><b>Subject names</b><p>Left: name on the date sheet. Right: subject in the system. Change it if wrong; it will be remembered.</p><table><tr><th>Date sheet</th><th>System</th></tr>${onSheet.map(pickRow).join('')}</table></div>${x.unknown.length?`<p>Columns not matched to a class: ${esc(x.unknown.join(', '))}</p>`:''}${found.map(c=>`<div class="xf-card"><b>Class ${esc(c)}</b><br>${x.classes[c].map(r=>`${esc(r.date.split('-').reverse().join('-'))} ${esc(r.day)}: ${esc(r.p)}`).join('<br>')}</div>`).join('')}<button class="go" data-save>Save date sheet</button>`;
  pre.querySelector('[data-save]').onclick=async b=>{b.target.disabled=true;try{
    const time=out.querySelector('[data-time]').value.trim();
    if(!time){b.target.disabled=false;return say("Enter the paper time first")}
    const chosen={};pre.querySelectorAll('[data-name]').forEach(el=>chosen[el.dataset.name]=el.value);
    if(Object.values(chosen).includes('')){b.target.disabled=false;return say("Choose a subject for every new name")}
    const slots=found.flatMap(c=>(S.classes.find(z=>z.name===c).sections||'').split(',').map(s=>s.trim()).filter(Boolean).map(s=>c+'|'+s));
    const made=new Set(all.map(e=>e.id));await addClasses(name,session,slots);
    const list=all.filter(e=>e.name===name&&e.session===session&&x.classes[e.cls]&&!e.locked&&!e.hidden),w=writeBatch(db),changes=[],lost=[];
    for(const e of list){
     const marked=new Set(made.has(e.id)?(await getDocs(query(collection(db,'examMarks'),where('examId','==',e.id)))).docs.map(d=>d.data().subject):[]);
     const sheet=x.classes[e.cls].map(r=>({...r,time})),papers=[];
     for(const r of sheet)for(let s of subjects(r.p)){
      s=chosen[norm(s)];if(s===SKIP)continue;
      const old=e.papers.find(p=>subName(p.s)===subName(s)||(s==='Isl'&&/^isl/i.test(p.s)));
      s=old?.s||(s==='Isl'?'Isl (C)':subName(s));
      if(!papers.some(p=>p.s===s))papers.push({total:100,...old,s,date:r.date,day:r.day,time})}
     // only the date sheet subjects stay; note any removed subject that had marks
     e.papers.forEach(p=>{if(marked.has(p.s)&&!papers.some(q=>q.s===p.s))lost.push(`${e.cls} ${p.s}`)});
     w.set(doc(db,'exams',e.id),{papers,sheet},{merge:true});changes.push([e,{papers,sheet}])}
    if(lost.length&&!await ask(`These subjects are not on the date sheet but have marks: ${lost.join(', ')}. Remove them from the exam? Their marks will not show in the result.`,{danger:true})){b.target.disabled=false;return}
    w.set(namesRef,{names:{...saved,...chosen}});
    await w.commit();changes.forEach(([e,d])=>Object.assign(e,d));const skipped=all.filter(e=>e.name===name&&e.session===session&&x.classes[e.cls]&&(e.locked||e.hidden));
    await ask(`Date sheet saved. ${list.map(e=>`Class ${e.cls} ${e.sec}: ${e.papers.length} subjects`).join('; ')}.${skipped.length?` NOT changed (locked or hidden): ${skipped.map(e=>e.cls+' '+e.sec).join(', ')}.`:''}`);done();
   }catch(z){b.target.disabled=false;fail(z)}};
 }catch(z){fail(z)}};
}
