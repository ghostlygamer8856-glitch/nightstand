// Nightstand: the feed of moving covers, the page-turning reader, the built-in narrator that reads
// every story with a voice for each character (narrator.js, voice/worker.js), the library, and adding stories. Shipped books are listed in library.js.
{
const $=i=>document.getElementById(i),root=document.documentElement,body=document.body,read=$('read'),flow=$('flow'),feed=$('feed'),au=$('au'),sea=$('sea');
const still=matchMedia('(prefers-reduced-motion:reduce)').matches;
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const mmss=s=>Math.floor(s/60)+':'+String(Math.floor(s%60)).padStart(2,'0');
const cap=(n,a,b)=>Math.max(a,Math.min(b,n));
const NUM='One Two Three Four Five Six Seven Eight Nine Ten Eleven Twelve Thirteen Fourteen Fifteen Sixteen Seventeen Eighteen Nineteen Twenty'.split(' ');
const chName=n=>'Chapter '+(NUM[n]||n+1);
/* hue, saturation, lightness first and last chapter, lamp, mark, title face */
const TONE={deep:[188,66,15.5,4,'#f2d479','#ee6a4c','Saira Stencil One'],snow:[208,34,20,8,'#f3cf8a','#cfe3ee','Six Caps'],city:[232,52,16,6,'#7ee8ff','#ff6fac','Dela Gothic One'],lake:[224,40,16,6,'#f4e3b0','#b9c7ff','Caprasimo'],dawn:[215,16,14,9,'#dfe6ee','#ff5a76','Oswald'],space:[238,40,15,6,'#ffd2a8','#ff9a7a','Dela Gothic One'],forest:[162,45,13,5,'#ecf08a','#9fd0a0','Caprasimo']};
const AMB={deep:'audio/sea.mp3',snow:'amb/wind.mp3',city:'amb/rain.mp3',lake:'amb/lake.mp3',dawn:'amb/city.mp3',space:'amb/city.mp3',forest:'amb/wind.mp3'};
let msgT;const say=(t,ms=4500)=>{$('msg').textContent=t;$('msg').hidden=false;clearTimeout(msgT);msgT=setTimeout(()=>$('msg').hidden=true,ms)};

/* what this device remembers */
let P={fs:19,look:'deep',sp:1,sea:'',vo:{},full:'1',src:'',books:{}};
try{const n=localStorage.getItem('nightstand'),o=JSON.parse(localStorage.getItem('molt')||'null');if(n)Object.assign(P,JSON.parse(n));else if(o){for(const k of['fs','look','sp','sea'])if(o[k]!=null)P[k]=o[k];P.books.molt={at:Math.max(0,o.at),ch:o.ch,t:o.t}}}catch(e){}
const save=()=>{try{localStorage.setItem('nightstand',JSON.stringify(P))}catch(e){}};

/* ---------- stories ---------- */
let mine=[],local=[],db=null,dbOff=false;const busy=new Set();
try{local=JSON.parse(localStorage.getItem('nightstand-own')||'[]')}catch(e){}
const own=()=>[...mine,...local.filter(l=>!mine.some(m=>m.id===l.id))].sort((a,b)=>b.at-a.at);
const books=()=>[...own(),...LIB];
const byId=id=>books().find(b=>b.id===id);
const store=async s=>{
  const d=JSON.parse(JSON.stringify(s));delete d.v;
  if(!db){local=[d,...local.filter(x=>x.id!==d.id)];try{localStorage.setItem('nightstand-own',JSON.stringify(local))}catch(e){say('This story is too big to save on this device.')}drawFeed();return}
  const{id,...rest}=d;await db.doc('stories/'+id).set(rest);
};
const useCap=(n,ms=9e3)=>window.claude?.use?Promise.race([Promise.resolve(window.claude.use(n)).catch(()=>null),new Promise(r=>setTimeout(()=>r(null),ms))]):Promise.resolve(null);
(async()=>{db=await useCap('db',6e4);if(!db)return;
  db.collection('stories').onSnapshot(q=>{mine=q.docs.map(d=>({...d.data(),id:d.id}));drawFeed()},()=>{})})();

/* ---------- the feed ---------- */
const kids=new Map();let order='';
const wordsOf=b=>b.words||(b.ch||[]).reduce((a,c)=>a+c.x.split(/\s+/).length,0);
const minsOf=b=>b.mins||Math.max(1,Math.round(wordsOf(b)/155));
const card=b=>{const T=TONE[b.scene]||TONE.deep,st=P.books[b.id]||{},n=b.count||(b.ch||[]).length,go=st.at>0||st.t>5||st.u>0,w=busy.has(b.id),un=b.plan&&n<b.plan.length&&!w,h=Math.floor(minsOf(b)/60),m=minsOf(b);
  return{T,html:`<div class="pane a"><h2 data-f="${T[6]}" class="${b.title.length>22?'long':''}" style="font-family:'${T[6]}',Impact,sans-serif">${esc(b.title)}</h2><p>${esc(b.hook||'')}</p><div class="go"><button class="main" data-do="listen">${go?'Keep listening':'Listen'}</button><button data-do="read">${go?'Keep reading':'Read'}</button></div><div class="hint"><svg class="i" viewBox="0 0 24 24"><path d="M6 9l6 6 6-6"/></svg></div></div>
<div class="pane b"><p>${esc(b.blurb||'')}</p><div class="meta">${w?`Writing chapter ${n+1} of ${b.plan.length}`:`${n} ${n===1?'chapter':'chapters'}, ${h?h+' hr '+m%60+' min':m+' min'}`}</div>${st.pc?`<div class="bar" role="img" aria-label="${Math.round(st.pc*100)}% read"><i style="width:${st.pc*100}%"></i></div>`:''}<div class="go"><button data-do="chapters">Chapters</button>${un?'<button class="main" data-do="more">Finish writing</button>':''}${b.own&&!w?`${!un?'<button data-do="next">Add a chapter</button>':''}<button data-do="del">Delete</button>`:''}</div></div>`}};
const drawFeed=()=>{const L=books(),keep=current();
  for(const[id,k]of kids)if(!L.some(b=>b.id===id)){k.el.remove();kids.delete(id)}
  L.forEach((b,i)=>{let k=kids.get(b.id);const{T,html}=card(b);
    if(!k){const el=document.createElement('section');el.className='bk';el.dataset.id=b.id;el.setAttribute('aria-label',b.title);el.innerHTML='<canvas aria-hidden="true"></canvas><div class="in"></div>';k={el,cv:el.firstChild,cx:el.firstChild.getContext('2d')};kids.set(b.id,k)}
    k.scene=SCENES[b.scene]?b.scene:'deep';k.el.style.setProperty('--l',T[4]);k.cv.style.filter=b.hue?`hue-rotate(${b.hue}deg)`:'';
    if(k.html!==html){k.html=html;k.el.lastChild.innerHTML=html}
    if(feed.children[i]!==k.el)feed.insertBefore(k.el,feed.children[i]||null)});
  const o=L.map(b=>b.id).join();if(o!==order){order=o;if(keep&&kids.has(keep.id))feed.scrollTo({top:kids.get(keep.id).el.offsetTop+keep.off,behavior:'instant'})}
  if(body.classList.contains('shelf'))drawShelf()};
const current=()=>{for(const[id,k]of kids){const off=feed.scrollTop-k.el.offsetTop;if(off>-innerHeight/2&&off<innerHeight*1.5)return{id,off}}return null};
const showBook=id=>{const k=kids.get(id);if(k)feed.scrollTo({top:k.el.offsetTop,behavior:'instant'})};
let px=0,py=0,tx=0,ty=0;
addEventListener('pointermove',e=>{tx=e.clientX/innerWidth*2-1;ty=e.clientY/innerHeight*2-1},{passive:true});
addEventListener('touchmove',e=>{const f=e.touches[0];tx=f.clientX/innerWidth*2-1;ty=f.clientY/innerHeight*2-1},{passive:true});
const t0=performance.now();let fr=0;
const paint=now=>{requestAnimationFrame(paint);
  if(document.hidden||!body.classList.contains('lib')||!$('black').hidden)return;
  px+=(tx-px)*.06;py+=(ty-py)*.06;const t=still?12:(now-t0)/1000+4;if(body.classList.contains('shelf'))return paintSmall(t);const top=feed.scrollTop,vh=innerHeight,vw=feed.clientWidth,d=Math.min(devicePixelRatio||1,1.8);
  for(const k of kids.values()){const rel=(top-k.el.offsetTop)/vh;if(rel<=-1||rel>=2)continue;
    const w=Math.round(vw*d),h=Math.round(vh*d);if(k.cv.width!==w||k.cv.height!==h){k.cv.width=w;k.cv.height=h}
    const z=Math.min(w/400,h/800);k.cx.setTransform(z,0,0,z,0,0);
    SCENES[k.scene](k.cx,w/z,h/z,t,cap(rel,0,1),still?0:px+Math.sin(t*.3)*.25,still?0:py)}};
requestAnimationFrame(paint);
feed.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;const id=b.closest('.bk').dataset.id,k=b.dataset.do;
  if(k==='listen')open(id,true);else if(k==='read')open(id);else if(k==='chapters')open(id).then(()=>toc());
  else if(k==='more')write({...byId(id)});else if(k==='next'){const s=JSON.parse(JSON.stringify(byId(id)));s.plan=[...(s.plan||s.ch.map(c=>({t:c.t,beat:''}))),{t:'',beat:'Carry the story on from where it stopped, with something new at stake.'}];write(s)}
  else if(k==='del'){$('delName').textContent=byId(id).title;$('delYes').dataset.id=id;$('dDel').showModal()}});
