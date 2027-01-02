import * as fs from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import {clearCache} from "./db.js";
import {seal,unseal,askPassword} from "./seal.js";
const ALL=['labStock','library','sports','settings','users','students','studentPrivate','studentHistory','classInfo','groups','staff','staffAttendance','tests','exams','examMarks','timetable','replacements','papers','feeConfig','feeBills','letters','messages','busRoutes','website'],PHOTOS=['studentPhotos','staffPhotos'];
export function backup(m,{db,say,fail}){
 m.insertAdjacentHTML('beforeend',`<div class="box"><h3>Backup</h3><p>Saves a file in the Downloads folder of this phone or PC. It contains CNIC and other private data, so it is locked with your password.</p>
 <label><input type="checkbox" id="bp" checked> Include photos</label> <button class="go" id="bk">Download backup</button><p><label>Restore from a backup file <input type="file" id="rs" accept=".json"></label></p><p id="bs"></p></div>`);
 const $=s=>m.querySelector(s),info=t=>$('#bs').textContent=t;
 $('#bk').onclick=async()=>{try{
  const password=await askPassword('Choose a password for this backup',true);if(!password)return;
  const out={made:new Date().toISOString(),data:{}};
  for(const c of [...ALL,...($('#bp').checked?PHOTOS:[])]){info('Reading '+c+'…');out.data[c]=Object.fromEntries((await fs.getDocs(fs.collection(db,c))).docs.map(d=>[d.id,d.data()]))}
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([await seal(JSON.stringify(out),password)],{type:'application/json'}));a.download='school-backup-'+out.made.slice(0,10)+'.json';a.click();info('Backup downloaded.');
 }catch(x){fail(x)}};
 $('#rs').onchange=async e=>{try{
  const file=e.target.files[0];e.target.value='';if(!file)return;
  let read=JSON.parse(await file.text());
  // files made before password protection are still accepted
  if(read.sealed){const password=await askPassword('Password of this backup');if(!password)return;info('Opening backup…');
   try{read=JSON.parse(await unseal(read,password))}catch{info('');return say('Wrong password, or the file is damaged')}}
  const {data,made}=read;info('');
  if(!await ask(`Restore the backup of ${made.slice(0,10)}? Records with the same ID will be overwritten. User accounts are not restored.`))return;
  const order=[...ALL,...PHOTOS].filter(c=>c!=='users'&&data[c]);
  for(const c of order){info('Restoring '+c+'…');const list=Object.entries(data[c]);
   const size=c==='examMarks'?1:PHOTOS.includes(c)?50:200;
   for(let i=0;i<list.length;i+=size){const b=fs.writeBatch(db);list.slice(i,i+size).forEach(([id,v])=>b.set(fs.doc(db,c,id),c==='exams'?{...v,locked:false}:v));await b.commit()}}
  for(const[id,v]of Object.entries(data.exams||{}))if(v.locked)await fs.setDoc(fs.doc(db,'exams',id),{locked:true},{merge:true});
  clearCache();info('Restore complete. Reload the page.');say('Restored');
 }catch(x){fail(x)}};
}
