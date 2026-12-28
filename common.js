// small helpers shared by Letters, Messages, Website and Bus service
export const idOf=a=>encodeURIComponent(a).replace(/\./g,'%2E');
export const today=()=>new Date().toLocaleDateString('en-CA');
export const dmy=v=>String(v||'').split('-').reverse().join('.');
export const newId=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,6);
export const fill=(text,data)=>String(text).replace(/\{(\w+)\}/g,(all,k)=>k in data?data[k]||'______':all);
