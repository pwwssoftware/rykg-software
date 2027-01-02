// Log out after 30 minutes without use (also when the app is reopened after that long)
const LIMIT=30*60*1000,KEY='lastAct',EVENTS=['pointerdown','keydown','input','scroll','touchstart','wheel'];
let out=null,timer=null,memory=0;
const read=()=>{try{return +localStorage.getItem(KEY)||memory}catch{return memory}};
const write=v=>{memory=v;try{v?localStorage.setItem(KEY,v):localStorage.removeItem(KEY)}catch{}};
export const idleReset=()=>write(0);
function check(){
 if(!out)return false;
 const last=read();
 if(!last||Date.now()-last<LIMIT)return false;
 const go=out;idleStop();write(0);
 try{sessionStorage.setItem('idleOut','1')}catch{}
 go();return true;
}
function used(){if(out&&!check()&&Date.now()-read()>5000)write(Date.now())}
const listen=d=>EVENTS.forEach(e=>d.addEventListener(e,used,{capture:true,passive:true}));
// typing inside the paper maker (a frame) also counts
const hook=f=>{try{f.contentDocument&&listen(f.contentDocument)}catch{}};
export function idleStop(){out=null;clearInterval(timer)}
// returns false if the session had already expired
export function idleStart(logout){
 idleStop();out=logout;
 if(check())return false;
 write(Date.now());timer=setInterval(check,20000);return true;
}
listen(document);
document.addEventListener('load',e=>{if(e.target.tagName==='IFRAME')hook(e.target)},true);
document.addEventListener('visibilitychange',check);
