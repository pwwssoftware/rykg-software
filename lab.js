// Science lab stock registers and the library register
import {doc,getDocs,collection,deleteDoc,writeBatch} from "./db.js";

const LAB={col:'labStock',title:'Science Lab',groups:['Biology','Chemistry','Physics'],
 f:[['date','Date received','date'],['name','Apparatus / Item'],['f10','F-10 No.'],['in','Quantity received','number'],['out','Consumed','number'],['remarks','Remarks']],bal:'Balance'};
const LIB={col:'library',title:'Library',groups:['Books'],
 f:[['date','Date','date'],['acc','Accession No.'],['name','Book title'],['author','Author'],['category','Category'],['in','Books received','number'],['out','Books gone / issued','number'],['remarks','Remarks']],bal:'Available'};

export const lab=(m,x)=>register(m,x,LAB);
export const library=(m,x)=>register(m,x,LIB);

async function register(m,{db,esc,say,fail},C){
 let rows=(await getDocs(collection(db,C.col))).docs.map(d=>({...d.data(),id:d.id})),group=C.groups[0],find='';
 const HEAD=['ID',...C.f.map(f=>f[1]),C.bal];
 const bal=r=>(+r.in||0)-(+r.out||0);
 const shown=()=>rows.filter(r=>r.group===group&&(!find||C.f.some(([k])=>String(r[k]??'').toLowerCase().includes(find)))).sort((a,b)=>String(a.date).localeCompare(String(b.date)));
 const newId=()=>doc(collection(db,C.col)).id;
 const save=async list=>{for(let i=0;i<list.length;i+=400){const b=writeBatch(db);list.slice(i,i+400).forEach(({id,...r})=>b.set(doc(db,C.col,id),r));await b.commit()}
  list.forEach(r=>{rows=rows.filter(x=>x.id!==r.id);rows.push(r)})};

 function draw(){
  m.innerHTML=`<div class="box"><h3>${C.title}</h3>
  <div class="noprint bar">${C.groups.length>1?C.groups.map(g=>`<button data-g="${g}" class="${g===group?'go':''}">${g} Lab</button>`).join(' '):''}</div>
  <div class="noprint bar"><button class="go" id="add">+ Add entry</button> <label>Import Excel <input type="file" id="imp" accept=".xlsx,.xls,.csv"></label> <button id="exp">Export Excel</button> <button id="tpl">Blank Excel format</button> <button id="pr">Print / PDF</button> <input id="q" type="search" placeholder="Search" value="${esc(find)}"></div>
  <div id="list"></div></div>`;
  m.querySelectorAll('[data-g]').forEach(b=>b.onclick=()=>{group=b.dataset.g;find='';draw()});
  m.querySelector('#add').onclick=()=>edit({});
  m.querySelector('#exp').onclick=()=>excel(shown().map(r=>[r.id,...C.f.map(([k])=>r[k]??''),bal(r)]),group);
  m.querySelector('#tpl').onclick=()=>excel([],'format');
  m.querySelector('#pr').onclick=()=>print();
  m.querySelector('#imp').onchange=e=>load(e.target.files[0]);
  m.querySelector('#q').oninput=e=>{find=e.target.value.toLowerCase();table()};
  table();
 }
 function table(){
  const list=shown(),sum=k=>list.reduce((a,r)=>a+(+r[k]||0),0),box=m.querySelector('#list');
  box.innerHTML=`<h4>${C.groups.length>1?group+' Lab – ':''}${list.length} entries • Received ${sum('in')} • ${C.f.find(f=>f[0]==='out')[1]} ${sum('out')} • ${C.bal} ${sum('in')-sum('out')}</h4>
  <div style="overflow-x:auto"><table><tr>${HEAD.slice(1).map(h=>`<th>${h}</th>`).join('')}<th class="noprint"></th></tr>${list.map(r=>`<tr>${C.f.map(([k])=>`<td>${esc(String(r[k]??''))}</td>`).join('')}<td><b>${bal(r)}</b></td><td class="noprint"><button data-e="${r.id}">Edit</button> <button data-d="${r.id}">Delete</button></td></tr>`).join('')}</table></div>`;
  box.querySelectorAll('[data-e]').forEach(b=>b.onclick=()=>edit(rows.find(r=>r.id===b.dataset.e)));
  box.querySelectorAll('[data-d]').forEach(b=>b.onclick=async()=>{if(!await ask('Delete this entry?',{danger:true}))return;
   try{await deleteDoc(doc(db,C.col,b.dataset.d));rows=rows.filter(r=>r.id!==b.dataset.d);table()}catch(x){fail(x)}});
 }
 function edit(r){
  const cats=[...new Set(rows.map(x=>x.category).filter(Boolean))];
  m.innerHTML=`<form class="box"><h3>${r.id?'Edit':'New'} entry – ${group}</h3>${C.f.map(([k,l,t])=>`<label>${l}<input name="f_${k}" type="${t||'text'}" ${t==='number'?'min="0" step="any"':''} ${k==='name'?'required':''} ${k==='category'?'list="cats"':''} value="${esc(String(r[k]??''))}"></label>`).join('')}<datalist id="cats">${cats.map(c=>`<option value="${esc(c)}">`).join('')}</datalist><p><button class="go">Save</button> <button type="button" id="bk">Cancel</button></p></form>`;
  const form=m.querySelector('form');m.querySelector('#bk').onclick=draw;
  form.onsubmit=async e=>{e.preventDefault();const n={id:r.id||newId(),group};C.f.forEach(([k])=>n[k]=form.elements['f_'+k].value.trim());
   if(bal(n)<0)return say('The quantity gone is more than the quantity received');
   try{await save([n]);say('Saved');draw()}catch(x){fail(x)}};
 }
 function excel(data,name){
  const wb=XLSX.utils.book_new(),ws=XLSX.utils.aoa_to_sheet([HEAD,...data]);ws['!cols']=HEAD.map((h,i)=>({wch:i?20:10}));
  XLSX.utils.book_append_sheet(wb,ws,group);XLSX.writeFile(wb,`${C.title} ${name}.xlsx`.replace(/ /g,'_'));
 }
 const norm=s=>String(s).toLowerCase().replace(/[^a-z0-9]/g,'');
 // Excel date numbers and dd-mm-yyyy text both become yyyy-mm-dd
 const date=v=>{if(typeof v==='number'){const d=XLSX.SSF.parse_date_code(v);return d?`${d.y}-${String(d.m).padStart(2,'0')}-${String(d.d).padStart(2,'0')}`:''}
  const x=String(v).trim().match(/^(\d{1,2})[-\/.](\d{1,2})[-\/.](\d{4})$/);return x?`${x[3]}-${x[2].padStart(2,'0')}-${x[1].padStart(2,'0')}`:String(v).trim()};
 async function load(file){
  if(!file)return;
  try{const wb=XLSX.read(await file.arrayBuffer()),data=XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]],{defval:''});
   const key=r=>C.f.map(([k])=>String(r[k]??'')).join('|'),have=new Set(rows.filter(r=>r.group===group).map(key)),list=[];let skipped=0;
   for(const line of data){const h=Object.fromEntries(Object.entries(line).map(([k,v])=>[norm(k),v]));
    const old=rows.find(r=>r.id===String(h.id||'')&&r.group===group),n={...old,id:old?.id||newId(),group};
    C.f.forEach(([k,l,t])=>{const v=h[norm(l)];if(v!==undefined&&v!=='')n[k]=t==='date'?date(v):String(v).trim();else n[k]??=''});
    const bad=!n.name||C.f.some(([k,,t])=>t==='number'&&n[k]!==''&&!(+n[k]>=0))||bal(n)<0;
    if(bad||(!old&&have.has(key(n)))){skipped++;continue}
    have.add(key(n));list.push(n)}
   if(!list.length)return say('No new entries found. Use the column headings of the blank Excel format.');
   if(!await ask(`Import ${list.length} entries into ${group}? ${skipped} rows will be skipped (repeated, no name or wrong quantity).`))return draw();
   await save(list);say(`${list.length} imported, ${skipped} skipped`);draw()}catch(x){fail(x)}
 }
 draw();
}
