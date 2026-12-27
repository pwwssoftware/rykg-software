// Firestore with a short in-memory cache (nothing is stored on the device)
import * as fs from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
export * from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
const store=new Map(),keys=new WeakMap(),TTL=5*60*1000;
export const clearCache=()=>store.clear();
const tag=(o,k)=>(keys.set(o,k),o);
export const collection=(db,...p)=>tag(fs.collection(db,...p),p.join('/'));
export const where=(a,op,b)=>tag(fs.where(a,op,b),JSON.stringify([a,op,b]));
export const query=(r,...w)=>tag(fs.query(r,...w),keys.get(r)+w.map(x=>keys.get(x)).join());
function cached(k,get){
 const hit=store.get(k);if(hit&&Date.now()-hit.at<TTL)return hit.p;
 const p=get();store.set(k,{p,at:Date.now()});p.catch(()=>store.delete(k));return p;
}
export const getDocs=q=>keys.has(q)?cached('q:'+keys.get(q),()=>fs.getDocs(q)):fs.getDocs(q);
export const getDoc=r=>cached('d:'+r.path,()=>fs.getDoc(r));
const after=f=>async(...a)=>{try{return await f(...a)}finally{store.clear()}};
export const setDoc=after(fs.setDoc),updateDoc=after(fs.updateDoc),deleteDoc=after(fs.deleteDoc);
export const writeBatch=db=>{const b=fs.writeBatch(db);return{set:(...a)=>b.set(...a),delete:(...a)=>b.delete(...a),commit:after(()=>b.commit())}};
// delete every record of the given collections, 100 at a time
export async function wipe(db,cols,say){
 for(const c of cols){const docs=(await fs.getDocs(fs.collection(db,c))).docs;
  for(let i=0;i<docs.length;i+=100){const b=fs.writeBatch(db);docs.slice(i,i+100).forEach(d=>b.delete(d.ref));await b.commit();say(`Clearing ${c}: ${Math.min(i+100,docs.length)} of ${docs.length}`)}
  store.clear();
 }
}
