// Reads the head office date sheet: Date | Day | one column per class; "A / B" = two subjects the same day
const MAP={english:'Eng',maths:'Math',math:'Math',urdu:'Urdu',islamiyat:'Isl (C)',islamiat:'Isl (C)','islamiyat(c)':'Isl (C)','islamiyat(e)':'Isl (E)',science:'G. Sci',gscience:'G. Sci',compscience:'Comp.',compsci:'Comp.',biology:'Bio',bio:'Bio',chemistry:'Che',physics:'Phy',phy:'Phy',tquran:'T.Q',nazraquran:'N.Q',gk:'G.K',sstudies:'Geo & Hist.',geohist:'Geo & Hist.',heco:'H.Eco',agri:'Agri',education:'Education',healthphysicaledu:'Health & Physical Edu.',civics:'Civics',civis:'Civics',eco:'Eco.',sociology:'Sociology',stats:'Statistics',libsciecne:'Lib. Science',libscience:'Lib. Science',pakstudies:'P.S'};
export const clsKey=c=>{const k=String(c).toLowerCase().replace(/[^a-z0-9]/g,'');return {x:'10',ix:'9'}[k]||k};
export function subjects(cell){
 const t=String(cell??'').replace(/\s+/g,' ').replace(/geo\.?\s*\/\s*history/i,'geohist').trim();
 if(/practical/i.test(t))return [];
 return t.split('/').map(x=>x.trim()).filter(x=>x&&!/^[-_]+$/.test(x)).map(x=>MAP[x.toLowerCase().replace(/[^a-z()]/g,'')]||x);
}
// rows: array of arrays, first row = headings; toDate turns a cell into yyyy-mm-dd
export function parseGrid(rows,toDate){
 const head=rows[0]||[],out={},twice=[];
 rows.slice(1).forEach(r=>{const date=toDate(r[0]);if(!date)return;
  head.forEach((h,i)=>{if(i<2||!h)return;const c=out[clsKey(h)]??={};
   for(const s of subjects(r[i])){if(c[s]&&c[s]!==date)twice.push(`class ${h} ${s}`);c[s]=date}})});
 return {out,twice};
}
