// Visual effects only: site.js renders the pages, this file decorates them.
const still=matchMedia('(prefers-reduced-motion: reduce)').matches;
const main=document.getElementById('main');

const bar=document.body.appendChild(Object.assign(document.createElement('div'),{id:'bar',className:'noprint'}));
const up=document.body.appendChild(Object.assign(document.createElement('button'),{id:'up',className:'noprint',hidden:true,textContent:'↑'}));
up.setAttribute('aria-label','Back to top');
up.onclick=()=>scrollTo({top:0,behavior:still?'auto':'smooth'});
addEventListener('scroll',()=>{const max=document.documentElement.scrollHeight-innerHeight;bar.style.transform=`scaleX(${max>0?scrollY/max:0})`;up.hidden=scrollY<500},{passive:true});

// Letters and symbols of learning drifting upwards in the hero
function letters(hero){
 const c=document.createElement('canvas'),g=c.getContext('2d'),set=['ا','ب','پ','ع','A','B','C','π','√','+','★','✎'];
 c.setAttribute('aria-hidden','true');hero.prepend(c);
 let w=0,h=0,p=[];
 const size=()=>{w=c.width=hero.clientWidth;h=c.height=hero.clientHeight;
  p=Array.from({length:Math.min(34,w/32|0)},(_,i)=>({x:Math.random()*w,y:Math.random()*h,s:14+Math.random()*22,v:.2+Math.random()*.5,t:set[i%set.length],a:.12+Math.random()*.3}))};
 size();
 const draw=now=>{if(!c.isConnected)return;
  if(hero.clientWidth!==w)size();
  g.clearRect(0,0,w,h);
  for(const q of p){q.y-=q.v;if(q.y<-30){q.y=h+30;q.x=Math.random()*w}
   g.globalAlpha=q.a;g.fillStyle='#ffe9a3';g.font=`${q.s}px Georgia,serif`;g.fillText(q.t,q.x+Math.sin(now/1400+q.s)*14,q.y)}
  requestAnimationFrame(draw)};
 requestAnimationFrame(draw);
}

// Numbers count up when they come into view
function count(el){
 const m=el.textContent.trim().match(/^(\d+)(\D*)$/);if(!m)return;
 const end=+m[1],start=performance.now();
 const step=now=>{const k=Math.max(0,Math.min(1,(now-start)/1600));el.textContent=Math.round(end*(1-(1-k)**3))+m[2];if(k<1)requestAnimationFrame(step)};
 requestAnimationFrame(step);
}

const seen=new IntersectionObserver(list=>{for(const e of list){if(!e.isIntersecting)continue;
 seen.unobserve(e.target);
 if(e.target.tagName==='B')count(e.target);else e.target.classList.remove('rv')}},{rootMargin:'0px 0px -40px'});

function decorate(){
 if(still)return ticker();
 const hero=main.querySelector('.hero');if(hero&&!hero.querySelector('canvas'))letters(hero);
 for(const s of main.querySelectorAll(':scope>section')){
  if(s.getBoundingClientRect().top>innerHeight){s.classList.add('rv');seen.observe(s)}}
 main.querySelectorAll('.stats b').forEach(b=>seen.observe(b));
 ticker();
}

// Latest notice titles in a moving strip under the hero (home page)
function ticker(){
 const hero=main.querySelector('.hero');if(!hero||main.querySelector('.ticker'))return;
 const titles=[...main.querySelectorAll('.card .date + h3')];if(!titles.length)return;
 const t=document.createElement('div'),row=t.appendChild(document.createElement('div'));
 t.className='ticker noprint';
 for(const h of titles)row.appendChild(Object.assign(document.createElement('a'),{href:'#news',textContent:'★ '+h.textContent}));
 hero.after(t);
}

// Re-apply each time site.js draws a new page
new MutationObserver(decorate).observe(main,{childList:true});
decorate();
