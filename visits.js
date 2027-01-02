// Records logins, logouts and visits in the "activity" collection. It must never disturb the app.
import {collection,addDoc,serverTimestamp} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

const store=(s,k,v)=>{try{if(v===undefined)return s().getItem(k);v===null?s().removeItem(k):s().setItem(k,v)}catch{return null}};
const local=()=>localStorage,tab=()=>sessionStorage;
function device(){
 const u=navigator.userAgent;
 const os=/Android/.test(u)?'Android':/iPhone|iPad/.test(u)?'iPhone/iPad':/Windows/.test(u)?'Windows':/Mac/.test(u)?'Mac':/Linux/.test(u)?'Linux':'Other';
 const br=/Edg\//.test(u)?'Edge':/OPR\//.test(u)?'Opera':/SamsungBrowser/.test(u)?'Samsung':/Firefox\//.test(u)?'Firefox':/Chrome\//.test(u)?'Chrome':/Safari\//.test(u)?'Safari':'Browser';
 return os+' · '+br;
}
// a random label for this browser, so repeat visits of one unknown visitor can be seen together
export function browserId(){
 let id=store(local,'dev');
 if(!id){id=Math.random().toString(36).slice(2,8).toUpperCase();store(local,'dev',id)}
 return id;
}
export function record(db,type,{uid='',name=''}={}){
 return addDoc(collection(db,'activity'),{type,uid,name:String(name).slice(0,80),device:device(),dev:browserId(),at:serverTimestamp()}).catch(()=>{});
}
// count once for each opening of the app (not on every refresh)
export function once(db,type,who){
 const key='seen_'+type+'_'+(who?.uid||'');
 if(store(tab,key))return;store(tab,key,'1');record(db,type,who);
}
export const justLoggedIn={set:()=>store(tab,'justIn','1'),clear:()=>store(tab,'justIn',null),peek:()=>!!store(tab,'justIn'),take:()=>{const v=store(tab,'justIn');store(tab,'justIn',null);return !!v}};
// wait for the record before signing out, but never longer than 2 seconds
export const beforeLogout=(db,who)=>Promise.race([record(db,'logout',who),new Promise(r=>setTimeout(r,2000))]);
