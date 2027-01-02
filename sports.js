// Sports: stock, issue and return, players, events and activity diary (Physical Instructor)
import {doc,getDocs,collection,query,where,setDoc,deleteDoc,writeBatch} from "./db.js";

const GAMES=['Athletics','Badminton','Table Tennis','Volleyball','Netball','Basketball','Handball','Cricket','Hockey','Football','Throwball','Rounders','Chess','Other'];
const LEVELS=['School','Tehsil','District','Division','Board','Provincial','National'];
// field: [key, label, type, options]
const PARTS={
 stock:{title:'Stock register',f:[['date','Date received','date'],['name','Sports item','item'],['ref','Bill / Page No.'],['in','Quantity received','number'],['out','Broken / lost / written off','number'],['remarks','Remarks']]},
 issue:{title:'Issue & return',f:[['date','Date issued','date'],['name','Sports item','stockitem'],['qty','Quantity','number'],['student','Student','student'],['back','Date returned','date'],['remarks','Remarks']]},
 player:{title:'Players & teams',f:[['student','Student','student'],['game','Game','select',GAMES],['position','Role (captain, member …)'],['date','Date joined','date'],['remarks','Remarks']]},
 event:{title:'Events & results',f:[['date','Date','date'],['name','Event / tournament'],['game','Game','select',GAMES],['level','Level','select',LEVELS],['venue','Venue'],['team','Participants','students'],['result','Result / position'],['remarks','Remarks']]},
 diary:{title:'Activity diary',f:[['date','Date','date'],['name','Activity (practice, PT, drill …)'],['classes','Classes'],['count','No. of students','number'],['remarks','Remarks']]}
};