feed.addEventListener('keydown',e=>{const d=e.key==='ArrowDown'||e.key==='PageDown'?1:e.key==='ArrowUp'||e.key==='PageUp'?-1:0;if(d&&e.target===feed){e.preventDefault();feed.scrollTo({top:(Math.round(feed.scrollTop/innerHeight)+d)*innerHeight,behavior:still?'instant':'smooth'})}});
$('delNo').onclick=()=>$('dDel').close();
$('delYes').onclick=async()=>{const id=$('delYes').dataset.id;$('dDel').close();if(bk?.id===id){pause();bk=null;body.classList.remove('has')}
  local=local.filter(x=>x.id!==id);try{localStorage.setItem('nightstand-own',JSON.stringify(local))}catch(e){}
  if(db&&mine.some(m=>m.id===id))try{await db.doc('stories/'+id).delete()}catch(e){say('That didn’t delete. Try again in a moment.')}delete P.books[id];save();drawFeed()};

/* ---------- library tab ---------- */
let filt='all',word='';const small=new Map();
const tabTo=t=>{P.tab=t;save();body.classList.toggle('shelf',t==='lib');document.querySelectorAll('#tabsTop button').forEach(b=>{const y=b.dataset.w===t;b.classList.toggle('on',y);b.setAttribute('aria-selected',y)});if(t==='lib')drawShelf()};
const drawShelf=()=>{const pc=b=>P.books[b.id]?.pc||0,going=b=>{const s=P.books[b.id];return s&&(s.at>0||s.u>0||s.t>5)};
  const L=books().filter(b=>(filt==='all'||filt==='mine'&&b.own||filt==='going'&&going(b)&&pc(b)<.98||filt==='done'&&pc(b)>=.98)&&(b.title+' '+(b.hook||'')+' '+(b.blurb||'')).toLowerCase().includes(word));
  small.clear();$('grid').innerHTML=L.map(b=>{const T=TONE[b.scene]||TONE.deep;return`<div class="cell" data-id="${esc(b.id)}" style="--l:${T[4]}"><button class="cov" data-go="read" aria-label="Open ${esc(b.title)}"><canvas aria-hidden="true"></canvas><span class="${b.title.length>16?'long':''}" data-f="${T[6]}" style="font-family:'${T[6]}',Impact,sans-serif">${esc(b.title)}</span>${pc(b)?`<i style="width:${pc(b)*100}%"></i>`:''}</button><button class="pl" data-go="listen" aria-label="Listen to ${esc(b.title)}"><svg viewBox="0 0 24 24"><path d="M8 5l12 7-12 7z"/></svg></button><small>${busy.has(b.id)?'Being written':(b.count||b.ch.length)+' ch, '+(minsOf(b)>99?Math.round(minsOf(b)/60)+' hr':minsOf(b)+' min')}</small></div>`}).join('')||`<p class="none">${word?'Nothing matches that.':filt==='mine'?'Stories you add show up here. Tap + to add one.':'Nothing here yet.'}</p>`;
  $('grid').querySelectorAll('.cell').forEach(el=>{const b=byId(el.dataset.id),cv=el.querySelector('canvas');if(b.hue)cv.style.filter=`hue-rotate(${b.hue}deg)`;small.set(b.id,{cv,cx:cv.getContext('2d'),scene:SCENES[b.scene]?b.scene:'deep',n:0})})};
let turnN=0;const paintSmall=t=>{const a=[...small.values()],d=Math.min(devicePixelRatio||1,2);let k=0;for(let j=0;j<a.length&&k<2;j++){const x=a[turnN++%a.length],r=x.cv.getBoundingClientRect();if(x.n&&(r.bottom<0||r.top>innerHeight||still))continue;const w=Math.round(r.width*d),h=Math.round(r.height*d);if(!w)continue;if(x.cv.width!==w||x.cv.height!==h){x.cv.width=w;x.cv.height=h}
    const z=Math.min(w/400,h/620);x.cx.setTransform(z,0,0,z,0,0);SCENES[x.scene](x.cx,w/z,Math.max(800,h/z),t,.12,px*.6+Math.sin(t*.3)*.25,py*.5);x.n=1;k++}};
