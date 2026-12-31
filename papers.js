// Paper maker tab: the paper page runs in a frame; saved papers are kept in Firestore
import {doc,getDocs,setDoc,writeBatch,collection,query,where} from "./db.js";
const KEYS=['pwwf','pwwf_test'];
const MAX_KB=300; // largest paper that can be saved
export async function papers(m,{db,me,esc,say,fail}){
 const boss=['admin','exam'].some(r=>rolesOf(me).includes(r)),ref=collection(db,'papers');
 // a shared phone must not show the previous user's draft
 if(localStorage.pwwf_uid!==me.id){KEYS.forEach(k=>localStorage.removeItem(k));localStorage.pwwf_uid=me.id}
 m.innerHTML=`<details class="box noprint" open data-mine><summary>💾 Save / open papers</summary><p><label>Paper name <input data-n maxlength="80" placeholder="e.g. 9 Urdu December"></label> <button class="go" data-save>Save paper</button></p><p><select data-list style="max-width:100%"></select> <button data-open>Open</button> <button data-new>New</button> <button class="go danger" data-del>Delete</button></p></details><p class="noprint"><button class="go" data-full>⛶ Full screen</button></p><iframe src="./paper-maker.html" title="Paper maker" style="width:100%;height:80vh;border:0"></iframe>`;
 const $=s=>m.querySelector(s),frame=$('iframe'),list=$('[data-list]'),name=$('[data-n]');
 let rows=[],current=null;
 if(innerWidth<=800)$('[data-mine]').open=false;
 // full screen: the paper page covers the whole phone, with one button to come back
 const full=$('[data-full]');
 full.onclick=()=>{const on=full.textContent.startsWith('⛶');
  frame.style.cssText=on?'position:fixed;inset:44px 0 0 0;width:100%;height:calc(100% - 44px);border:0;background:#fff;z-index:1000':'width:100%;height:80vh;border:0';
  full.style.cssText=on?'position:fixed;top:4px;right:4px;z-index:1001':'';full.textContent=on?'✕ Close full screen':'⛶ Full screen'};
 async function load(){
  rows=(await getDocs(boss?ref:query(ref,where('uid','==',me.id)))).docs.map(d=>({id:d.id,...d.data()})).sort((a,b)=>b.at.localeCompare(a.at));
  list.innerHTML=`<option value="">${rows.length?'Saved papers ▾':'No saved paper yet'}</option>`+rows.map(r=>`<option value="${esc(r.id)}">${esc(r.name)}${boss?' – '+esc(r.by):''}</option>`).join('');
  list.value=current?.id||'';
 }
 const put=d=>{KEYS.forEach(k=>d[k]?localStorage.setItem(k,d[k]):localStorage.removeItem(k));frame.contentWindow.location.reload()};
 $('[data-save]').onclick=async()=>{try{
  const n=name.value.trim();if(!n)return say('Write a paper name');
  // admin saving a teacher's paper keeps it in the teacher's name
  const id=current?.id||me.id+'_'+Date.now(),d={name:n,uid:current?.uid||me.id,by:current?.by||me.name,at:new Date().toISOString()};
  KEYS.forEach(k=>d[k]=localStorage.getItem(k)||'');
  const kb=Math.ceil(new Blob([d.pwwf,d.pwwf_test]).size/1024);
  if(kb>MAX_KB)return say(`This paper is ${kb} KB. The limit is ${MAX_KB} KB. Remove some pictures.`);
  await setDoc(doc(db,'papers',id),d);current={id,...d};say('Paper saved');await load()}catch(x){fail(x)}};
 $('[data-open]').onclick=()=>{const r=rows.find(x=>x.id===list.value);if(!r)return say('Choose a saved paper');current=r;name.value=r.name;put(r)};
 $('[data-new]').onclick=()=>{current=null;name.value='';list.value='';put({})};
 $('[data-del]').onclick=async()=>{const r=rows.find(x=>x.id===list.value);if(!r)return say('Choose a saved paper');
  if(!await ask(`Delete the paper “${r.name}”?`,{danger:true}))return;
  try{const w=writeBatch(db);w.delete(doc(db,'papers',r.id));await w.commit();if(current?.id===r.id){current=null;name.value=''}await load()}catch(x){fail(x)}};
 await load();
 if(rolesOf(me).includes('admin'))archiveBox();

 // admin: save old papers to a file, check the file, then delete them; Restore brings them back
 function archiveBox(){
  frame.insertAdjacentHTML('beforebegin',`<details class="box noprint"><summary>🗄️ Archive &amp; clean old papers</summary><p><label>Papers saved before <input type="date" data-before></label></p><p data-info></p><p><button data-arc disabled>1. Download archive file</button></p><p><label>2. Choose that file to check it <input type="file" data-check accept=".json"></label></p><p><button class="go danger" data-clean disabled>3. Clean (delete from Firebase)</button></p><hr><p><label>Restore from an archive file <input type="file" data-restore accept=".json"></label></p></details>`);
  let picked=[],checked=false;
  const info=$('[data-info]'),arc=$('[data-arc]'),clean=$('[data-clean]');
  const kb=l=>Math.ceil(new Blob(l.map(r=>JSON.stringify(r))).size/1024);
  const read=async input=>{const f=input.files[0];input.value='';const x=JSON.parse(await f.text());if(x.type!=='paper-archive'||!Array.isArray(x.papers))throw new Error('This is not a paper archive file');return x.papers};
  const reset=()=>{checked=false;clean.disabled=true};
  $('[data-before]').onchange=e=>{reset();const d=e.target.value;picked=d?rows.filter(r=>r.at<new Date(d+'T00:00').toISOString()):[];
   info.textContent=d?`${picked.length} paper(s), ${kb(picked)} KB`:'';arc.disabled=!picked.length};
  arc.onclick=()=>{reset();const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify({type:'paper-archive',papers:picked})],{type:'application/json'}));
   a.download=`papers-before-${$('[data-before]').value}-made-${new Date().toISOString().slice(0,10)}.json`;a.click()};
  $('[data-check]').onchange=async e=>{try{reset();if(!e.target.files[0])return;
   const got=new Map((await read(e.target)).map(r=>[r.id,JSON.stringify([r.at,r.pwwf,r.pwwf_test])]));
   if(!picked.length)return say('First choose the date');
   const missing=picked.filter(r=>got.get(r.id)!==JSON.stringify([r.at,r.pwwf,r.pwwf_test])).length;
   if(missing)return say(`${missing} paper(s) are not in this file. Download the archive again.`);
   checked=true;clean.disabled=false;say('File checked: all papers are in it')}catch(x){fail(x)}};
  clean.onclick=async()=>{try{if(!checked)return;
   if(await ask(`Delete ${picked.length} paper(s) from Firebase? Keep the archive file safe. Type DELETE to confirm.`,{input:true,danger:true})!=='DELETE')return;
   clean.disabled=true;await load();
   // a paper saved again after the check is kept
   const gone=picked.filter(r=>rows.some(x=>x.id===r.id&&x.at===r.at));
   for(let i=0;i<gone.length;i+=100){const w=writeBatch(db);gone.slice(i,i+100).forEach(r=>w.delete(doc(db,'papers',r.id)));await w.commit()}
   picked=[];reset();arc.disabled=true;info.textContent='';say(`${gone.length} paper(s) deleted`);await load()}catch(x){fail(x)}};
  $('[data-restore]').onchange=async e=>{try{if(!e.target.files[0])return;
   const all=await read(e.target);await load();
   const add=all.filter(r=>r.id&&!rows.some(x=>x.id===r.id));
   for(const{id,...d}of add)await setDoc(doc(db,'papers',id),d);
   say(`${add.length} paper(s) restored`);await load()}catch(x){fail(x)}};
 }
}