export async function sports(m,{db,S,esc,say,fail}){
 const ref=collection(db,'sports');
 m.innerHTML='<div class="box load">Loading…</div>';
 let rows=(await getDocs(ref)).docs.map(d=>({...d.data(),id:d.id})),part='stock',find='';
 const of=k=>rows.filter(r=>r.kind===k);
 const today=()=>new Date().toLocaleDateString('en-CA');
 const who=s=>s?`${s.name} (${cl(s.cls,s.sec)}${s.father?', d/o '+s.father:''})`:'';
 const text=(r,[k,,t])=>t==='student'?who(r.student):t==='students'?(r.team||[]).map(who).join(', '):String(r[k]??'');
 // stock position of one item
 const stock=(name,skip)=>{const sum=(l,k)=>l.reduce((a,r)=>a+(+r[k]||0),0),same=r=>String(r.name).toLowerCase()===String(name).toLowerCase()&&r.id!==skip;
  const s=of('stock').filter(same),received=sum(s,'in'),off=sum(s,'out'),out=sum(of('issue').filter(r=>same(r)&&!r.back),'qty');
  return{received,off,out,left:received-off-out}};
 const items=()=>[...new Map(of('stock').map(r=>[String(r.name).toLowerCase(),r.name])).values()].sort();
 const shown=()=>of(part).filter(r=>!find||PARTS[part].f.some(f=>text(r,f).toLowerCase().includes(find))).sort((a,b)=>String(b.date).localeCompare(String(a.date)));

 function draw(){
  m.innerHTML=`<div class="box noprint"><h3>Sports</h3><p>${Object.entries(PARTS).map(([k,p])=>`<button data-part="${k}" class="${k===part?'go':''}">${p.title}</button>`).join('')}</p></div>
  <div class="box"><div class="noprint bar" style="flex-wrap:wrap"><button class="go" id="add">+ Add entry</button><button id="exp">Export Excel</button><button id="pr">Print / PDF</button>${part==='stock'?'<button id="tpl">Blank Excel format</button><label>Import Excel <input type="file" id="imp" accept=".xlsx,.xls,.csv"></label>':''}<input id="q" type="search" placeholder="Search" aria-label="Search" value="${esc(find)}"></div><div id="list"></div></div>`;
  m.querySelectorAll('[data-part]').forEach(b=>b.onclick=()=>{part=b.dataset.part;find='';draw()});
  const $=s=>m.querySelector(s);
  $('#add').onclick=()=>edit({});
  $('#pr').onclick=()=>print();
  $('#exp').onclick=()=>excel(shown().map(r=>PARTS[part].f.map(f=>text(r,f))),PARTS[part].title);
  $('#q').oninput=e=>{find=e.target.value.toLowerCase();table()};
  if(part==='stock'){$('#tpl').onclick=()=>excel([],'Stock format');$('#imp').onchange=e=>load(e.target.files[0])}
  table();
 }

 function table(){
  const p=PARTS[part],list=shown(),box=m.querySelector('#list');
  let top='';
  if(part==='stock'&&items().length)top=`<h4>Present position</h4><div style="overflow-x:auto"><table><tr><th>Item</th><th>Received</th><th>Written off</th><th>Issued, not returned</th><th>In store</th></tr>${items().map(n=>{const s=stock(n);return`<tr><td>${esc(n)}</td><td>${s.received}</td><td>${s.off}</td><td>${s.out}</td><td><b>${s.left}</b></td></tr>`}).join('')}</table></div>`;
  box.innerHTML=`${top}<h4>${p.title} – ${list.length} entries</h4><div style="overflow-x:auto"><table><tr>${p.f.map(f=>`<th>${f[1]}</th>`).join('')}<th class="noprint"></th></tr>${list.map(r=>`<tr>${p.f.map(f=>`<td>${esc(text(r,f))}</td>`).join('')}<td class="noprint" style="white-space:nowrap">${part==='issue'&&!r.back?`<button data-r="${r.id}">Returned today</button> `:''}<button data-e="${r.id}">Edit</button> <button data-d="${r.id}">Delete</button></td></tr>`).join('')}</table></div>`;
  const get=id=>rows.find(r=>r.id===id);
  box.querySelectorAll('[data-e]').forEach(b=>b.onclick=()=>edit(get(b.dataset.e)));
  box.querySelectorAll('[data-r]').forEach(b=>b.onclick=async()=>{try{await put({...get(b.dataset.r),back:today()});say('Marked as returned');table()}catch(x){fail(x)}});
  box.querySelectorAll('[data-d]').forEach(b=>b.onclick=async()=>{const r=get(b.dataset.d);
   if(r.kind==='stock'&&stock(r.name,r.id).left<0)return say('Items of this entry are issued or written off. Correct those entries first.');
   if(!await ask('Delete this entry?',{danger:true}))return;
   try{await deleteDoc(doc(db,'sports',r.id));rows=rows.filter(x=>x.id!==r.id);table()}catch(x){fail(x)}});
 }

 async function put({id,...r}){
  id??=doc(ref).id;
  await setDoc(doc(db,'sports',id),r);
  rows=rows.filter(x=>x.id!==id);rows.push({...r,id});
 }

 // class list, then one student
 function picker(box,done){
  const slots=S.classes.flatMap(c=>c.sections.split(',').map(x=>x.trim()).filter(Boolean).map(s=>c.name+'|'+s));
  box.innerHTML=`<select aria-label="Class"><option value="">Class…</option>${slots.map(k=>`<option value="${esc(k)}">${esc(cl(...k.split('|')))}</option>`).join('')}</select> <select aria-label="Student"><option value="">Student…</option></select>`;
  const[c,s]=box.querySelectorAll('select');let list=[];
  c.onchange=async()=>{const key=c.value,[cls,sec]=key.split('|');s.innerHTML='<option value="">Student…</option>';list=[];if(!key)return;
   try{const found=(await getDocs(query(collection(db,'students'),where('cls','==',cls),where('sec','==',sec)))).docs.map(d=>d.data()).filter(x=>(x.status||'Active')==='Active').sort(byStudent);
    if(c.value!==key)return;list=found;
    s.innerHTML+=list.map((x,i)=>`<option value="${i}">${esc(`${x.roll??''} – ${x.name} d/o ${x.father??''}`)}</option>`).join('')}catch(x){fail(x)}};
  s.onchange=()=>{const x=list[s.value];if(x)done({adm:String(x.adm??''),name:x.name??'',father:x.father??'',cls:x.cls,sec:x.sec});s.value=''};
 }

 function edit(r){
  const p=PARTS[part];let student=r.student||null,team=[...(r.team||[])];
  const field=([k,l,t,opts])=>{
   if(t==='student')return`<div><b>${l}</b>: <span data-who>${esc(who(student))||'not selected'}</span><div data-pick="one"></div></div>`;
   if(t==='students')return`<div><b>${l}</b><div data-team></div><div data-pick="many"></div></div>`;
   if(t==='select')return`<label>${l}<select name="f_${k}">${[...new Set([...opts,r[k]].filter(Boolean))].map(o=>`<option ${o===r[k]?'selected':''}>${esc(o)}</option>`).join('')}</select></label>`;
   if(t==='stockitem')return`<label>${l}<select name="f_${k}" required><option value="">Select from stock</option>${[...new Set([...items(),r[k]].filter(Boolean))].map(n=>`<option value="${esc(n)}" ${n===r[k]?'selected':''}>${esc(n)} (${stock(n,r.id).left} in store)</option>`).join('')}</select></label>`;
   const value=r[k]??(k==='date'?today():'');
   return`<label>${l}<input name="f_${k}" type="${t==='item'?'text':t||'text'}" ${t==='number'?'min="0" step="1"':''} ${k==='name'?'required':''} ${t==='item'?'list="items"':''} value="${esc(String(value))}"></label>`};
  m.innerHTML=`<form class="box"><h3>${r.id?'Edit':'New'} entry – ${p.title}</h3>${p.f.map(field).join('')}<datalist id="items">${items().map(n=>`<option value="${esc(n)}">`).join('')}</datalist><p><button class="go">Save</button> <button type="button" id="bk">Cancel</button></p></form>`;
  const form=m.querySelector('form');m.querySelector('#bk').onclick=draw;
  const one=form.querySelector('[data-pick=one]');if(one)picker(one,s=>{student=s;form.querySelector('[data-who]').textContent=who(s)});
  const many=form.querySelector('[data-pick=many]');
  if(many){const list=()=>{const box=form.querySelector('[data-team]');box.innerHTML=team.map((s,i)=>`<p>${esc(who(s))} <button type="button" data-x="${i}">Remove</button></p>`).join('')||'<p>No student added.</p>';
    box.querySelectorAll('[data-x]').forEach(b=>b.onclick=()=>{team.splice(b.dataset.x,1);list()})};
   picker(many,s=>{if(!team.some(x=>x.adm===s.adm&&x.name===s.name))team.push(s);list()});list()}
  form.onsubmit=async e=>{e.preventDefault();
   const n={...(r.id?{id:r.id}:{}),kind:part};
   p.f.forEach(([k,,t])=>{if(t==='student')n.student=student;else if(t==='students')n.team=team;else n[k]=form.elements['f_'+k].value.trim()});
   if(p.f.some(f=>f[2]==='student')&&!student)return say('Select a student');
   if(part==='stock'){const s=stock(n.name,r.id);
    if(s.left+(+n.in||0)-(+n.out||0)<0||(r.id&&String(r.name).toLowerCase()!==n.name.toLowerCase()&&stock(r.name,r.id).left<0))return say('This would make the stock less than what is issued or written off')}
   if(part==='issue'){if(!(+n.qty>0))return say('Enter the quantity');if(!n.back&&+n.qty>stock(n.name,r.id).left)return say('Not enough in store');if(n.back&&n.back<n.date)return say('Return date is before the issue date')}
   try{await put(n);say('Saved');draw()}catch(x){fail(x)}};
 }

 function excel(data,name){
  const head=PARTS[part].f.map(f=>f[1]),wb=XLSX.utils.book_new(),ws=XLSX.utils.aoa_to_sheet([head,...data]);ws['!cols']=head.map(()=>({wch:22}));
  XLSX.utils.book_append_sheet(wb,ws,'Sports');XLSX.writeFile(wb,`Sports_${name}.xlsx`.replace(/[ &]+/g,'_'));
 }
 // import of an existing stock register
 async function load(file){
  if(!file)return;
  try{const wb=XLSX.read(await file.arrayBuffer(),{cellDates:true}),data=XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]],{defval:''});
   const norm=s=>String(s).toLowerCase().replace(/[^a-z0-9]/g,''),f=PARTS.stock.f;
   const iso=v=>{if(v instanceof Date)return new Date(+v+43200000).toLocaleDateString('en-CA');const x=String(v).trim().match(/^(\d{1,2})[-\/.](\d{1,2})[-\/.](\d{4})$/);return x?`${x[3]}-${x[2].padStart(2,'0')}-${x[1].padStart(2,'0')}`:String(v).trim()};
   const key=r=>f.map(([k])=>String(r[k]??'')).join('|'),have=new Set(of('stock').map(key)),list=[];let skipped=0;
   for(const line of data){const h=Object.fromEntries(Object.entries(line).map(([k,v])=>[norm(k),v])),n={kind:'stock'};
    f.forEach(([k,l,t])=>{const v=h[norm(l)]??'';n[k]=t==='date'?iso(v):String(v).trim()});
    if(!n.name||!(+n.in>=0)||!(+n.out>=0)||(+n.out||0)>(+n.in||0)||have.has(key(n))){skipped++;continue}
    have.add(key(n));list.push({id:doc(ref).id,...n})}
   if(!list.length)return say('No new entries found. Use the column headings of the blank Excel format.');
   if(!await ask(`Import ${list.length} entries? ${skipped} rows will be skipped.`))return draw();
   for(let i=0;i<list.length;i+=400){const b=writeBatch(db);list.slice(i,i+400).forEach(({id,...r})=>b.set(doc(db,'sports',id),r));await b.commit()}
   rows.push(...list);say(`${list.length} imported`);draw()}catch(x){fail(x)}
 }
 draw();
}
