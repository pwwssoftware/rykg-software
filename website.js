import {doc,getDoc,setDoc} from "./db.js";
import {today,dmy} from "./common.js";

// Edits the public school page (site.html). Everything saved here can be read by anyone.
export async function website(m,{db,S,esc,say,fail}){
 m.innerHTML='<div class="box load">Loading…</div>';
 const ref=doc(db,'website','main'),W={about:'',message:'',admission:'',timings:'',email:'',notices:[],published:false,...((await getDoc(ref)).data()||{})};
 const url=new URL('site.html',location.href).href;
 const area=(l,id,v)=>`<label>${l}<textarea id="${id}" rows="5">${esc(v)}</textarea></label>`;
 const save=async()=>{try{
  await setDoc(ref,{...W,name:S.name,address:S.address||'Labour Colony, Hussain Abad, Rahim Yar Khan',phone:S.phone||'0685953318',logo:S.logo||''});say('Saved');draw()}catch(x){fail(x)}};
 function draw(){
  m.innerHTML=`<form class="box fgrid"><h3>Public website</h3><p>Anyone on the internet can read this page. Do not put student names, phone numbers or other private details here.</p>
  <label><input type="checkbox" id="pb" ${W.published?'checked':''}> Show the website to the public</label>
  ${area('About the school','ab',W.about)}${area('Principal’s message','ms',W.message)}${area('Admission information','ad',W.admission)}
  <label>School timings<input id="tm" value="${esc(W.timings)}"></label><label>Email<input id="em2" type="email" value="${esc(W.email)}"></label>
  <div class="bar"><button class="go">Save website</button> <a href="${esc(url)}" target="_blank" rel="noopener">Open website</a></div></form>
  <form class="box fgrid" id="nf"><h3>Notices</h3><label>Date<input type="date" id="nd" value="${today()}" required></label><label>Title<input id="nt" required maxlength="120"></label><label>Details<textarea id="nx" rows="3"></textarea></label><button class="go">Add notice</button></form>
  <div class="box">${W.notices.map((n,i)=>`<p><b>${esc(dmy(n.date))} – ${esc(n.title)}</b> <button data-d="${i}">Remove</button><br>${esc(n.text)}</p>`).join('')||'<p>No notices yet.</p>'}</div>`;
  const v=id=>m.querySelector('#'+id).value.trim();
  const keep=()=>Object.assign(W,{published:m.querySelector('#pb').checked,about:v('ab'),message:v('ms'),admission:v('ad'),timings:v('tm'),email:v('em2')});
  m.querySelector('form').onsubmit=e=>{e.preventDefault();keep();save()};
  m.querySelector('#nf').onsubmit=e=>{e.preventDefault();keep();W.notices=[{date:v('nd'),title:v('nt'),text:v('nx')},...W.notices].sort((a,b)=>b.date.localeCompare(a.date)).slice(0,30);save()};
  m.querySelectorAll('[data-d]').forEach(b=>b.onclick=async()=>{if(!await ask('Remove this notice?'))return;keep();W.notices.splice(+b.dataset.d,1);save()});
 }
 draw();
}