$('tabsTop').onclick=e=>{const w=e.target.closest('button')?.dataset.w;if(w)tabTo(w)};
$('chips').onclick=e=>{const f=e.target.dataset.x;if(!f)return;filt=f;$('chips').querySelectorAll('button').forEach(b=>{b.classList.toggle('on',b===e.target);b.setAttribute('aria-pressed',b===e.target)});drawShelf()};
$('find').oninput=e=>{word=e.target.value.trim().toLowerCase();drawShelf()};
$('grid').onclick=e=>{const b=e.target.closest('button');if(b)open(b.closest('.cell').dataset.id,b.dataset.go==='listen')};

/* ---------- turning a story into units ---------- */
const chunks=t=>{const o=[];for(const x of(t.match(/.+?[.?!:…]["”’)]*(?=\s|$)|.+$/g)||[]).map(x=>x.trim()).filter(Boolean)){const l=o.length-1;if(l>=0&&(o[l].length<55||x.length<28)&&o[l].length+x.length<240)o[l]+=' '+x;else o.push(x)}return o};
const fromText=s=>s.ch.map((c,n)=>{const b=[];let p=0;for(const para of c.x.split(/\n+/).map(x=>x.trim()).filter(Boolean)){if(/^([*#~_\-•]\s*){3,}$/.test(para))b.push(['s',p]);else for(const u of chunks(para.replace(/\*\*?([^*]+)\*\*?/g,'$1')))b.push(['p',p,u]);p++}return{t:c.t||chName(n),m:String(n+1),b}});
const cache={};
const loadBook=async b=>{if(b.own)return fromText(b);return cache[b.id]||(cache[b.id]=fetch(b.file).then(r=>{if(!r.ok)throw 0;return r.json()}).then(d=>d.ch||d).catch(e=>{delete cache[b.id];throw e}))};

/* ---------- reader ---------- */
let bk=null,C=[],U=[],first=[],S={at:0,ch:0,t:0,u:0},W=1,total=1,page=0,quiet=0;
const isLive=()=>!C[S.ch]?.a||(P.src!=='rec'&&Voice.state!=='bad');
const open=async(id,listen)=>{const b=byId(id);if(!b)return;
  if(bk?.id!==id||(b.own&&b.ch.length!==C.length)){
    let d;try{d=await loadBook(b)}catch(e){say('That story didn’t load. Check your connection and try again.');return}
    if(bk)pause();bk=b;C=d;S=P.books[id]=Object.assign({at:0,ch:0,t:0,u:0},P.books[id]);build();S.at=cap(S.at||0,0,U.length-1);S.ch=cap(S.ch||0,0,C.length-1);S.u=cap(S.u||0,0,U.length-1);if(!S.u&&S.t>5)S.u=unitAt(S.ch,S.t);live.reset();parts={};
    const T=TONE[b.scene]||TONE.deep;root.style.setProperty('--lamp',T[4]);root.style.setProperty('--mark',T[5]);root.style.setProperty('--face',`"${T[6]}"`);root.dataset.face=T[6];
    sea.src=AMB[b.scene]||AMB.deep;ready=-1;cur=-1;follow=true;
  }
  body.classList.remove('lib');layout();
  if(P.vset&&P.src!=='rec'&&Voice.state==='off')live.load().catch(()=>{});
  if(!isLive()&&ready<0)chap(S.ch,S.t,false);
  if(listen&&!want){if(isLive()){goPage(U[S.u].p,false);live.go(S.u)}else{goPage(U[find()].p,false);chap(S.ch,S.t,true)}}
  sync();read.focus({preventScroll:true})};
const home=()=>{body.classList.add('lib');body.classList.remove('bare');save();drawFeed();if(bk)showBook(bk.id);icon()};
const build=()=>{U=[];let h='';
  C.forEach((c,n)=>{const m=c.m||String(n+1);
    h+=`<section><div class="hd" data-u="${U.length}"><div class="num ${m.length>3?'w':''}">${esc(m)}${c.u?`<small>${esc(c.u)}</small>`:''}</div><h2>${esc(c.t)}</h2><span>${chName(n)}</span></div>`;U.push({c:n,s:c.h?.[0]||0,e:c.h?.[1]||0,hd:1,x:`${chName(n)}. ${/^chapter /i.test(c.t)?'':c.t+'.'}`});
    let p=-1,end='',brk=0;
    for(const[k,q,t,s,e,w]of c.b){if(q!==p){h+=end;end='';p=q;
        if(k==='s'){h+='<div class="sc"></div>';brk=1;continue}
        if(k==='k'){h+=`<div class="kn" data-u="${U.length}" role="img" aria-label="Three knocks"><i></i><i></i><i></i></div>`;U.push({c:n,s,e,x:'',p:0,q,k:1});continue}
        h+=k==='r'?'<p class="ra">':'<p>';end='</p>'}
      h+=`<span class="c" data-u="${U.length}">${esc(t)}</span> `;U.push({c:n,s:s||0,e:e||0,x:t,q,w:k==='r'?w||'':undefined,sc:brk});brk=0}
    h+=end;if(n===C.length-1)h+=`<div class="end" id="fin" style="break-before:column"><h2>The end</h2><p>Sleep well.</p><button id="again">Back to your stories</button></div>`;h+='</section>'});
  flow.innerHTML=h;flow.querySelectorAll('[data-u]').forEach(e=>U[e.dataset.u].el=e);first=C.map((c,n)=>U.findIndex(u=>u.c===n));$('again').onclick=home};
const goPage=(p,smooth)=>{p=cap(p,0,total-1);quiet=Date.now()+(smooth?700:150);read.scrollTo({left:p*W,behavior:smooth&&!still?'smooth':'instant'});settle(p)};
const leftOf=r=>Math.floor((r.left+read.scrollLeft-read.getBoundingClientRect().left+2)/W);
const layout=()=>{if(!U.length)return;W=read.clientWidth;const w=Math.min(W-52,620),g=W-w;
  flow.style.cssText=`left:${g/2}px;width:${w}px;column-width:${w}px;column-gap:${g}px`;read.querySelectorAll('.snap').forEach(e=>e.remove());
  U.forEach(u=>u.p=leftOf(u.el.getBoundingClientRect()));total=leftOf($('fin').getBoundingClientRect())+1;
  const f=document.createDocumentFragment();for(let i=0;i<total;i++){const d=document.createElement('div');d.className='snap';d.style.cssText=`left:${i*W}px;width:${W}px`;f.append(d)}read.append(f);
  goPage(U[S.at].p,false)};
const unitOn=p=>{let i=U.findIndex(u=>u.p===p);if(i<0){i=U.findIndex(u=>u.p>p);i=i<0?U.length-1:Math.max(0,i-1)}return i};
const settle=p=>{page=p;const i=unitOn(p);S.at=i;S.pc=total>1?p/(total-1):1;save();const c=U[i].c,a=U[first[c]].p,z=c<C.length-1?U[first[c+1]].p:total-1;
  $('where').textContent=p===total-1?'The end':`${C[c].t}, page ${p-a+1} of ${z-a}`;tint(c);pill()};
const tint=c=>{const T=TONE[bk.scene]||TONE.deep,k=C[c].k??(C.length>1?c/(C.length-1):0);root.style.setProperty('--bg',`hsl(${T[0]+(bk.hue||0)} ${T[1]}% ${T[2]+(T[3]-T[2])*k}%)`);root.style.setProperty('--bar',`hsl(${T[0]+(bk.hue||0)} ${T[1]}% ${(T[2]+(T[3]-T[2])*k)*.58}%)`)};
let st;read.addEventListener('scroll',()=>{clearTimeout(st);st=setTimeout(()=>{const p=Math.round(read.scrollLeft/W);if(!U.length)return;const user=Date.now()>quiet;if(p!==page||user){settle(p);if(user)follow=onPage(p);pill()}},90)});
['touchstart','wheel'].forEach(e=>read.addEventListener(e,()=>{quiet=0},{passive:true}));

/* ---------- shared player state ---------- */
let cur=-1,follow=true,ready=-1,want=false,sleepAt=0,sleepCh=false,drag=false,lock=null;
const unitAt=(c,t)=>{let i=first[c];while(i+1<U.length&&U[i+1].c===c&&U[i+1].s<=t+.05)i++;return i};
const find=()=>isLive()?cap(S.u,0,U.length-1):unitAt(S.ch,S.t);
const narrPage=i=>{const u=U[i];if(u.hd)return u.p;const r=u.el.getClientRects();if(r.length<2)return u.p;
  const f=isLive()?live.frac:(S.t-u.s)/(u.e-u.s||1);return leftOf(r[cap(Math.floor(f*r.length),0,r.length-1)])};
const onPage=p=>{const i=find();return U[i].p===p||narrPage(i)===p};
const sync=()=>{if(!bk||!U.length)return;const i=find(),l=isLive();
  if(i!==cur){if(cur>=0)U[cur]?.el.classList.remove('on');cur=i}
  U[i].el.classList.toggle('on',want&&!U[i].hd&&(l?!live.wait:!bk.est&&S.t<U[i].e+.5));
  const k=l?(i-first[S.ch])/Math.max(1,U.filter(u=>u.c===S.ch).length-1):S.t/C[S.ch].len;if(!drag)$('seek').value=k*1000;
  $('seek').setAttribute('aria-valuetext',l?Math.round(k*100)+'%':mmss(S.t)+' of '+mmss(C[S.ch].len));$('now').textContent=`${bk.title}: ${C[S.ch].t}`;
  if(want&&follow&&!body.classList.contains('lib')){const p=narrPage(i);if(p!==page&&Date.now()>quiet)goPage(p,!document.hidden)}
  pill();if(sleepAt){const r=sleepAt-Date.now();if(r<=0)doze();else if(r<8000)try{au.volume=Math.max(.05,r/8000)}catch(e){}}};
const pill=()=>{$('pill').hidden=!(want&&!follow)||body.classList.contains('lib')};
const icon=()=>{$('pi').setAttribute('d',want?'M6 4h4.5v16H6zM13.5 4H18v16h-4.5z':'M7 4l14 8-14 8z');$('play').setAttribute('aria-label',want?'Pause':'Play');$('play').style.opacity=want&&(isLive()?live.wait:ready!==S.ch)?.55:1;if(!want&&cur>=0)U[cur]?.el.classList.remove('on');if(want)body.classList.add('has');pill()};
const pause=()=>{want=false;au.pause();sea.pause();live.hold();icon();sync();save();try{lock?.release()}catch(e){}lock=null};
const doze=()=>{pause();setSleep(0);try{au.volume=1}catch(e){}};
const began=async()=>{if(P.sea)sea.play().catch(()=>{});if(!lock)try{lock=await navigator.wakeLock.request('screen')}catch(e){lock=null}};
const done=()=>{pause();S.u=0;S.t=0;S.ch=0;ready=-1;if(!body.classList.contains('lib'))goPage(total-1,true);save()};

/* recorded narrator: one audio file per chapter */
const blobs={},grab=(u)=>blobs[u]||(blobs[u]=fetch(u).then(r=>{if(!r.ok)throw 0;return r.blob()}).then(b=>URL.createObjectURL(b)).catch(()=>{delete blobs[u];return u}));
const play=()=>{want=true;icon();if(ready!==S.ch)return;au.playbackRate=P.sp;au.play().then(began).catch(()=>{want=false;icon()});if(C[S.ch+1]?.a)grab(C[S.ch+1].a)};
const chap=(n,t,go)=>{if(!C[n].a||(P.src!=='rec'&&Voice.state!=='bad')){S.ch=n;if(go)live.go(first[n]);else{live.reset();S.u=first[n];sync()}return}
  live.reset();au.loop=false;
  S.ch=n;S.t=t;if(go)want=true;const id=bk.id;
  if(ready===n){au.currentTime=t;if(go)play();sync();return}
  au.pause();ready=-1;icon();
  grab(C[n].a).then(u=>{if(S.ch!==n||bk?.id!==id)return;ready=n;au.src=u;au.addEventListener('loadedmetadata',()=>{au.currentTime=S.t;au.playbackRate=P.sp;sync();if(want)play()},{once:true});au.load();
    try{navigator.mediaSession.metadata=new MediaMetadata({title:C[n].t,artist:bk.title,album:'Nightstand'})}catch(e){}})};
au.addEventListener('timeupdate',()=>{if(ready===S.ch&&!isLive()&&!au.seeking){S.t=au.currentTime;sync();if(Math.floor(S.t)%5===0)save()}});
setInterval(()=>{if(!want)return;if(isLive())live.tick();else if(!au.paused&&ready===S.ch){S.t=au.currentTime;sync()}},150);
au.addEventListener('ended',()=>{if(isLive())return live.next();const n=S.ch+1;if(sleepCh){doze();if(n<C.length)chap(n,0,false);return}if(n<C.length)chap(n,0,true);else done()});
au.addEventListener('pause',()=>{if(want&&!au.ended&&!au.seeking&&(isLive()?live.now:ready===S.ch))setTimeout(()=>{if(want&&au.paused&&!au.ended&&(isLive()?live.now:ready===S.ch))pause()},400)});

/* built-in narrator: makes the sound on this device a little ahead of where you are, and plays it in blocks */
let parts={};
const autoCast=b=>b._cast||(b._cast=Cast.auto((b.ch||[]).map(c=>c.x).join('\n'),narrOf(b)));
const narrOf=b=>P.vo[b.id]??b.narr??[4,5,0,8][[...b.id].reduce((a,c)=>a+c.charCodeAt(0),0)%4];
const pieces=i=>{const c=U[i].c;if(!parts[c]){const ps=[],m=[];let q=null;U.forEach((u,j)=>{if(u.c!==c||u.hd||u.k)return;if(u.q!==q){ps.push({units:[],who:u.w});m.push([]);q=u.q}ps.at(-1).units.push(u.x);m.at(-1).push(j)});
    const o={};Cast.chapter(ps,bk.cast||autoCast(bk),narrOf(bk),!!P.full).forEach((us,a)=>us.forEach((x,b)=>o[m[a][b]]=x));parts[c]=o}
  return U[i].hd?[{x:U[i].x,v:narrOf(bk)}]:parts[c][i]||[]};
const SR=44100;
const wav=list=>{const n=list.reduce((a,x)=>a+x.length,0),b=new ArrayBuffer(44+n*2),d=new DataView(b),t=(p,x)=>[...x].forEach((c,i)=>d.setUint8(p+i,c.charCodeAt(0)));t(0,'RIFF');d.setUint32(4,36+n*2,true);t(8,'WAVEfmt ');d.setUint32(16,16,true);d.setUint16(20,1,true);d.setUint16(22,1,true);d.setUint32(24,SR,true);d.setUint32(28,SR*2,true);d.setUint16(32,2,true);d.setUint16(34,16,true);t(36,'data');d.setUint32(40,n*2,true);
  const o=new Int16Array(b,44);let p=0;for(const x of list)for(let i=0;i<x.length;i++){const v=x[i];o[p++]=32767*(v>.8?.8+.18*Math.tanh((v-.8)*4):v<-.8?-.8+.18*Math.tanh((v+.8)*4):v)}return URL.createObjectURL(new Blob([b],{type:'audio/wav'}))};
const level=(x,to)=>{let s=0,n=0;for(let i=0;i<x.length;i+=3){const a=Math.abs(x[i]);if(a>.008){s+=a*a;n++}}const g=Math.min(9,to/(Math.sqrt(s/(n||1))||1));for(let i=0;i<x.length;i++)x[i]*=g;return x};
const trimS=x=>{let a=0,b=x.length-1;while(a<b&&Math.abs(x[a])<.006)a++;while(b>a&&Math.abs(x[b])<.006)b--;return x.slice(Math.max(0,a-900),Math.min(x.length,b+2200))};
const radio=x=>{const o=new Float32Array(x.length);let l1=0,l2=0,h1=0,h2=0,p1=0,p2=0;for(let i=0;i<x.length;i++){h1=.95*(h1+x[i]-p1);p1=x[i];h2=.95*(h2+h1-p2);p2=h1;l1+=.32*(h2-l1);l2+=.32*(l1-l2);o[i]=Math.tanh(l2*9)*.4+(Math.random()-.5)*.006}return o};
const live={job:0,q:0,busy:false,wait:false,frac:0,now:null,queue:[],buf:null,held:-1,knock:null,url:null,
  load(){return Voice.setup().then(()=>{$('msg').hidden=true})},
  reset(){Voice.drop(this.job);this.job++;this.queue.forEach(b=>URL.revokeObjectURL(b.url));this.queue=[];this.buf=null;this.now=null;this.held=-1;this.busy=false},
  /* a phone only lets sound start from a tap, so start a silent loop now and swap the real sound in when it's ready */
  arm(){this.quiet=this.quiet||wav([new Float32Array(SR/2)]);au.loop=true;au.src=this.quiet;au.play().catch(()=>{})},
  hold(){this.held=this.now?S.u:-1},
  async go(i){i=cap(i,0,U.length-1);follow=true;
    if(this.held===i&&this.now){this.held=-1;want=true;icon();au.playbackRate=P.sp;au.play().then(began).catch(()=>pause());return this.pump()}
    if(Voice.state==='off'&&!P.vset){S.u=i;S.ch=U[i].c;$('vRec').hidden=!C[S.ch].a;$('dVoice').showModal();return}
    this.reset();const my=this.job;want=true;S.u=i;S.ch=U[i].c;this.q=i;this.wait=true;this.arm();icon();sync();began();this.meta();
    if(Voice.state!=='ready'){try{await this.load()}catch(e){if(this.job!==my)return;return this.broken()}if(this.job!==my||!want)return}
    this.pump()},
  broken(){this.wait=false;au.loop=false;if(C[S.ch].a){say('The narrator couldn’t start on this device, so this is the recording.');ready=-1;chap(S.ch,U[S.u].s,true)}else if(window.speechSynthesis){say('The narrator couldn’t start here, so this is your device’s own voice.');this.dev(S.u,this.job)}else{pause();say('The narrator couldn’t start on this device.')}},
  ahead(){return this.queue.reduce((a,b)=>a+b.len,0)+(this.now?Math.max(0,this.now.len-au.currentTime):0)+(this.buf?.len||0)},
  async pump(){if(this.busy||this.q>=U.length||Voice.state!=='ready'||this.ahead()>(want?150:20))return;const my=this.job,i=this.q,u=U[i],T=bk.pace||1;this.busy=true;let out=[];
    try{if(u.k)out=[await this.sfx()];else for(const p of pieces(i)){let x=trimS(level(await Voice.say(p.x,p.v,(p.radio?.98:.98)*(p.v===narrOf(bk)?T:Math.max(T,.92)),my,7+p.v),.1));if(this.job!==my)return;if(p.radio)x=radio(x);if(out.length)out.push(new Float32Array(SR*.05|0));out.push(x)}}
    catch(e){if(this.job!==my)return;this.busy=false;if(Voice.state==='bad')return this.broken();out=[]}
    if(this.job!==my)return;
    const v=U[i-1],gap=(u.hd?.7:!v||v.hd?.95:u.sc?1.5:v.k?.3:u.q!==v.q?.4:.12)/T,b=this.buf||(this.buf={list:[],len:0,units:[]}),g=b.units.length||this.now||this.queue.length?gap:.08;
    b.list.push(new Float32Array(SR*g|0));b.len+=(SR*g|0)/SR;const s=b.len;out.forEach(x=>{b.list.push(x);b.len+=x.length/SR});b.units.push({i,s,e:b.len});this.q=i+1;this.busy=false;
    const dry=!this.now&&!this.queue.length;if(b.len>=(dry?5:24)||this.q>=U.length){b.url=wav(b.list);b.list=null;this.queue.push(b);this.buf=null;if(dry&&want)this.next()}
    this.pump()},
  next(){if(this.now)URL.revokeObjectURL(this.now.url);const b=this.now=this.queue.shift()||null;
    if(!b){if(this.q>=U.length&&!this.buf&&!this.busy)return done();if(this.buf?.len>1){const f=this.buf;f.url=wav(f.list);this.queue.push(f);this.buf=null;return this.next()}this.wait=true;icon();this.arm();this.pump();return}
    this.wait=false;au.loop=false;au.src=b.url;au.playbackRate=au.defaultPlaybackRate=P.sp;au.play().catch(()=>{if(want)pause()});icon();this.pump()},
  tick(){if(!this.now)return;const t=au.currentTime;let u=this.now.units[0];for(const x of this.now.units)if(x.s<=t+.03)u=x;this.frac=cap((t-u.s)/(u.e-u.s||1),0,1);
    if(u.i!==S.u){const c=U[u.i].c;if(sleepCh&&c!==S.ch){S.ch=c;S.u=u.i;this.reset();doze();return}if(c!==S.ch){S.ch=c;this.meta()}S.u=u.i;save();this.pump()}sync()},
  to(i){const x=this.now?.units.find(u=>u.i===i);if(x&&want){au.currentTime=x.s;S.u=i;this.tick()}else if(want)this.go(i);else{this.reset();S.u=i;S.ch=U[i].c;sync()}},
  async sfx(){if(!this.knock){const b=await(await fetch('sfx/knock.mp3')).arrayBuffer(),c=new(window.OfflineAudioContext||window.webkitOfflineAudioContext)(1,1,SR);this.knock=(await new Promise((ok,no)=>c.decodeAudioData(b,ok,no))).getChannelData(0).slice()}return this.knock.slice()},
  meta(){try{navigator.mediaSession.metadata=new MediaMetadata({title:C[S.ch].t,artist:bk.title,album:'Nightstand'})}catch(e){}},
  dev(i,my){if(this.job!==my||!want)return;if(i>=U.length)return done();S.u=i;S.ch=U[i].c;sync();if(!U[i].x)return this.dev(i+1,my);const u=new SpeechSynthesisUtterance(U[i].x);u.rate=P.sp*.95;u.lang='en-US';u.onend=()=>this.dev(i+1,my);u.onerror=()=>{if(want)pause()};speechSynthesis.speak(u)}
};
Voice.on=p=>{if((want&&isLive())||!$('dVoice').hidden&&P.vset)if(want)say(p<1?`Getting the narrator ready, ${Math.round(p*100)}%`:'Warming up the narrator',2e4)};
$('vGo').onclick=()=>{P.vset=1;P.src='';save();$('dVoice').close();live.go(S.u)};
$('vRec').onclick=()=>{P.src='rec';save();looks();$('dVoice').close();ready=-1;chap(S.ch,U[S.u].s,true)};
/* hear a voice before choosing it */
const taste=async v=>{if(Voice.state!=='ready')return;const a=taste.a=taste.a||new Audio();a.src=live.quiet=live.quiet||wav([new Float32Array(SR/2)]);a.play().catch(()=>{});try{const x=await Voice.say(`This is how ${bk.title} sounds when I read it.`,v,.98*(bk.pace||1),-1,7+v);a.src=wav([level(x,.1)]);a.play().catch(()=>{})}catch(e){}};

/* ---------- controls ---------- */
/* Play starts from the page you are looking at, unless the narrator was already on it */
const start=()=>{if(want)return pause();follow=true;const lib=body.classList.contains('lib');
  if(page===total-1&&!lib)return chap(0,0,true);
  if(lib||onPage(page)){if(isLive())live.go(S.u);else chap(S.ch,S.t,true);return}
  const i=unitOn(page),u=U[i];S.ch=u.c;if(isLive())live.go(i);else chap(u.c,u.s,true)};
const skip=d=>{follow=true;if(isLive())live.to(cap(S.u+(d<0?-2:2),0,U.length-1));else chap(S.ch,cap(S.t+d,0,C[S.ch].len-1),want);if(!want&&!body.classList.contains('lib'))goPage(narrPage(find()),true)};
try{const m=navigator.mediaSession;m.setActionHandler('play',()=>start());m.setActionHandler('pause',pause);m.setActionHandler('seekbackward',()=>skip(-15));m.setActionHandler('seekforward',()=>skip(15));m.setActionHandler('nexttrack',()=>S.ch+1<C.length&&chap(S.ch+1,0,true));m.setActionHandler('previoustrack',()=>chap(Math.max(0,S.ch-1),0,true))}catch(e){}
$('seek').oninput=()=>{drag=true};$('seek').onchange=e=>{drag=false;follow=true;const k=e.target.value/1000;if(isLive()){const n=U.filter(u=>u.c===S.ch).length,i=first[S.ch]+Math.round(k*(n-1));live.to(i)}else{S.t=k*C[S.ch].len;chap(S.ch,S.t,want)}goPage(narrPage(find()),false)};
$('play').onclick=start;$('bBack').onclick=()=>skip(-15);$('bFwd').onclick=()=>skip(15);$('bHome').onclick=home;
$('now').onclick=()=>{body.classList.remove('lib');layout();follow=true;goPage(narrPage(find()),false)};
$('pill').onclick=()=>{follow=true;goPage(narrPage(find()),true)};
read.addEventListener('click',e=>{if(e.target.closest('button'))return;const x=e.clientX/innerWidth;if(x<.28)turn(-1);else if(x>.72)turn(1);else body.classList.toggle('bare')});
const turn=d=>{goPage(page+d,true);follow=onPage(page);pill()};
addEventListener('keydown',e=>{if(!$('black').hidden){light();return}if(document.querySelector('dialog[open]')||e.target.matches('input,textarea')||body.classList.contains('lib'))return;
  if(e.key==='ArrowRight'||e.key==='PageDown'){e.preventDefault();turn(1)}else if(e.key==='ArrowLeft'||e.key==='PageUp'){e.preventDefault();turn(-1)}else if(e.key==='Escape')home();else if(e.key===' '&&!e.target.matches('button')){e.preventDefault();start()}});
document.querySelectorAll('dialog').forEach(d=>d.addEventListener('click',e=>{if(e.target===d)d.close()}));
const toc=()=>{const c=U[unitOn(page)].c;$('toc').innerHTML=C.map((b,n)=>`<button data-n="${n}" class="${n===c?'on':''}"><b>${esc(b.m||n+1)}${b.u==='m'?' m':''}</b>${esc(b.t)}<i>${Math.max(1,Math.round(b.len?b.len/60:b.b.reduce((a,x)=>a+(x[2]||'').length,0)/900))} min</i></button>`).join('');$('dToc').showModal()};
$('bToc').onclick=toc;$('toc').onclick=e=>{const b=e.target.closest('button');if(!b)return;const n=+b.dataset.n;$('dToc').close();follow=true;goPage(U[first[n]].p,false);chap(n,0,want)};
const looks=()=>{root.dataset.look=P.look;root.style.setProperty('--fs',P.fs+'px');const on=(q,k,v)=>document.querySelectorAll(q+' button').forEach(b=>{const y=b.dataset[k]===String(v);b.classList.toggle('on',y);b.setAttribute('aria-pressed',y)});on('#looks','l',P.look);on('#speeds','v',P.sp);on('#seaSet','s',P.sea);on('#fullSet','f',P.full);on('#srcSet','r',P.src);if(bk)on('#voices','o',narrOf(bk))};
$('voices').innerHTML=NARRATORS.map(([n,v])=>`<button data-o="${v}">${n}</button>`).join('');
$('bLook').onclick=()=>{$('srcBox').hidden=!C[S.ch].a;$('voiceBox').hidden=P.src==='rec'&&!!C[S.ch].a;looks();$('dLook').showModal()};
const size=d=>{P.fs=cap(P.fs+d,15,30);looks();layout();save()};$('sMinus').onclick=()=>size(-1.5);$('sPlus').onclick=()=>size(1.5);
$('looks').onclick=e=>{const l=e.target.dataset.l;if(l){P.look=l;looks();save()}};
$('speeds').onclick=e=>{const v=+e.target.dataset.v;if(!v)return;P.sp=v;au.playbackRate=au.defaultPlaybackRate=v;looks();save()};
const recast=()=>{parts={};looks();save();const i=S.u;if(want&&isLive()){live.reset();live.go(i)}else live.reset()};
$('voices').onclick=e=>{const o=e.target.dataset.o;if(o==null)return;P.vo[bk.id]=+o;delete bk._cast;recast();if(!want)taste(+o)};
$('fullSet').onclick=e=>{const f=e.target.dataset.f;if(f==null)return;P.full=f;recast()};
$('srcSet').onclick=e=>{const x=e.target.dataset.r;if(x==null||x===P.src)return;const go=want,i=find(),t=U[i].s;pause();live.reset();P.src=x;S.u=i;S.t=t;ready=-1;looks();save();$('voiceBox').hidden=x==='rec';if(go){if(isLive())live.go(i);else chap(U[i].c,t,true)}else if(!isLive())chap(U[i].c,t,false)};
$('seaSet').onclick=e=>{const s=e.target.dataset.s;if(s==null)return;P.sea=s;looks();save();if(s&&want)sea.play().catch(()=>{});if(!s)sea.pause()};
const setSleep=m=>{sleepCh=m==='ch';sleepAt=+m?Date.now()+m*6e4:0;$('bSleep').style.color=+m||m==='ch'?'var(--lamp)':'';document.querySelectorAll('[data-m]').forEach(b=>{const y=+m||m==='ch'?b.dataset.m===String(m):b.dataset.m==='0';b.classList.toggle('on',y);b.setAttribute('aria-pressed',y)})};setSleep(0);
$('bSleep').onclick=()=>{$('sleepNow').textContent=sleepAt?`Stops in about ${Math.ceil((sleepAt-Date.now())/6e4)} min`:sleepCh?'Stops at the end of this chapter':'Stop the story after';$('dSleep').showModal()};
$('dSleep').addEventListener('click',e=>{const m=e.target.dataset.m;if(m){setSleep(m==='0'?0:m);if(m!=='0'&&!want)start();setTimeout(()=>$('dSleep').close(),380)}});
/* dark mode: a black screen, one tap brings it back, the story keeps playing */
const light=()=>{$('black').hidden=true;$('black').classList.remove('fade');try{if(document.fullscreenElement)document.exitFullscreen()}catch(e){}};
$('bDark').onclick=()=>{$('black').hidden=false;requestAnimationFrame(()=>requestAnimationFrame(()=>$('black').classList.add('fade')));try{root.requestFullscreen?.().catch(()=>{})}catch(e){}};
$('black').onclick=light;

/* ---------- adding stories ---------- */
let tab='ask',len=5,cov='',sample=null;
const pick=(box,k,f)=>$(box).onclick=e=>{const b=e.target.closest('button');if(!b)return;$(box).querySelectorAll('button').forEach(x=>x.classList.toggle('on',x===b));f(b.dataset[k])};
pick('tabs','t',v=>{tab=v;$('tAsk').hidden=v!=='ask';$('tOwn').hidden=v!=='own';$('bMake').textContent=v==='ask'?'Write it':'Add it';note()});pick('lens','n',v=>len=+v);pick('covers','c',v=>cov=v);
const note=()=>{$('addNote').textContent=(tab==='ask'?'Claude writes it chapter by chapter, using your own Claude usage. Keep the app open while it writes. ':'')+'The narrator can read it as soon as it’s added, with a voice for each character.'+(db?'':' Until saving connects, new stories stay on this device.')};
const drafts=['fIdea','fName','fText'];try{const d=JSON.parse(localStorage.getItem('nightstand-draft')||'{}');drafts.forEach(i=>$(i).value=d[i]||'')}catch(e){}
const keepDraft=()=>{try{localStorage.setItem('nightstand-draft',JSON.stringify(Object.fromEntries(drafts.map(i=>[i,$(i).value]))))}catch(e){}};drafts.forEach(i=>$(i).addEventListener('input',keepDraft));
$('bAdd').onclick=()=>{note();$('dAdd').showModal()};
$('fFile').onchange=async e=>{const f=e.target.files[0];if(!f)return;$('fText').value=await f.text();if(!$('fName').value)$('fName').value=f.name.replace(/\.\w+$/,'');keepDraft()};
const guess=t=>{const s=t.toLowerCase(),K={deep:/\b(ocean|sea|crab|submarine|underwater|diver|abyss|reef)/g,snow:/\b(snow|ice|winter|blizzard|frozen|mountain)/g,city:/\b(city|neon|rain|street|lightning|power|train)/g,lake:/\b(lake|moon|boat|dream|sleep|gentle|river)/g,dawn:/\b(heist|bank|robber|cops?|police|crew|car|getaway|gang)/g,space:/\b(space|planet|ship|star|alien|galaxy|orbit)/g,forest:/\b(forest|woods|tree|wolf|witch|village|cabin|monster)/g};
  return Object.entries(K).map(([k,r])=>[(s.match(r)||[]).length,k]).sort((a,b)=>b[0]-a[0])[0][1]};
const newId=()=>'s'+Date.now().toString(36)+Math.random().toString(36).slice(2,6);
const parse=t=>{const o=[];let c=null;for(const l of t.replace(/\r/g,'').split('\n')){const m=l.trim();if(m.length<90&&/^(#{1,3}\s+\S|(chapter|part|prologue|epilogue)\b)/i.test(m)&&!/[.!?]["”]?$/.test(m.replace(/^\S+\s+\S+\.\s/,''))){const n=m.replace(/^#+\s*/,'');c={t:n.replace(/^(chapter|part)\s+[\w-]+\s*[:.–—-]\s*/i,'')||n,x:''};o.push(c)}else{if(!c){if(!m)continue;c={t:'',x:''};o.push(c)}c.x+=l+'\n'}}
  const r=o.filter(x=>x.x.trim());if(r.length===1&&r[0].x.split(/\s+/).length>2400){const ps=r[0].x.split(/\n+/);const out=[];let b='',w=0;for(const p of ps){b+=p+'\n';w+=p.split(/\s+/).length;if(w>1300){out.push({t:'Part '+(NUM[out.length]||out.length+1),x:b});b='';w=0}}if(b.trim())out.push({t:'Part '+(NUM[out.length]||out.length+1),x:b});return out}
  r.forEach((x,i)=>{if(!x.t)x.t=r.length===1?'The story':'Opening'});return r};
$('bMake').onclick=async()=>{
  if(tab==='own'){const ch=parse($('fText').value);if(!ch.length){say('Paste a story first.');return}const all=ch.map(c=>c.x).join(' ').trim();
    const s={id:newId(),own:true,at:Date.now(),title:$('fName').value.trim().slice(0,80)||'Untitled story',hook:'',blurb:all.slice(0,150).replace(/\s+\S*$/,'')+'…',scene:cov||guess(all),hue:cov?0:[0,20,-20,40][Math.floor(Math.random()*4)],ch};
    $('bMake').disabled=true;try{await store(s);$('fName').value=$('fText').value='';$('fFile').value='';keepDraft();$('dAdd').close();land(s.id)}catch(e){say('That didn’t save. If it’s very long, try adding it in two halves.')}$('bMake').disabled=false;return}
  const idea=$('fIdea').value.trim()||'Surprise me with something good for late at night.';$('bMake').disabled=true;$('bMake').textContent='Planning the story';
  try{sample=sample||await useCap('sample',12e3);if(!sample)throw{code:'none'};
    const p=await sample.json(`Plan an original short story for a storytelling app where it will be read aloud. The reader's idea: ${JSON.stringify(idea)}\nInvent your own characters, places and creatures; if the idea names an existing game, show or book, keep only its mood. Exactly ${len} chapters, with a real hook, rising stakes, a turn the reader won't see coming, and an ending that lands. Avoid stock names and stock twists.\nReply with JSON only: {"title":"1 to 4 words","hook":"one line under 12 words that makes someone press play","blurb":"2 or 3 short sentences with no spoilers","scene":"one of deep, snow, city, lake, dawn, space, forest (the closest cover: deep sea, snowfield, neon city, moonlit lake, heist at sunrise, space, dark woods)","voice":"who tells it and in what tone","chapters":[{"t":"chapter title, 1 to 4 words","beat":"what happens, 2 or 3 sentences"}]}`);
    if(!p?.chapters?.length)throw{code:'bad'};
    const s={id:newId(),own:true,at:Date.now(),title:String(p.title).slice(0,80),hook:String(p.hook||'').slice(0,140),blurb:String(p.blurb||'').slice(0,500),scene:cov||(SCENES[p.scene]?p.scene:'forest'),hue:0,voice:String(p.voice||''),idea,plan:p.chapters.slice(0,12).map(c=>({t:String(c.t||''),beat:String(c.beat||'')})),ch:[]};
    $('fIdea').value='';keepDraft();$('dAdd').close();write(s,true)
  }catch(e){say(e?.code==='not_granted'?'You’ll need to allow Claude for this app to write stories.':e?.code==='rate_limited'?'You’ve hit your Claude limit for now. Try again later.':e?.code==='none'?'Story writing isn’t available here. You can still paste one in.':'The plan didn’t come through. Try again.',6000)}
  $('bMake').disabled=false;$('bMake').textContent='Write it'};
const land=id=>setTimeout(()=>{tabTo('cov');showBook(id)},350);
const write=async(s,fresh)=>{if(busy.has(s.id))return;s=JSON.parse(JSON.stringify(s));busy.add(s.id);
  try{sample=sample||await useCap('sample',12e3);if(!sample)throw{code:'none'};
    if(!s.ch.length&&fresh){local=[s,...local];drawFeed();land(s.id)}else drawFeed();
    while(s.ch.length<s.plan.length){const n=s.ch.length,pl=s.plan[n],last=s.ch[n-1];
      const r=await sample(`You are writing chapter ${n+1} of ${s.plan.length} of an original story called "${s.title}". It will be read aloud at night.\nTold by: ${s.voice||'keep the voice of the text so far'}\nThe whole plan:\n${s.plan.map((c,i)=>`${i+1}. ${c.t}: ${c.beat}`).join('\n')}\n\n${last?'The chapter before this one:\n'+last.x.slice(-9000)+'\n\n':''}Write chapter ${n+1} now, ${pl.beat}\nAbout 750 to 950 words. Plain, vivid, concrete sentences that sound good out loud. Lots of dialogue where it fits. Specific details over big adjectives. ${n+1<s.plan.length?'End on a pull into the next chapter.':'This is the last chapter, so land the ending.'}\n${pl.t?'Start straight with the story: no title, no notes, no markdown.':'First line: only a chapter title of 1 to 4 words. Then the story, with no notes and no markdown.'} Put a line of *** between scenes if you need one.`);
      let x=r.text.trim(),t=pl.t;if(!t){const l=x.split('\n');t=l.shift().replace(/^#+\s*|[*"]/g,'').slice(0,60);x=l.join('\n').trim();s.plan[n].t=t}
      s.ch.push({t,x});await store(s);local=db?local.filter(l=>l.id!==s.id):local;drawFeed();if(n===0)say('Chapter one is ready to read or play.')}
    busy.delete(s.id);drawFeed();say(`“${s.title}” is finished.`)
  }catch(e){busy.delete(s.id);if(!s.ch.length)local=local.filter(l=>l.id!==s.id);drawFeed();say(e?.code==='rate_limited'?'You’ve hit your Claude limit. What’s written is saved, so you can finish it later.':'Writing stopped. What’s written is saved, so you can finish it later.',6000)}};

looks();drawFeed();if(P.tab==='lib')tabTo('lib');
const last=Object.keys(P.books).length&&LIB.find(b=>P.books[b.id]);if(last)showBook(last.id);
let rt;addEventListener('resize',()=>{clearTimeout(rt);rt=setTimeout(()=>{if(bk&&!body.classList.contains('lib'))layout()},150)});
document.fonts.ready.then(()=>{if(bk&&!body.classList.contains('lib'))layout()});
}
