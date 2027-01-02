// Password protection for backup files (AES-256-GCM, key made from the password with PBKDF2)
const ROUNDS=600000;
const b64=a=>{let s='';for(let i=0;i<a.length;i+=32768)s+=String.fromCharCode(...a.subarray(i,i+32768));return btoa(s)};
const bytes=s=>{const t=atob(s),a=new Uint8Array(t.length);for(let i=0;i<t.length;i++)a[i]=t.charCodeAt(i);return a};
async function keyOf(password,salt,rounds){
 const base=await crypto.subtle.importKey('raw',new TextEncoder().encode(password),'PBKDF2',false,['deriveKey']);
 return crypto.subtle.deriveKey({name:'PBKDF2',salt,iterations:rounds,hash:'SHA-256'},base,{name:'AES-GCM',length:256},false,['encrypt','decrypt']);
}
export async function seal(text,password){
 const salt=crypto.getRandomValues(new Uint8Array(16)),iv=crypto.getRandomValues(new Uint8Array(12));
 const data=new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM',iv},await keyOf(password,salt,ROUNDS),new TextEncoder().encode(text)));
 return JSON.stringify({sealed:1,rounds:ROUNDS,salt:b64(salt),iv:b64(iv),data:b64(data)});
}
// throws if the password is wrong or the file has been changed
export async function unseal(box,password){
 const plain=await crypto.subtle.decrypt({name:'AES-GCM',iv:bytes(box.iv)},await keyOf(password,bytes(box.salt),box.rounds),bytes(box.data));
 return new TextDecoder().decode(plain);
}
// password box; gives '' if cancelled
export const askPassword=(title,twice)=>new Promise(done=>{
 const d=document.createElement('dialog');d.className='ask';
 d.innerHTML=`<form method="dialog"><p><b></b></p><p><input type="password" data-a placeholder="Password" autocomplete="${twice?'new-password':'off'}" required></p>${twice?'<p><input type="password" data-b placeholder="Type it again" autocomplete="new-password" required></p><p>At least 10 characters. If it is forgotten, this backup cannot be opened.</p>':''}<p role="status"></p><button class="go">OK</button> <button type="button" data-x>Cancel</button></form>`;
 d.querySelector('b').textContent=title;document.body.append(d);
 let value='';
 d.querySelector('[data-x]').onclick=()=>d.close();
 d.querySelector('form').onsubmit=e=>{const a=d.querySelector('[data-a]').value,out=d.querySelector('[role=status]');
  if(twice&&a.length<10){e.preventDefault();out.textContent='Use at least 10 characters.';return}
  if(twice&&a!==d.querySelector('[data-b]').value){e.preventDefault();out.textContent='The two passwords are different.';return}
  value=a};
 d.addEventListener('close',()=>{d.remove();done(value)});
 d.showModal();
});
