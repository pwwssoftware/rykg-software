// libraries: from device cache. App files: newest from internet, cache only if offline.
const C='school-v1';
self.addEventListener('install',()=>self.skipWaiting());
self.addEventListener('activate',e=>e.waitUntil(clients.claim()));
self.addEventListener('fetch',e=>{
 const u=new URL(e.request.url),lib=/^(www\.gstatic\.com|cdn\.sheetjs\.com|cdnjs\.cloudflare\.com|cdn\.jsdelivr\.net|fonts\.gstatic\.com)$/.test(u.host);
 if(e.request.method!=='GET'||!(lib||u.origin===location.origin))return;
 e.respondWith(caches.open(C).then(async c=>{
  const old=await c.match(e.request);if(lib&&old)return old;
  try{const r=await fetch(e.request);if(r.ok||r.type==='opaque')c.put(e.request,r.clone());return r}catch(x){if(old)return old;throw x}
 }));
});
