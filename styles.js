// Look only. The choice is saved on this device; no database is touched.
(()=>{const list=[['','Classic'],['pill','Rounded'],['d3','3D'],['sharp','Sharp'],['soft','Soft'],['glow','Glow']],root=document.documentElement,app=document.getElementById('app');
let cur='';try{cur=localStorage.getItem('uiStyle')||''}catch(e){}
root.dataset.style=cur;
const add=()=>{const h=app.querySelector('header');if(!h||document.getElementById('stylepick'))return;
 const s=document.createElement('select');s.id='stylepick';s.title='Style';s.setAttribute('aria-label','Style');
 for(const [v,n] of list)s.add(new Option('Style: '+n,v,false,v===cur));
 s.onchange=()=>{cur=root.dataset.style=s.value;try{localStorage.setItem('uiStyle',cur)}catch(e){}};
 h.append(s)};
new MutationObserver(add).observe(app,{childList:true,subtree:true});add()})();
