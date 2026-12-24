// On the website everything stays in this browser; inside Claude it also uses the artifact's storage and Claude itself.
// Nightstand: the feed of moving covers, the page-turning reader, the built-in narrator that reads
// every story with a voice for each character (narrator.js, voice/worker.js), the library, and adding stories. Shipped books are listed in library.js.
{
const $=i=>document.getElementById(i),root=document.documentElement,body=document.body,read=$('read'),flow=$('flow'),feed=$('feed'),au=$('au'),sea=$('sea');
const WEB=/(^|\.)(github\.io|localhost)$/.test(location.hostname);/* the GitHub website, as opposed to the page inside Claude */

const still=matchMedia('(prefers-reduced-motion:reduce)').matches;
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const mmss=s=>Math.floor(s/60)+':'+String(Math.floor(s%60)).padStart(2,'0');
const cap=(n,a,b)=>Math.max(a,Math.min(b,n));
const NUM='One Two Three Four Five Six Seven Eight Nine Ten Eleven Twelve Thirteen Fourteen Fifteen Sixteen Seventeen Eighteen Nineteen Twenty'.split(' ');
const chName=n=>'Chapter '+(NUM[n]||n+1);
/* hue, saturation, lightness first and last chapter, lamp, mark, title face */
const TONE={antlers:[216,26,14,4.5,'#e2c892','#d2503f','East Sea Dokdo'],deep:[188,66,15.5,4,'#f2d479','#ee6a4c','Saira Stencil One'],snow:[208,34,20,8,'#f3cf8a','#cfe3ee','Six Caps'],city:[232,52,16,6,'#7ee8ff','#ff6fac','Dela Gothic One'],lake:[224,40,16,6,'#f4e3b0','#b9c7ff','Caprasimo'],dawn:[215,16,14,9,'#dfe6ee','#ff5a76','Oswald'],space:[238,40,15,6,'#ffd2a8','#ff9a7a','Dela Gothic One'],forest:[162,45,13,5,'#ecf08a','#9fd0a0','Caprasimo']};
const AMB={antlers:'amb/wind.mp3',deep:'audio/sea.mp3',snow:'amb/wind.mp3',city:'amb/rain.mp3',lake:'amb/lake.mp3',dawn:'amb/city.mp3',space:'amb/city.mp3',forest:'amb/wind.mp3'};
let msgT;const say=(t,ms=4500)=>{$('msg').textContent=t;$('msg').hidden=false;clearTimeout(msgT);msgT=setTimeout(()=>$('msg').hidden=true,ms)};

/* what this device remembers */
let P={fs:19,look:'deep',sp:1,sea:'',vo:{},cast:'',marks:[],days:{},books:{}};
try{const n=localStorage.getItem('nightstand'),o=JSON.parse(localStorage.getItem('molt')||'null');if(n)Object.assign(P,JSON.parse(n));else if(o){for(const k of['fs','look','sp','sea'])if(o[k]!=null)P[k]=o[k];P.books.molt={at:Math.max(0,o.at),ch:o.ch,t:o.t}}}catch(e){}
const save=()=>{try{localStorage.setItem('nightstand',JSON.stringify(P))}catch(e){}};

/* ---------- stories ---------- */
let mine=[],local=[],db=null,dbOff=false;const busy=new Set();
const idb=new Promise(ok=>{try{const q=indexedDB.open('nightstand',1);q.onupgradeneeded=()=>q.result.createObjectStore('stories',{keyPath:'id'});q.onsuccess=()=>ok(q.result);q.onerror=()=>ok(null)}catch(e){ok(null)}});
const keep=async(what,x)=>{const d=await idb;if(!d)throw Error('no storage');return new Promise((ok,no)=>{const t=d.transaction('stories',what==='getAll'?'readonly':'readwrite'),q=x===undefined?t.objectStore('stories')[what]():t.objectStore('stories')[what](x);t.oncomplete=()=>ok(q.result);t.onabort=t.onerror=()=>no(t.error)})};
(async()=>{try{const old=JSON.parse(localStorage.getItem('nightstand-own')||'[]');for(const s of old)await keep('put',s);if(old.length)localStorage.removeItem('nightstand-own')}catch(e){}
  try{const l=await keep('getAll');if(l.length){local=l;drawFeed()}}catch(e){}})();
const own=()=>[...mine,...local.filter(l=>!mine.some(m=>m.id===l.id))].sort((a,b)=>b.at-a.at);
const every=()=>[...own(),...LIB];
const books=every,byId=id=>every().find(b=>b.id===id);
/* a book can come in episodes: b.parts lists the chapter each one starts at */
const epOf=(b,c)=>{let k=0;(b.parts||[]).forEach((p,i)=>{if(p[0]<=c)k=i});return k};
const epLine=b=>b.parts?`Season ${b.season||1}, ${b.parts[epOf(b,P.books[b.id]?.c||0)][1]}`:'';
/* the first Lost Antlers episode used to be a book of its own: keep people's place in it */
{const o=P.books['lost-antlers-s1e1'];if(o){delete P.books['lost-antlers-s1e1'];if(!P.books['lost-antlers'])P.books['lost-antlers']={at:0,u:0,t:0,ch:o.ch||0,c:o.c??o.ch??0,f:0,pc:0,last:o.last,sig:'old'};P.marks.forEach(m=>{if(m.id==='lost-antlers-s1e1')m.id='lost-antlers'});save()}}
/* prologues and epilogues don't count as chapters */
const label=n=>/^(prologue|epilogue|interlude)\b/i.test(C[n].t)?'':chName(C.slice(0,n).filter(c=>!/^(prologue|epilogue|interlude)\b/i.test(c.t)).length);
const store=async s=>{
  const d=JSON.parse(JSON.stringify(s));delete d.v;
  if(!db){await keep('put',d);local=[d,...local.filter(x=>x.id!==d.id)];try{navigator.storage?.persist?.()}catch(e){}drawFeed();return}
  const{id,...rest}=d;await db.doc('stories/'+id).set(rest);
};
const useCap=(n,ms=9e3)=>window.claude?.use?Promise.race([Promise.resolve(window.claude.use(n)).catch(()=>null),new Promise(r=>setTimeout(()=>r(null),ms))]):Promise.resolve(null);
(async()=>{db=await useCap('db',6e4);if(!db)return;
  db.collection('stories').onSnapshot(q=>{mine=q.docs.map(d=>({...d.data(),id:d.id}));drawFeed()},()=>{})})();

const download=(name,text)=>{const show=()=>{$('outName').textContent=name;$('outText').value=text;$('dOut').showModal()};if(!WEB)return show();const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([text],{type:'text/plain'}));a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),4e4)};
/* a soft fade between the shelf and a book, where the browser can do it */
const fade=f=>{if(document.startViewTransition&&!still)document.startViewTransition(f);else f()};

/* ---------- the feed ---------- */
const kids=new Map();let order='';
const wordsOf=b=>b.words||(b.ch||[]).reduce((a,c)=>a+c.x.split(/\s+/).length,0);
const minsOf=b=>b.mins||Math.max(1,Math.round(wordsOf(b)/155));
const card=b=>{const T=TONE[b.scene]||TONE.deep,st=P.books[b.id]||{},n=b.count||(b.ch||[]).length,go=st.at>0||st.t>5||st.u>0,w=busy.has(b.id),un=b.plan&&n<b.plan.length&&!w,h=Math.floor(minsOf(b)/60),m=minsOf(b);
  return{T,html:`<div class="pane a"><h2 data-f="${T[6]}" class="${b.title.length>22?'long':''}" style="font-family:'${T[6]}',Impact,sans-serif">${esc(b.title)}</h2>${b.parts?`<div class="ep">${esc(epLine(b))}</div>`:''}<p>${esc(b.hook||'')}</p><div class="go"><button class="main" data-do="listen">${go?'Keep listening':'Listen'}</button><button data-do="read">${go?'Keep reading':'Read'}</button></div><div class="hint"><svg class="i" viewBox="0 0 24 24"><path d="M6 9l6 6 6-6"/></svg></div></div>
<div class="pane b"><p>${esc(b.blurb||'')}</p><div class="meta">${w?`Writing chapter ${n+1} of ${b.plan.length}`:`${b.parts?`${b.parts.length} ${b.parts.length===1?'episode':'episodes'}`:`${n} ${n===1?'chapter':'chapters'}`}, ${h?h+' hr '+m%60+' min':m+' min'}`}</div>${st.pc?`<div class="bar" role="img" aria-label="${Math.round(st.pc*100)}% read"><i style="width:${st.pc*100}%"></i></div>`:''}<div class="go"><button data-do="chapters">${b.parts?'Episodes':'Chapters'}</button>${un?'<button class="main" data-do="more">Finish writing</button>':''}${b.own&&!w?`${!un&&!WEB?'<button data-do="next">Add a chapter</button>':''}<button data-do="file">Save file</button><button data-do="del">Delete</button>`:''}</div></div>`}};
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
  else if(k==='more')write({...byId(id)});else if(k==='next'){const s=JSON.parse(JSON.stringify(byId(id)));if(s.f){s.ch=s.f.ch.map(c=>({t:c.t,x:c.b.map(b=>b[0]==='s'?'***':b[0]==='k'?'[knock]':b[0]==='r'?`[radio: ${b[2]}] ${b[1]}`:b[1]).join('\n\n')}));delete s.f;delete s.count;delete s.words}s.plan=[...(s.plan||s.ch.map(c=>({t:c.t,beat:''}))),{t:'',beat:'Carry the story on from where it stopped, with something new at stake.'}];write(s)}
  else if(k==='file'){const x=byId(id);download(x.title.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')+'.txt',Story.write(x.f||{head:{title:x.title,hook:x.hook,blurb:x.blurb,cover:x.scene},ch:x.ch.map(c=>({t:c.t,m:'',b:Story.parse(c.x).ch.flatMap(y=>y.b)}))}))}
  else if(k==='del'){$('delName').textContent=byId(id).title;$('delYes').dataset.id=id;$('dDel').showModal()}});
feed.addEventListener('keydown',e=>{const d=e.key==='ArrowDown'||e.key==='PageDown'?1:e.key==='ArrowUp'||e.key==='PageUp'?-1:0;if(d&&e.target===feed){e.preventDefault();feed.scrollTo({top:(Math.round(feed.scrollTop/innerHeight)+d)*innerHeight,behavior:still?'instant':'smooth'})}});
$('delNo').onclick=()=>$('dDel').close();
$('delYes').onclick=async()=>{const id=$('delYes').dataset.id;$('dDel').close();if(bk?.id===id){pause();bk=null;body.classList.remove('has')}
  local=local.filter(x=>x.id!==id);keep('delete',id).catch(()=>{});P.marks=P.marks.filter(m=>m.id!==id);
  if(db&&mine.some(m=>m.id===id))try{await db.doc('stories/'+id).delete()}catch(e){say('That didn’t delete. Try again in a moment.')}delete P.books[id];save();drawFeed()};

/* ---------- library tab ---------- */
let filt='all',word='';const small=new Map();
const tabTo=t=>{P.tab=t;save();window.scrollTo(0,0);body.classList.toggle('shelf',t==='lib');document.querySelectorAll('#tabsTop button').forEach(b=>{const y=b.dataset.w===t;b.classList.toggle('on',y);b.setAttribute('aria-selected',y)});if(t==='lib')drawShelf()};
const drawShelf=()=>{const pc=b=>P.books[b.id]?.pc||0,going=b=>{const s=P.books[b.id];return s&&(s.at>0||s.u>0||s.t>5)};
  const L=books().filter(b=>(filt==='all'||filt==='mine'&&b.own||filt==='going'&&going(b)&&pc(b)<.98||filt==='done'&&pc(b)>=.98)&&(b.title+' '+(b.hook||'')+' '+(b.blurb||'')).toLowerCase().includes(word));
  small.clear();const lastB=filt==='all'&&!word?books().filter(b=>going(b)&&pc(b)<.98).sort((a,b)=>(P.books[b.id].last||0)-(P.books[a.id].last||0))[0]:null,T0=lastB&&(TONE[lastB.scene]||TONE.deep),y=tally();
  $('hero').innerHTML=lastB?`<div class="cell wide1" data-id="${esc(lastB.id)}" style="--l:${T0[4]}"><button class="cov" data-go="read" aria-label="Keep reading ${esc(lastB.title)}"><canvas aria-hidden="true"></canvas><em>Pick up where you left off</em><span data-f="${T0[6]}" style="font-family:'${T0[6]}',Impact,sans-serif">${esc(lastB.title)}</span><i style="width:${pc(lastB)*100}%"></i></button><button class="pl" data-go="listen" aria-label="Keep listening to ${esc(lastB.title)}"><svg viewBox="0 0 24 24"><path d="M8 5l12 7-12 7z"/></svg></button></div>`:'';
  $('tally').textContent=y.w>=60?`${spell(y.w)} this week${y.run>1?`, ${y.run} nights in a row`:''}`:'';
  $('grid').innerHTML=L.map(b=>{const T=TONE[b.scene]||TONE.deep;return`<div class="cell" data-id="${esc(b.id)}" style="--l:${T[4]}"><button class="cov" data-go="read" aria-label="Open ${esc(b.title)}"><canvas aria-hidden="true"></canvas><span class="${b.title.length>16?'long':''}" data-f="${T[6]}" style="font-family:'${T[6]}',Impact,sans-serif">${esc(b.title)}</span>${pc(b)?`<i style="width:${pc(b)*100}%"></i>`:''}</button><button class="pl" data-go="listen" aria-label="Listen to ${esc(b.title)}"><svg viewBox="0 0 24 24"><path d="M8 5l12 7-12 7z"/></svg></button><small>${busy.has(b.id)?'Being written':(b.parts?`${b.parts.length} ep, `:(b.count||b.ch.length)+' ch, ')+(minsOf(b)>99?Math.round(minsOf(b)/60)+' hr':minsOf(b)+' min')}</small></div>`}).join('')||`<p class="none">${word?'Nothing matches that.':filt==='mine'?'Stories you add show up here. Tap + to add one.':'Nothing here yet.'}</p>`;
  document.querySelectorAll('#shelf .cell').forEach(el=>{const b=byId(el.dataset.id),cv=el.querySelector('canvas');if(b.hue)cv.style.filter=`hue-rotate(${b.hue}deg)`;small.set(el,{cv,cx:cv.getContext('2d'),scene:SCENES[b.scene]?b.scene:'deep',n:0})})};
let turnN=0;const paintSmall=t=>{const a=[...small.values()],d=Math.min(devicePixelRatio||1,2);let k=0;for(let j=0;j<a.length&&k<2;j++){const x=a[turnN++%a.length],r=x.cv.getBoundingClientRect();if(x.n&&(r.bottom<0||r.top>innerHeight||still))continue;const w=Math.round(r.width*d),h=Math.round(r.height*d);if(!w)continue;if(x.cv.width!==w||x.cv.height!==h){x.cv.width=w;x.cv.height=h}
    const z=Math.min(w/400,h/620);x.cx.setTransform(z,0,0,z,0,0);SCENES[x.scene](x.cx,w/z,Math.max(800,h/z),t,.12,px*.6+Math.sin(t*.3)*.25,py*.5);x.n=1;k++}};
$('tabsTop').onclick=e=>{const w=e.target.closest('button')?.dataset.w;if(w)tabTo(w)};
$('chips').onclick=e=>{const f=e.target.dataset.x;if(!f)return;filt=f;$('chips').querySelectorAll('button').forEach(b=>{b.classList.toggle('on',b===e.target);b.setAttribute('aria-pressed',b===e.target)});drawShelf()};
$('find').oninput=e=>{word=e.target.value.trim().toLowerCase();drawShelf()};
$('hero').onclick=$('grid').onclick=e=>{const b=e.target.closest('button');if(b)open(b.closest('.cell').dataset.id,b.dataset.go==='listen')};

/* ---------- turning a story into units ---------- */
const chunks=t=>{const o=[];for(const x of(t.match(/.+?[.?!:…]["”’)]*(?=\s|$)|.+$/g)||[]).map(x=>x.trim()).filter(Boolean)){const l=o.length-1;if(l>=0&&(o[l].length<60||x.length<32)&&o[l].length+x.length<240)o[l]+=' '+x;else o.push(x)}return o};
const fromText=s=>s.f?s.f.ch.map((c,n)=>{const b=[];c.b.forEach((x,p)=>{if(x[0]==='s'||x[0]==='k')b.push([x[0],p,'']);else for(const u of chunks(x[1]))b.push([x[0],p,u,0,0,x[2]])});const[m,u]=(c.m||'').split(' ');return{v:c.v,g:c.g,t:c.t||(s.f.ch.length>1?chName(n):'The story'),m:m||String(n+1),u,b}}):s.ch.map((c,n)=>{const b=[];let p=0;for(const para of c.x.split(/\n+/).map(x=>x.trim()).filter(Boolean)){if(/^([*#~_\-•]\s*){3,}$/.test(para))b.push(['s',p]);else for(const u of chunks(para.replace(/\*\*?([^*]+)\*\*?/g,'$1')))b.push(['p',p,u]);p++}return{t:c.t||chName(n),m:String(n+1),b}});
const cache={};
const loadBook=async b=>{if(b.own)return fromText(b);return cache[b.id]||(cache[b.id]=fetch(b.file).then(r=>{if(!r.ok)throw 0;return r.json()}).then(d=>d.ch||d).catch(e=>{delete cache[b.id];throw e}))};

/* ---------- reader ---------- */
let bk=null,C=[],U=[],first=[],S={at:0,ch:0,t:0,u:0},W=1,total=1,page=0,quiet=0;
const picked=()=>P.vo[bk.id]!=null&&Voice.state!=='bad',isLive=()=>!C[S.ch]?.a||picked();
const open=async(id,listen)=>{const b=byId(id);if(!b)return;
  if(bk?.id!==id||(b.own&&(b.count??b.ch.length)!==C.length)){
    let d;try{d=await loadBook(b)}catch(e){say('That story didn’t load. Check your connection and try again.');return}
    if(bk)pause();bk=b;C=d;S=P.books[id]=Object.assign({at:0,ch:0,t:0,u:0},P.books[id]);S.last=Date.now();build();moved();S.at=cap(S.at||0,0,U.length-1);S.ch=cap(S.ch||0,0,C.length-1);S.u=cap(S.u||0,0,U.length-1);if(!S.u&&S.t>5)S.u=unitAt(S.ch,S.t);live.reset();parts={};
    const T=TONE[b.scene]||TONE.deep;root.style.setProperty('--lamp',T[4]);root.style.setProperty('--mark',T[5]);root.style.setProperty('--face',`"${T[6]}"`);root.dataset.face=T[6];
    sea.src=AMB[b.scene]||AMB.deep;ready=-1;cur=-1;follow=true;
  }
  Turn.stop();await new Promise(ok=>fade(()=>{body.classList.remove('lib');layout();ok()}));
  if(P.vset&&isLive()&&Voice.state==='off')live.load().catch(()=>{});
  if(!isLive()&&ready<0)chap(S.ch,S.t,false);
  if(listen&&!want){if(isLive()){goPage(U[S.u].p,false);live.go(S.u)}else{goPage(U[find()].p,false);chap(S.ch,S.t,true)}}
  sync();read.focus({preventScroll:true})};
const home=()=>{Turn.stop();fade(()=>{body.classList.add('lib');body.classList.remove('bare');save();drawFeed();if(bk)showBook(bk.id);icon()})};
/* a new version of a book has different sentences, so find the same spot again by chapter */
const moved=()=>{const sig=bk.file||'';if(S.sig&&S.sig!==sig){const n=c=>U.filter(u=>u.c===c).length,to=(c,f)=>{c=cap(c,0,C.length-1);return first[c]+Math.round((f||0)*(n(c)-1))},was=S.ch;S.at=to(S.c??was,S.f);S.ch=cap(was,0,C.length-1);S.u=S.c===was?S.at:to(was,0);S.t=0;
    P.marks.forEach(m=>{if(m.id===bk.id){const i=U.findIndex(u=>u.x&&u.x.startsWith(m.x.slice(0,28)));m.u=i<0?first[cap(m.c,0,C.length-1)]:i;m.c=U[m.u].c}})}S.sig=sig};
const words1=g=>g.replace(/\b\d+\b/,d=>NUM[d-1]||d);
const build=()=>{U=[];let h='';
  C.forEach((c,n)=>{const m=c.m||String(n+1);
    if(c.g){const[a,...z]=c.g.split(/:\s*/),b=z.join(': ')||a;
      if(!n){h+=`<section class="tp first"><div class="hd" data-u="0"><h2>${esc(bk.title)}</h2><hr><span>Season ${NUM[(bk.season||1)-1]}</span></div></section>`;U.push({c:n,s:0,e:0,hd:1,x:bk.title+'.'})}
      h+=`<section class="tp"><div class="hd" data-u="${U.length}"><span>${esc(words1(z.length?a:''))}</span><hr><h2>${esc(b)}</h2></div></section>`;U.push({c:n,s:0,e:0,hd:1,x:words1(c.g).replace(/:\s*/,'. ')+'.'})}
    h+=`<section><div class="hd" data-u="${U.length}"><div class="num ${m.length>3?'w':''}">${esc(m)}${c.u?`<small>${esc(c.u)}</small>`:''}</div><h2>${esc(c.t)}</h2>${label(n)?`<span>${label(n)}</span>`:''}</div>`;U.push({c:n,s:c.h?.[0]||0,e:c.h?.[1]||0,hd:1,x:`${label(n)?label(n)+'. ':''}${/^chapter /i.test(c.t)?'':c.t+'.'}`});
    let p=-1,end='',brk=0,cap1=1;
    for(const[k,q,t,s,e,w]of c.b){if(q!==p){h+=end;end='';p=q;
        if(k==='s'){h+='<div class="sc"><i></i><i></i><i></i></div>';brk=1;continue}
        if(k==='k'){h+=`<div class="kn" data-u="${U.length}" role="img" aria-label="Three knocks"><i></i><i></i><i></i></div>`;U.push({c:n,s,e,x:'',p:0,q,k:1});continue}
        h+=k==='r'?'<p class="ra">':'<p>';end='</p>'}
      const d=cap1&&k==='p'&&/^["“'‘]?[A-Za-z]/.exec(t);cap1=0;h+=`<span class="c" data-u="${U.length}">${d?`<b class="dc">${esc(d[0])}</b>${esc(t.slice(d[0].length))}`:esc(t)}</span> `;U.push({c:n,s:s||0,e:e||0,x:t,q,w:k==='r'?w||'':undefined,sc:brk});brk=0}
    h+=end;if(n===C.length-1)h+=`<div class="end" id="fin" style="break-before:column"><h2>${bk.parts?'To be continued':'The end'}</h2><p>${bk.parts?'More episodes are on the way.':'Sleep well.'}</p><button id="again">Back to your stories</button></div>`;h+='</section>'});
  flow.innerHTML=h;flow.querySelectorAll('[data-u]').forEach(e=>U[e.dataset.u].el=e);first=C.map((c,n)=>U.findIndex(u=>u.c===n));$('again').onclick=home};
const jump=(p,ms=150)=>{quiet=Date.now()+ms;read.scrollTo({left:p*W,behavior:'instant'})};
const goPage=(p,smooth)=>{p=cap(p,0,total-1);if(smooth&&Turn.can()&&Math.abs(p-page)===1)return Turn.go(p);Turn.stop();
  if(smooth&&!Turn.on&&!still){quiet=Date.now()+700;read.scrollTo({left:p*W,behavior:'smooth'})}else jump(p);settle(p)};
const leftOf=r=>Math.floor((r.left+read.scrollLeft-read.getBoundingClientRect().left+2)/W);
const layout=()=>{if(!U.length)return;Turn.stop();W=read.clientWidth;const two=W>=1040,span=two?W/2:W,w=Math.min(span-(two?90:52),620),g=span-w;
  flow.style.cssText=`left:${g/2}px;width:${w}px;column-width:${w}px;column-gap:${g}px`;read.querySelectorAll('.snap').forEach(e=>e.remove());
  read.classList.toggle('two',two);U.forEach(u=>u.p=leftOf(u.el.getBoundingClientRect()));total=leftOf($('fin').getBoundingClientRect())+1;
  const f=document.createDocumentFragment();for(let i=0;i<total;i++){const d=document.createElement('div');d.className='snap';d.style.cssText=`left:${i*W}px;width:${W}px`;f.append(d)}read.append(f);
  goPage(U[S.at].p,false)};
/* ---------- turning a page: draw it as a picture, then let curl.js bend it ---------- */
const FLIP=typeof Curl!=='undefined'?Curl:null;
const Turn=(()=>{
  const on=!!FLIP&&!still,pics=[document.createElement('canvas'),document.createElement('canvas')];if(on)body.classList.add('curl');
  const bgOf=c=>P.look==='deep'?toneOf(c):getComputedStyle(root).getPropertyValue('--bg').trim();
  const rgbOf=s=>{const x=pics[0].getContext('2d');x.fillStyle=s;const h=x.fillStyle;return[1,3,5].map(i=>parseInt(h.slice(i,i+2),16))};
  const shoot=(cv,p)=>{const H=innerHeight,d=Math.min(devicePixelRatio||1,3),w=Math.round(W*d),h=Math.round(H*d);if(cv.width!==w||cv.height!==h){cv.width=w;cv.height=h}
    const x=cv.getContext('2d',{alpha:false}),dx=read.scrollLeft-p*W;x.setTransform(d,0,0,d,0,0);x.fillStyle=bgOf(U[unitOn(p)].c);x.fillRect(0,0,W,H);
    const inP=r=>{const l=r.left+dx;return l>-2&&l<W-2&&r.width>0};
    const text=(node,css)=>{const s=node.data,rg=document.createRange();x.font=`${css.fontStyle} ${css.fontWeight} ${css.fontSize} ${css.fontFamily}`;x.fillStyle=css.color;x.textBaseline='alphabetic';const m=x.measureText('x'),A=m.fontBoundingBoxAscent,k=A/(A+m.fontBoundingBoxDescent);
      const put=(t,r)=>{if(inP(r))x.fillText(t,r.left+dx,r.top+r.height*k)};
      for(const w of s.matchAll(/\S+/g)){rg.setStart(node,w.index);rg.setEnd(node,w.index+w[0].length);const l=[...rg.getClientRects()].filter(r=>r.width>0);if(!l.length)continue;if(l.length===1){put(w[0],l[0]);continue}
        /* a word split over two lines */
        let cur=null,t='';const part=[];for(let i=0;i<w[0].length;i++){rg.setStart(node,w.index+i);rg.setEnd(node,w.index+i+1);const b=[...rg.getClientRects()].filter(r=>r.width>0).at(-1);if(!b)continue;if(cur&&(Math.abs(b.top-cur.top)>4||Math.abs(b.left-cur.left)>W/2)){part.push([t,cur]);cur=null;t=''}cur=cur||b;t+=w[0][i]}part.push([t,cur]);
        part.forEach(([t,r],i)=>put(i<part.length-1&&!/[-\u2010-\u2014]$/.test(t)?t+'-':t,r))}};
    const walk=el=>{for(const n of el.childNodes){if(n.nodeType===3){if(n.data.trim())text(n,getComputedStyle(el));continue}if(n.nodeType!==1)continue;
        const rs=[...n.getClientRects()].filter(inP);if(!rs.length&&n.getClientRects().length)continue;const css=getComputedStyle(n);
        if(css.backgroundColor!=='rgba(0, 0, 0, 0)'){x.fillStyle=css.backgroundColor;const q=Math.min(parseFloat(css.borderRadius)*(css.borderRadius.includes('%')?rs[0]?.width/100:1)||0,99);for(const r of rs){x.beginPath();x.roundRect?x.roundRect(r.left+dx,r.top,r.width,r.height,Math.min(q,r.width/2,r.height/2)):x.rect(r.left+dx,r.top,r.width,r.height);x.fill()}}
        walk(n)}};
    const seen=new Set();if(p===total-1)seen.add($('fin'));for(let i=Math.max(0,unitOn(p)-1);i<U.length&&U[i].p<=p+1;i++){let b=U[i].el.closest('p,.hd,.kn');if(b){seen.add(b);if(b.nextElementSibling?.className==='sc')seen.add(b.nextElementSibling)}}
    seen.forEach(b=>{if([...b.getClientRects()].some(inP)){if(b.className==='kn'||b.className==='sc'||b.className!=='hd'||1)walk(b)}});return cv};
  let a=null,raf=0,drag1=null,moved1=0;
  /* the sheet always lies between page lo and page lo+1, and lo+1 is what's really on screen under it */
  const begin=(lo,k,y)=>{const two=read.classList.contains('two');shoot(pics[0],lo);if(two)shoot(pics[1],lo+1);
    FLIP.begin(pics[0],two?pics[1]:null,W,innerHeight,rgbOf(bgOf(U[unitOn(lo)].c)));a={lo,k,y};FLIP.draw(k,y);if(Math.round(read.scrollLeft/W)!==lo+1)jump(lo+1)};
  const end=()=>{cancelAnimationFrame(raf);const x=a;a=null;if(!x)return;jump(x.to>.5?x.lo+1:x.lo);FLIP.hide()};
  const run=(to,ms,ease)=>{const k0=a.k,y0=a.y,t0=performance.now();a.to=to;const f=now=>{if(!a)return;const u=cap((now-t0)/ms,0,1);a.k=k0+(to-k0)*ease(u);a.y=y0;if(u>=1)return end();FLIP.draw(a.k,a.y);raf=requestAnimationFrame(f)};raf=requestAnimationFrame(f)};
  const inOut=u=>u<.5?2*u*u:1-Math.pow(1-u,2)*2,out=u=>1-Math.pow(1-u,2.4);
  return{on,get busy(){return!!a},can:()=>on&&FLIP.ok&&!document.hidden&&!body.classList.contains('lib'),
    go(p){this.stop();const lo=Math.min(p,page),fwd=p>page;begin(lo,fwd?0:1,innerHeight*.82);settle(p);run(fwd?1:0,720,inOut)},
    /* finish at once: something else needs the page */
    stop(){drag1=null;if(a){if(a.to==null)a.to=page===a.lo?0:1;end()}},
    dragged:()=>Date.now()-moved1<350,
    down(e){if(!this.can()||e.button||e.target.closest('button'))return;drag1={x:e.clientX,y:e.clientY,id:e.pointerId,l:[[e.timeStamp,e.clientX]]}},
    move(e){const g=drag1;if(!g||e.pointerId!==g.id)return;const dx=e.clientX-g.x;
      if(!g.go){if(Math.abs(dx)<9||Math.abs(dx)<Math.abs(e.clientY-g.y)*.8)return;const fwd=dx<0,lo=fwd?page:page-1;if(lo<0||lo>=total-1){drag1=null;return}if(a){this.stop();drag1=g}
        g.go=fwd?1:-1;g.x=e.clientX;try{read.setPointerCapture(g.id)}catch(x){}g.s=innerWidth/Math.max(innerWidth*.62,fwd?g.x:innerWidth-g.x);begin(lo,fwd?0:1,e.clientY)}
      moved1=Date.now();g.l.push([e.timeStamp,e.clientX]);if(g.l.length>5)g.l.shift();const m=(e.clientX-g.x)*g.s/innerWidth;a.k=cap(g.go>0?-m:1-m,0,1);a.y=cap(e.clientY,1,innerHeight-1);cancelAnimationFrame(raf);raf=requestAnimationFrame(()=>a&&FLIP.draw(a.k,a.y))},
    up(e){const g=drag1;drag1=null;if(!g?.go||!a)return;moved1=Date.now();const o=g.l[0],z=g.l.at(-1),v=(z[1]-o[1])/Math.max(1,z[0]-o[0]);
      const to=v<-.3?1:v>.3?0:a.k>.5?1:0,p=a.lo+to;cancelAnimationFrame(raf);if(p!==page){settle(p);follow=onPage(p);pill()}run(to,cap(Math.abs(to-a.k)*620,160,560),out)}}
})();
const unitOn=p=>{let i=U.findIndex(u=>u.p===p);if(i<0){i=U.findIndex(u=>u.p>p);i=i<0?U.length-1:Math.max(0,i-1)}return i};
const settle=p=>{page=p;const i=unitOn(p);S.at=i;S.pc=total>1?p/(total-1):1;const c=U[i].c;S.c=c;S.f=(i-first[c])/Math.max(1,lenOf(c)-1);save();$('where').textContent=p===total-1?'':C[c].t;tint(c);pill();ribbon();bar()};
/* ---------- the bar at the bottom: where you are in the chapter, reading or listening ---------- */
const lenOf=c=>(c<C.length-1?first[c+1]:U.length)-first[c];
const fracOf=(i,t)=>{const c=U[i].c;return C[c].a&&!picked()?cap((t??U[i].s)/C[c].len,0,1):(i-first[c])/Math.max(1,lenOf(c)-1)};
const atFrac=(c,k)=>C[c].a&&!picked()?unitAt(c,k*C[c].len):first[c]+Math.round(k*(lenOf(c)-1));
let barCh=0;
const bar=()=>{if(!bk||!U.length)return;const i=find(),lib=body.classList.contains('lib'),hear=lib||follow&&want||onPage(page),pi=hear?i:unitOn(page),c=barCh=U[pi].c,nk=fracOf(i,isLive()?null:S.t);
  const a=U[first[c]].p,z=c<C.length-1?U[first[c+1]].p:total-1,n=Math.max(1,z-a);let k=hear?nk:fracOf(pi);if(!hear&&page===z-1&&n>1)k=1;if(page===total-1&&!hear)k=1;
  if(!drag){$('seek').value=k*1000;$('seek').style.setProperty('--k',k*100+'%')}
  const pg=drag?U[atFrac(c,$('seek').value/1000)].p:page;$('pgA').textContent=pg>=total-1?'The end':`Page ${cap(pg-a+1,1,n)} of ${n}`;$('pgB').textContent=`${Math.round((total>1?pg/(total-1):1)*100)}% of the book`;$('folio').textContent=page+1;
  $('seek').setAttribute('aria-valuetext',$('pgA').textContent+' in '+C[c].t);
  const nv=$('nv');nv.hidden=!(want&&!hear&&U[i].c===c);if(!nv.hidden)nv.style.left=`calc(${nk*100}% + ${(0.5-nk)*18}px)`};
const toneOf=c=>{const T=TONE[bk.scene]||TONE.deep,k=C[c].k??(C.length>1?c/(C.length-1):0);return`hsl(${T[0]+(bk.hue||0)} ${T[1]}% ${T[2]+(T[3]-T[2])*k}%)`};
const tint=c=>{const T=TONE[bk.scene]||TONE.deep,k=C[c].k??(C.length>1?c/(C.length-1):0);root.style.setProperty('--bg',`hsl(${T[0]+(bk.hue||0)} ${T[1]}% ${T[2]+(T[3]-T[2])*k}%)`);root.style.setProperty('--bar',`hsl(${T[0]+(bk.hue||0)} ${T[1]}% ${(T[2]+(T[3]-T[2])*k)*.58}%)`)};
let st;read.addEventListener('scroll',()=>{if(Turn.busy)return;clearTimeout(st);st=setTimeout(()=>{const p=Math.round(read.scrollLeft/W);if(!U.length)return;const user=Date.now()>quiet;if(p!==page||user){settle(p);if(user)follow=onPage(p);pill()}},90)});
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
  bar();$('now').textContent=`${bk.title}: ${C[S.ch].t}`;
  if(want&&follow&&!body.classList.contains('lib')){const p=narrPage(i);if(p!==page&&Date.now()>quiet&&!Turn.busy)goPage(p,!document.hidden)}
  pill();if(sleepAt){const r=sleepAt-Date.now();if(r<=0)doze();else if(r<8000)try{au.volume=Math.max(.05,r/8000)}catch(e){}}};
const pill=()=>{$('pill').hidden=!(want&&!follow)||body.classList.contains('lib')};
const icon=()=>{$('pi').setAttribute('d',want?'M6 4h4.5v16H6zM13.5 4H18v16h-4.5z':'M7 4l14 8-14 8z');$('play').setAttribute('aria-label',want?'Pause':'Play');$('play').style.opacity=want&&(isLive()?live.wait:ready!==S.ch)?.55:1;if(!want&&cur>=0)U[cur]?.el.classList.remove('on');if(want)body.classList.add('has');pill()};
const pause=()=>{want=false;au.pause();sea.pause();live.hold();icon();sync();save();try{lock?.release()}catch(e){}lock=null};
const doze=()=>{pause();setSleep(0);try{au.volume=1}catch(e){}};
const began=async()=>{if(P.sea)sea.play().catch(()=>{});if(!lock)try{lock=await navigator.wakeLock.request('screen')}catch(e){lock=null}};
const done=()=>{pause();S.u=0;S.t=0;S.ch=0;ready=-1;if(!body.classList.contains('lib'))goPage(total-1,true);save()};

/* the cover, for the lock screen */
const arts={},art=b=>arts[b.id]||(arts[b.id]=(()=>{const v=document.createElement('canvas');v.width=v.height=512;const c=v.getContext('2d');c.setTransform(.9,0,0,.9,0,0);SCENES[SCENES[b.scene]?b.scene:'deep'](c,569,800,13,.15,0,0);return v.toDataURL('image/jpeg',.85)})());

/* recorded narrator: one audio file per chapter */
const blobs={},grab=(u)=>WEB?Promise.resolve(u):blobs[u]||(blobs[u]=fetch(u).then(r=>{if(!r.ok)throw 0;return r.blob()}).then(b=>URL.createObjectURL(b)).catch(()=>{delete blobs[u];return u}));
const play=()=>{want=true;icon();if(ready!==S.ch)return;au.playbackRate=P.sp;au.play().then(began).catch(()=>{want=false;icon()});if(C[S.ch+1]?.a)grab(C[S.ch+1].a)};
const chap=(n,t,go)=>{if(!C[n].a||picked()){S.ch=n;if(go)live.go(first[n]);else{live.reset();S.u=first[n];sync()}return}
  live.reset();au.loop=false;
  S.ch=n;S.t=t;if(go)want=true;const id=bk.id;
  if(ready===n){au.currentTime=t;if(go)play();sync();return}
  au.pause();ready=-1;icon();
  grab(C[n].a).then(u=>{if(S.ch!==n||bk?.id!==id)return;ready=n;au.src=u;au.addEventListener('loadedmetadata',()=>{au.currentTime=S.t;au.playbackRate=P.sp;sync();if(want)play()},{once:true});au.load();
    live.meta()})};
au.addEventListener('timeupdate',()=>{if(ready===S.ch&&!isLive()&&!au.seeking){S.t=au.currentTime;sync();if(Math.floor(S.t)%5===0)save()}});
setInterval(()=>{if(!want)return;if(isLive())live.tick();else if(!au.paused&&ready===S.ch){S.t=au.currentTime;sync()}},150);
au.addEventListener('ended',()=>{if(isLive())return live.next();const n=S.ch+1;if(sleepCh){doze();if(n<C.length)chap(n,0,false);return}if(n<C.length)chap(n,0,true);else done()});
au.addEventListener('pause',()=>{if(want&&!au.ended&&!au.seeking&&(isLive()?live.now:ready===S.ch))setTimeout(()=>{if(want&&au.paused&&!au.ended&&(isLive()?live.now:ready===S.ch))pause()},400)});

/* built-in narrator: makes the sound on this device a little ahead of where you are, and plays it in blocks */
let parts={};
const LIVE={heart:0,bella:2,sarah:1,nicole:2,emma:0,michael:5,fenrir:5,puck:7,george:6};/* closest built-in voice to each recording voice */
const autoCast=b=>b._cast||(b._cast=Cast.auto(C.map(c=>c.b.map(x=>x[2]||'').join('\n')).join('\n'),narrOf(b)));
const narrOf=(b,c)=>P.vo[b.id]??b.narr??LIVE[(C[c??S.ch]?.v||b.voice||'').toLowerCase()]??[0,5,6,2][[...b.id].reduce((a,c)=>a+c.charCodeAt(0),0)%4];
const pieces=i=>{const c=U[i].c;if(!parts[c]){const ps=[],m=[];let q=null;U.forEach((u,j)=>{if(u.c!==c||u.hd||u.k)return;if(u.q!==q){ps.push({units:[],who:u.w});m.push([]);q=u.q}ps.at(-1).units.push(u.x);m.at(-1).push(j)});
    const o={};Cast.chapter(ps,bk.cast||Cast.people(bk.people,narrOf(bk,c))||autoCast(bk),narrOf(bk,c),!!P.cast).forEach((us,a)=>us.forEach((x,b)=>o[m[a][b]]=x));parts[c]=o}
  return U[i].hd?[{x:U[i].x,v:narrOf(bk,c)}]:parts[c][i]||[]};
const SR=44100;
const wav=list=>{const n=list.reduce((a,x)=>a+x.length,0),b=new ArrayBuffer(44+n*2),d=new DataView(b),t=(p,x)=>[...x].forEach((c,i)=>d.setUint8(p+i,c.charCodeAt(0)));t(0,'RIFF');d.setUint32(4,36+n*2,true);t(8,'WAVEfmt ');d.setUint32(16,16,true);d.setUint16(20,1,true);d.setUint16(22,1,true);d.setUint32(24,SR,true);d.setUint32(28,SR*2,true);d.setUint16(32,2,true);d.setUint16(34,16,true);t(36,'data');d.setUint32(40,n*2,true);
  const o=new Int16Array(b,44);let p=0;for(const x of list)for(let i=0;i<x.length;i++){const v=x[i];o[p++]=32767*(v>.8?.8+.18*Math.tanh((v-.8)*4):v<-.8?-.8+.18*Math.tanh((v+.8)*4):v)}return URL.createObjectURL(new Blob([b],{type:'audio/wav'}))};
const level=(x,to)=>{let s=0,n=0;for(let i=0;i<x.length;i+=3){const a=Math.abs(x[i]);if(a>.008){s+=a*a;n++}}const g=Math.min(9,to/(Math.sqrt(s/(n||1))||1));for(let i=0;i<x.length;i++)x[i]*=g;return x};
const trimS=x=>{let a=0,b=x.length-1;while(a<b&&Math.abs(x[a])<.0025)a++;while(b>a&&Math.abs(x[b])<.0025)b--;const y=x.slice(Math.max(0,a-2600),Math.min(x.length,b+5200)),n=Math.min(400,y.length>>2);for(let i=0;i<n;i++){y[i]*=i/n;y[y.length-1-i]*=i/n}return y};
const radio=x=>{const o=new Float32Array(x.length);let l1=0,l2=0,h1=0,h2=0,p1=0,p2=0;for(let i=0;i<x.length;i++){h1=.95*(h1+x[i]-p1);p1=x[i];h2=.95*(h2+h1-p2);p2=h1;l1+=.32*(h2-l1);l2+=.32*(l1-l2);o[i]=Math.tanh(l2*9)*.4+(Math.random()-.5)*.006}return o};
const live={job:0,q:0,busy:false,wait:false,frac:0,now:null,queue:[],buf:null,held:-1,knock:null,url:null,
  load(){return Voice.setup().then(()=>{$('msg').hidden=true})},
  reset(){Voice.drop(this.job);this.job++;this.queue.forEach(b=>URL.revokeObjectURL(b.url));this.queue=[];this.buf=null;this.now=null;this.held=-1;this.busy=false},
  /* a phone only lets sound start from a tap, so start a silent loop now and swap the real sound in when it's ready */
  arm(){this.quiet=this.quiet||wav([new Float32Array(SR/2)]);au.loop=true;au.src=this.quiet;au.play().catch(()=>{})},
  hold(){this.held=this.now?S.u:-1},
  async go(i){i=cap(i,0,U.length-1);follow=true;stopTaste();
    if(this.held===i&&this.now){this.held=-1;want=true;icon();au.playbackRate=P.sp;au.play().then(began).catch(()=>pause());return this.pump()}
    if(Voice.state==='off'&&!P.vset){S.u=i;S.ch=U[i].c;$('vRec').hidden=!C[S.ch].a;document.querySelectorAll('dialog[open]').forEach(d=>d.close());$('dVoice').showModal();this.warm=1;Voice.setup().catch(()=>{});return}
    this.reset();const my=this.job;want=true;S.u=i;S.ch=U[i].c;this.q=i;this.wait=true;this.arm();icon();sync();began();this.meta();
    if(Voice.state!=='ready'){try{await this.load()}catch(e){if(this.job!==my)return;return this.broken()}if(this.job!==my||!want)return}
    this.pump()},
  broken(){this.wait=false;au.loop=false;if(C[S.ch].a){say('The narrator couldn’t start on this device, so this is the recording.');ready=-1;chap(S.ch,U[S.u].s,true)}else if(window.speechSynthesis){say('The narrator couldn’t start here, so this is your device’s own voice.');this.dev(S.u,this.job)}else{pause();say('The narrator couldn’t start on this device.')}},
  ahead(){return this.queue.reduce((a,b)=>a+b.len,0)+(this.now?Math.max(0,this.now.len-au.currentTime):0)+(this.buf?.len||0)},
  /* sentences are spoken in groups of a line or two: on their own, very short ones come out garbled */
  group(i){const g=[i],same=(a,b)=>U[a].c===U[b].c&&!U[b].k&&!U[b].hd===!U[a].hd&&(U[a].w||'')===(U[b].w||'')&&!U[b].sc;let n=U[i].x.length;if(U[i].k)return g;
    while(i+1<U.length&&n<75&&same(i,i+1)&&n+U[i+1].x.length<330){i++;g.push(i);n+=U[i].x.length}
    let j=i+1,rest=0;while(j<U.length&&same(i,j)&&rest<=40){rest+=U[j].x.length;j++}if(rest&&rest<=40)for(let k=i+1;k<j;k++)g.push(k);return g},
  async pump(){if(this.busy||this.q>=U.length||Voice.state!=='ready'||this.ahead()>(want?150:20))return;const my=this.job,g=this.group(this.q),u=U[g[0]],T=bk.pace||1,me=narrOf(bk);this.busy=true;const out=[];/* [sound, unit] */
    const speak=async(x,v,rad)=>{let a=trimS(level(await Voice.say(x,v,rad?.98:.98*T,my,7+v),.1));return rad?radio(a):a};
    try{if(u.k)out.push([await this.sfx(),g[0]]);
      else{const ps=g.map(pieces),plain=ps.every(p=>p.length===1&&p[0].v===ps[0][0].v);
        if(plain){const a=await speak(g.map(i=>U[i].x).join(' '),ps[0][0].v,ps[0][0].radio);if(this.job!==my)return;const all=g.reduce((z,i)=>z+U[i].x.length+6,0);let at=0,sum=0;g.forEach((i,n)=>{sum+=U[i].x.length+6;const to=n===g.length-1?a.length:Math.round(a.length*sum/all);out.push([a.subarray(at,to),i]);at=to})}
        else for(let n=0;n<g.length;n++)for(const p of ps[n]){const a=await speak(p.x,p.v,p.radio);if(this.job!==my)return;out.push([a,g[n]])}}}
    catch(e){if(this.job!==my)return;this.busy=false;if(Voice.state==='bad')return this.broken()}
    if(this.job!==my)return;
    const v=U[g[0]-1],gap=(u.hd?.7:!v||v.hd?.95:u.sc?1.5:v.k?.3:u.q!==v.q?.42:.14)/T,b=this.buf||(this.buf={list:[],len:0,units:[]}),lead=SR*(b.units.length||this.now||this.queue.length?gap:.08)|0;
    b.list.push(new Float32Array(lead));b.len+=lead/SR;for(const[a,i]of out){const l=b.units.at(-1),at=b.len;b.list.push(a);b.len+=a.length/SR;if(l&&l.i===i)l.e=b.len;else b.units.push({i,s:at,e:b.len})}for(const i of g)if(!out.some(o=>o[1]===i))b.units.push({i,s:b.len,e:b.len});
    this.q=g.at(-1)+1;this.busy=false;
    const dry=!this.now&&!this.queue.length;if(b.len>=(dry?4:24)||this.q>=U.length){b.url=wav(b.list);b.list=null;this.queue.push(b);this.buf=null;if(dry&&want)this.next()}
    this.pump()},
  next(){if(this.now)URL.revokeObjectURL(this.now.url);const b=this.now=this.queue.shift()||null;
    if(!b){if(this.q>=U.length&&!this.buf&&!this.busy)return done();if(this.buf?.len>1){const f=this.buf;f.url=wav(f.list);this.queue.push(f);this.buf=null;return this.next()}this.wait=true;icon();this.arm();this.pump();return}
    this.wait=false;au.loop=false;au.src=b.url;au.playbackRate=au.defaultPlaybackRate=P.sp;au.play().catch(()=>{if(want)pause()});icon();this.pump()},
  tick(){if(!this.now)return;const t=au.currentTime;let u=this.now.units[0];for(const x of this.now.units)if(x.s<=t+.03)u=x;this.frac=cap((t-u.s)/(u.e-u.s||1),0,1);
    if(u.i!==S.u){const c=U[u.i].c;if(sleepCh&&c!==S.ch){S.ch=c;S.u=u.i;this.reset();doze();return}if(c!==S.ch){S.ch=c;this.meta()}S.u=u.i;save();this.pump()}sync()},
  to(i){const x=this.now?.units.find(u=>u.i===i);if(x&&want){au.currentTime=x.s;S.u=i;this.tick()}else if(want)this.go(i);else{this.reset();S.u=i;S.ch=U[i].c;sync()}},
  async sfx(){if(!this.knock){const b=await(await fetch('sfx/knock.mp3')).arrayBuffer(),c=new(window.OfflineAudioContext||window.webkitOfflineAudioContext)(1,1,SR);this.knock=(await new Promise((ok,no)=>c.decodeAudioData(b,ok,no))).getChannelData(0).slice()}return this.knock.slice()},
  meta(){try{navigator.mediaSession.metadata=new MediaMetadata({title:C[S.ch].t,artist:bk.title,album:bk.title,artwork:[{src:art(bk),sizes:'512x512',type:'image/jpeg'}]})}catch(e){}},
  dev(i,my){if(this.job!==my||!want)return;if(i>=U.length)return done();S.u=i;S.ch=U[i].c;sync();if(!U[i].x)return this.dev(i+1,my);const u=new SpeechSynthesisUtterance(U[i].x);u.rate=P.sp*.95;u.lang='en-US';u.onend=()=>this.dev(i+1,my);u.onerror=()=>{if(want)pause()};speechSynthesis.speak(u)}
};
Voice.on=p=>{$('vBar').style.width=p*100+'%';if(want&&isLive()&&live.wait)say(p<1?`Getting the narrator ready, ${Math.round(p*100)}%`:'Warming up the narrator',2e4)};
$('vGo').onclick=()=>{P.vset=1;save();$('dVoice').close();live.go(S.u)};
$('vRec').onclick=()=>{delete P.vo[bk.id];save();looks();$('dVoice').close();ready=-1;chap(S.ch,U[S.u].s,true)};
/* samples are small recorded clips, so a voice can be heard before the narrator is on this device */
let clip=null;const stopTaste=()=>{if(clip){clip.onended=null;clip.pause();clip=null}};
const taste=(name,then)=>{stopTaste();clip=new Audio(`samples/${name}.mp3`);clip.onended=()=>{clip=null;then?.()};clip.play().catch(()=>{clip=null;then?.()})};

/* ---------- time spent, bookmarks ---------- */
const day=(n=0)=>{const d=new Date();d.setDate(d.getDate()-n);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')};
let seen=Date.now();['pointerdown','keydown','scroll'].forEach(e=>addEventListener(e,()=>seen=Date.now(),{passive:true,capture:true}));
setInterval(()=>{const heard=want&&!au.paused&&!live.wait,reading=!body.classList.contains('lib')&&!document.hidden&&Date.now()-seen<9e4;if(!heard&&!reading)return;P.days[day()]=(P.days[day()]||0)+10;S.last=Date.now();save()},1e4);
const spell=s=>{const m=Math.round(s/60);return m<60?m+' min':Math.floor(m/60)+' hr '+(m%60?m%60+' min':'')};
const tally=()=>{let w=0,run=0;for(let i=0;i<7;i++)w+=P.days[day(i)]||0;for(let i=P.days[day()]>=60?0:1;P.days[day(i)]>=60;i++)run++;return{w,run,all:Object.values(P.days).reduce((a,b)=>a+b,0)}};
const mark=i=>{const j=P.marks.findIndex(m=>m.id===bk.id&&m.u===i);if(j>=0)P.marks.splice(j,1);else P.marks.unshift({id:bk.id,u:i,c:U[i].c,x:(U[i].x||C[U[i].c].t).replace(/^(.{90}\S*)[\s\S]+$/,'$1…'),at:Date.now()});save();ribbon();return j<0};
const pageMarks=()=>P.marks.filter(m=>m.id===bk?.id&&U[m.u]?.p===page);
const ribbon=()=>{if(!bk)return;const on=pageMarks().length>0;$('bMark').classList.toggle('on',on);$('bMark').setAttribute('aria-pressed',on);$('bMark').setAttribute('aria-label',on?'Remove bookmark':'Bookmark this page')};
$('bMark').onclick=()=>{const m=pageMarks();if(m.length){P.marks=P.marks.filter(x=>!m.includes(x));save();ribbon()}else mark(unitOn(page))};
/* press and hold a sentence */
let press,held=-1;const unhold=()=>{clearTimeout(press)};
read.addEventListener('pointerdown',e=>{Turn.down(e);const el=e.target.closest('[data-u]');unhold();if(!el)return;const x=e.clientX,y=e.clientY;press=setTimeout(()=>{if(Turn.busy)return;held=+el.dataset.u;press=0;navigator.vibrate?.(12);el.classList.add('hold');$('hText').textContent=(U[held].x||'').replace(/^(.{130}\S*)[\s\S]+$/,'$1…');$('hMark').textContent=P.marks.some(m=>m.id===bk.id&&m.u===held)?'Remove bookmark':'Bookmark it';$('dHold').showModal()},480);read._at=[x,y]});
read.addEventListener('pointermove',e=>{Turn.move(e);if(read._at&&Math.hypot(e.clientX-read._at[0],e.clientY-read._at[1])>9)unhold()});['pointerup','pointercancel','scroll'].forEach(e=>read.addEventListener(e,unhold));read.addEventListener('contextmenu',e=>e.preventDefault());
['pointerup','pointercancel'].forEach(k=>read.addEventListener(k,e=>Turn.up(e)));
$('dHold').addEventListener('close',()=>{U[held]?.el.classList.remove('hold');setTimeout(()=>held=-1,300)});
$('hPlay').onclick=()=>{const u=U[held],i=held;$('dHold').close();follow=true;S.ch=u.c;if(isLive())live.go(i);else chap(u.c,u.s,true)};
$('hMark').onclick=()=>{mark(held);$('dHold').close()};
$('hCopy').onclick=()=>{navigator.clipboard?.writeText(U[held].x).then(()=>say('Copied.',1500),()=>{});$('dHold').close()};

/* ---------- controls ---------- */
/* Play starts from the page you are looking at, unless the narrator was already on it */
const start=()=>{if(want)return pause();stopTaste();follow=true;const lib=body.classList.contains('lib');
  if(page===total-1&&!lib)return chap(0,0,true);
  if(lib||onPage(page)){if(isLive())live.go(S.u);else chap(S.ch,S.t,true);return}
  const i=unitOn(page),u=U[i];S.ch=u.c;if(isLive())live.go(i);else chap(u.c,u.s,true)};
const skip=d=>{follow=true;if(isLive())live.to(cap(S.u+(d<0?-2:2),0,U.length-1));else chap(S.ch,cap(S.t+d,0,C[S.ch].len-1),want);if(!want&&!body.classList.contains('lib'))goPage(narrPage(find()),true)};
try{const m=navigator.mediaSession;m.setActionHandler('play',()=>start());m.setActionHandler('pause',pause);m.setActionHandler('seekbackward',()=>skip(-15));m.setActionHandler('seekforward',()=>skip(15));m.setActionHandler('nexttrack',()=>S.ch+1<C.length&&chap(S.ch+1,0,true));m.setActionHandler('previoustrack',()=>chap(Math.max(0,S.ch-1),0,true))}catch(e){}
$('seek').oninput=()=>{drag=true;$('seek').style.setProperty('--k',$('seek').value/10+'%');bar()};
$('seek').onchange=e=>{drag=false;follow=true;const c=barCh,k=e.target.value/1000,i=atFrac(c,k);if(C[c].a&&!picked()){S.t=k*C[c].len;chap(c,S.t,want)}else live.to(i);goPage(want?narrPage(find()):U[i].p,false)};
$('play').onclick=start;$('bBack').onclick=()=>skip(-15);$('bFwd').onclick=()=>skip(15);$('bHome').onclick=home;
$('now').onclick=()=>{body.classList.remove('lib');layout();follow=true;goPage(narrPage(find()),false)};
$('pill').onclick=()=>{follow=true;goPage(narrPage(find()),true)};
read.addEventListener('click',e=>{if(e.target.closest('button')||held>=0||Turn.dragged())return;const x=e.clientX/innerWidth;if(x<.28)turn(-1);else if(x>.72)turn(1);else body.classList.toggle('bare')});
const turn=d=>{goPage(page+d,true);follow=onPage(page);pill()};
addEventListener('keydown',e=>{if(!$('black').hidden){light();return}if(document.querySelector('dialog[open]')||e.target.matches('input,textarea')||body.classList.contains('lib'))return;
  if(e.key==='ArrowRight'||e.key==='PageDown'){e.preventDefault();turn(1)}else if(e.key==='ArrowLeft'||e.key==='PageUp'){e.preventDefault();turn(-1)}else if(e.key==='Escape')home();else if(e.key===' '&&!e.target.matches('button')){e.preventDefault();start()}});
document.querySelectorAll('dialog').forEach(d=>d.addEventListener('click',e=>{if(e.target===d)d.close()}));
const toc=()=>{const c=U[unitOn(page)].c;$('tocT').textContent=bk.parts?'Episodes':'Chapters';$('toc').innerHTML=C.map((b,n)=>`${b.g?`<h3>${esc(b.g)}</h3>`:''}<button data-n="${n}" class="${n===c?'on':''}"><b>${esc(b.m||n+1)}${b.u==='m'?' m':''}</b>${esc(b.t)}<i>${Math.max(1,Math.round(b.len?b.len/60:b.b.reduce((a,x)=>a+(x[2]||'').length,0)/900))} min</i></button>`).join('');const M=P.marks.filter(m=>m.id===bk.id);$('marks').innerHTML=M.length?'<h2 style="margin-top:20px">Bookmarks</h2>'+M.map(m=>`<button data-u="${m.u}"><b><svg class="i" viewBox="0 0 24 24"><path d="M7 4h10v16l-5-4-5 4z"/></svg></b>${esc(m.x)}<i>${esc(C[m.c]?.t||'')}</i></button>`).join(''):'';$('dToc').showModal()};
$('marks').onclick=e=>{const b=e.target.closest('button');if(!b)return;$('dToc').close();const i=cap(+b.dataset.u,0,U.length-1);goPage(U[i].p,false);follow=onPage(page);pill()};
$('bToc').onclick=toc;$('toc').onclick=e=>{const b=e.target.closest('button');if(!b)return;const n=+b.dataset.n;$('dToc').close();follow=true;goPage(U[first[n]].p,false);chap(n,0,want)};
const recBy=()=>{const v=new Set(C.map(c=>c.v||bk.voice||'Heart'));return v.size>1?`${v.size} narrators`:[...v][0]};
const looks=()=>{root.dataset.look=P.look;root.style.setProperty('--fs',P.fs+'px');root.style.setProperty('--lh',P.fs<14?1.46:P.fs<17?1.52:1.6);$('sNow').textContent=Math.round(P.fs);$('sMinus').disabled=P.fs<=10;$('sPlus').disabled=P.fs>=30;const on=(q,k,v)=>document.querySelectorAll(q+' button').forEach(b=>{const y=b.dataset[k]===String(v);b.classList.toggle('on',y);b.setAttribute('aria-pressed',y)});on('#looks','l',P.look);on('#speeds','v',P.sp);on('#seaSet','s',P.sea);on('#fullSet','f',P.cast);if(bk&&C.length)on('#voices','o',isLive()?narrOf(bk):'rec')};
$('bLook').onclick=()=>{const play='<svg viewBox="0 0 24 24"><path d="M8 5l12 7-12 7z"/></svg>';$('voices').innerHTML=(C[S.ch].a?`<button data-o="rec" class="best">${play}${esc(recBy())}<small>Recorded, best quality</small></button>`:'')+NARRATORS.map(([n,v])=>`<button data-o="${v}">${play}${n}</button>`).join('');$('fullBox').hidden=!isLive();looks();$('dLook').showModal()};
const size=d=>{P.fs=cap(Math.round(P.fs+d),10,30);looks();layout();save()};$('sMinus').onclick=()=>size(-1);$('sPlus').onclick=()=>size(1);
$('looks').onclick=e=>{const l=e.target.dataset.l;if(l){P.look=l;looks();save()}};
$('speeds').onclick=e=>{const v=+e.target.dataset.v;if(!v)return;P.sp=v;au.playbackRate=au.defaultPlaybackRate=v;looks();save()};
const recast=()=>{parts={};looks();save();const i=S.u;if(want&&isLive()){live.reset();live.go(i)}else live.reset()};
/* tapping a voice picks it and plays its sample; if the story was playing, it carries on in the new voice afterwards */
$('voices').onclick=e=>{const o=e.target.closest('button')?.dataset.o;if(o==null)return;const go=want,i=find(),t=U[i].s;pause();live.reset();if(o==='rec')delete P.vo[bk.id];else P.vo[bk.id]=+o;delete bk._cast;parts={};S.u=i;S.t=t;S.ch=U[i].c;ready=-1;$('fullBox').hidden=!isLive();looks();save();icon();
  const on=()=>{if(go||again){again=false;if(isLive())live.go(S.u);else chap(S.ch,S.t,true)}else if(!isLive())chap(S.ch,S.t,false)};if(go)again=true;taste(o==='rec'?(C[S.ch].v||bk.voice||'heart').toLowerCase():o,on)};let again=false;
$('dLook').addEventListener('close',()=>{if(clip&&clip.onended){const f=clip.onended;clip.pause();f()}});
$('fullSet').onclick=e=>{const f=e.target.dataset.f;if(f==null)return;P.cast=f;recast()};
$('seaSet').onclick=e=>{const s=e.target.dataset.s;if(s==null)return;P.sea=s;looks();save();if(s&&want)sea.play().catch(()=>{});if(!s)sea.pause()};
const setSleep=m=>{sleepCh=m==='ch';sleepAt=+m?Date.now()+m*6e4:0;$('bSleep').style.color=+m||m==='ch'?'var(--lamp)':'';document.querySelectorAll('[data-m]').forEach(b=>{const y=+m||m==='ch'?b.dataset.m===String(m):b.dataset.m==='0';b.classList.toggle('on',y);b.setAttribute('aria-pressed',y)})};setSleep(0);
$('bSleep').onclick=()=>{$('sleepNow').textContent=sleepAt?`Stops in about ${Math.ceil((sleepAt-Date.now())/6e4)} min`:sleepCh?'Stops at the end of this chapter':'Stop the story after';$('dSleep').showModal()};
$('dSleep').addEventListener('click',e=>{const m=e.target.dataset.m;if(m){setSleep(m==='0'?0:m);if(m!=='0'&&!want)start();setTimeout(()=>$('dSleep').close(),380)}});
/* dark mode: a black screen, one tap brings it back, the story keeps playing */
const light=()=>{$('black').hidden=true;$('black').classList.remove('fade');try{if(document.fullscreenElement)document.exitFullscreen()}catch(e){}};
$('bDark').onclick=()=>{$('black').hidden=false;requestAnimationFrame(()=>requestAnimationFrame(()=>$('black').classList.add('fade')));try{root.requestFullscreen?.().catch(()=>{})}catch(e){}};
$('black').onclick=light;

/* ---------- adding stories ---------- */
let tab=WEB?'file':'ask',len=5,cov='',sample=null,got=null;
const pick=(box,k,f)=>$(box).onclick=e=>{const b=e.target.closest('button');if(!b)return;$(box).querySelectorAll('button').forEach(x=>{x.classList.toggle('on',x===b);x.setAttribute('aria-pressed',x===b)});f(b.dataset[k])};
const showTab=v=>{tab=v;$('tFile').hidden=v!=='file';$('tAsk').hidden=v!=='ask';$('tOwn').hidden=v!=='own';$('coverBox').hidden=v==='file';$('bMake').hidden=v==='file';$('bMake').textContent=v==='ask'?'Write it':'Add it';document.querySelectorAll('#tabs button').forEach(b=>b.classList.toggle('on',b.dataset.t===v));note()};
$('tabs').onclick=e=>{const v=e.target.dataset.t;if(v)showTab(v)};if(WEB)document.querySelector('#tabs [data-t=ask]').hidden=true;pick('lens','n',v=>len=+v);pick('lens2','n',v=>len=+v);pick('covers','c',v=>cov=v);
const note=()=>{$('addNote').textContent=tab==='ask'?'Claude writes it chapter by chapter, using your own Claude usage. Keep the app open while it writes.':WEB?'Stories you add stay on this device. Use Backup in the Library to move them.':db?'':'Until saving connects, new stories stay on this device.'};
const prompt=()=>Story.ask($('fWish').value.trim(),len);
$('bClaude').onclick=()=>{$('bClaude').href='https://claude.ai/new?q='+encodeURIComponent(prompt())};
$('bCopy').onclick=()=>navigator.clipboard.writeText(prompt()).then(()=>say('Copied. Paste it to Claude.',2500),()=>{$('outName').textContent='Copy this and send it to Claude';$('outText').value=prompt();$('dOut').showModal()});
const addFile=async(name,text)=>{if(/^\s*\{/.test(text)){try{const j=JSON.parse(text);if(j.nightstand)return restore(j)}catch(e){}}
  const f=Story.parse(text);if(!f.ch.length){say(`There’s no story in ${name}.`);return null}const h=f.head,all=f.ch.map(c=>c.b.map(b=>b[1]||'').join(' ')).join(' '),c=(h.cover||'').toLowerCase();
  const s={id:newId(),own:true,at:Date.now(),title:(h.title||name.replace(/\.\w+$/,'').replace(/[-_]+/g,' ')).slice(0,80),hook:(h.hook||'').slice(0,160),blurb:(h.blurb||all.slice(0,150).replace(/\s+\S*$/,'')+'…').slice(0,600),scene:SCENES[c]?c:guess(all),hue:0,voice:h.voice||'',people:h.people||'',count:f.ch.length,words:all.split(/\s+/).length,ch:[],f};await store(s);return s.id};
const addFiles=async l=>{let id=null;for(const f of l)try{const x=await addFile(f.name,await f.text());if(x)id=x}catch(e){say(`${f.name} didn’t save. This browser may be out of space.`)}if(id){$('dAdd').close();say(l.length>1?'Added.':`“${byId(id)?.title||'Your story'}” is on your shelf.`);land(id)}};
$('fStory').onchange=async e=>{await addFiles([...e.target.files]);e.target.value=''};
addEventListener('dragover',e=>{if(e.dataTransfer?.types?.includes('Files')){e.preventDefault();body.classList.add('drop')}});addEventListener('dragleave',e=>{if(!e.relatedTarget)body.classList.remove('drop')});addEventListener('drop',e=>{body.classList.remove('drop');if(e.dataTransfer?.files?.length){e.preventDefault();addFiles([...e.dataTransfer.files])}});
const drafts=['fIdea','fName','fText','fWish'];try{const d=JSON.parse(localStorage.getItem('nightstand-draft')||'{}');drafts.forEach(i=>$(i).value=d[i]||'')}catch(e){}
const keepDraft=()=>{try{localStorage.setItem('nightstand-draft',JSON.stringify(Object.fromEntries(drafts.map(i=>[i,$(i).value]))))}catch(e){}};drafts.forEach(i=>$(i).addEventListener('input',keepDraft));
$('bAdd').onclick=()=>{showTab(tab);$('dAdd').showModal()};
$('fFile').onchange=async e=>{const f=e.target.files[0];if(!f)return;$('fText').value=await f.text();if(!$('fName').value)$('fName').value=f.name.replace(/\.\w+$/,'');keepDraft()};
const guess=t=>{const s=t.toLowerCase(),K={deep:/\b(ocean|sea|crab|submarine|underwater|diver|abyss|reef)/g,snow:/\b(snow|ice|winter|blizzard|frozen|mountain)/g,city:/\b(city|neon|rain|street|lightning|power|train)/g,lake:/\b(lake|moon|boat|dream|sleep|gentle|river)/g,dawn:/\b(heist|bank|robber|cops?|police|crew|car|getaway|gang)/g,space:/\b(space|planet|ship|star|alien|galaxy|orbit)/g,forest:/\b(forest|woods|tree|wolf|witch|village|cabin|monster)/g};
  return Object.entries(K).map(([k,r])=>[(s.match(r)||[]).length,k]).sort((a,b)=>b[0]-a[0])[0][1]};
const newId=()=>'s'+Date.now().toString(36)+Math.random().toString(36).slice(2,6);
$('bMake').onclick=async()=>{
  if(tab==='own'){const text=$('fText').value.trim(),name=$('fName').value.trim();if(!text){say('Paste a story first.');return}$('bMake').disabled=true;
    try{const has=/^title:/im.test(text.slice(0,400)),id=await addFile((name||'Untitled story')+'.txt',has?text:`title: ${name||'Untitled story'}\n${cov?`cover: ${cov}\n`:''}---\n${text}`);if(id){$('fName').value=$('fText').value='';$('fFile').value='';keepDraft();$('dAdd').close();land(id)}}catch(e){say('That didn’t save. If it’s very long, try adding it in two halves.')}$('bMake').disabled=false;return}
  const idea=$('fIdea').value.trim()||'Surprise me with something good for late at night.';$('bMake').disabled=true;$('bMake').textContent='Planning the story';
  try{sample=sample||await useCap('sample',12e3);if(!sample)throw{code:'none'};
    const p=await sample.json(`Plan an original short story for a storytelling app where it will be read aloud. The reader's idea: ${JSON.stringify(idea)}\nInvent your own characters, places and creatures; if the idea names an existing game, show or book, keep only its mood. Exactly ${len} chapters, with a real hook, rising stakes, a turn the reader won't see coming, and an ending that lands. Avoid stock names and stock twists.\nReply with JSON only: {"title":"1 to 4 words","hook":"one line under 12 words that makes someone press play","blurb":"2 or 3 short sentences with no spoilers","scene":"one of deep, snow, city, lake, dawn, space, forest (the closest cover: deep sea, snowfield, neon city, moonlit lake, heist at sunrise, space, dark woods)","voice":"who tells it and in what tone","chapters":[{"t":"chapter title, 1 to 4 words","beat":"what happens, 2 or 3 sentences"}]}`);
    if(!p?.chapters?.length)throw{code:'bad'};
    const s={id:newId(),own:true,at:Date.now(),title:String(p.title).slice(0,80),hook:String(p.hook||'').slice(0,140),blurb:String(p.blurb||'').slice(0,500),scene:cov||(SCENES[p.scene]?p.scene:'forest'),hue:0,voice:String(p.voice||''),idea,plan:p.chapters.slice(0,12).map(c=>({t:String(c.t||''),beat:String(c.beat||'')})),ch:[]};
    $('fIdea').value='';keepDraft();$('dAdd').close();write(s,true)
  }catch(e){say(e?.code==='not_granted'?'You’ll need to allow Claude for this app to write stories.':e?.code==='rate_limited'?'You’ve hit your Claude limit for now. Try again later.':e?.code==='none'?'Story writing isn’t available here. You can still paste one in.':'The plan didn’t come through. Try again.',6000)}
  $('bMake').disabled=false;$('bMake').textContent='Write it'};
/* ---------- backup, offline ---------- */
const backup=()=>download(`nightstand-backup-${day()}.json`,JSON.stringify({nightstand:1,prefs:P,stories:own()}));
const restore=async j=>{for(const s of j.stories||[])if(s?.id&&s.title&&!own().some(o=>o.id===s.id))await store({...s,own:true});const p=j.prefs||{};for(const[id,b]of Object.entries(p.books||{}))if(!P.books[id]||(b.last||0)>(P.books[id].last||0))P.books[id]=b;for(const m of p.marks||[])if(!P.marks.some(x=>x.id===m.id&&x.u===m.u))P.marks.push(m);for(const[d,n]of Object.entries(p.days||{}))P.days[d]=Math.max(P.days[d]||0,n);if(p.vo)P.vo={...p.vo,...P.vo};for(const k of['fs','look','sp','sea','cast'])if(p[k]!=null)P[k]=p[k];save();looks();drawFeed();say('Backup restored.');$('dMore').close();return null};
const offline=async()=>{const box=await caches.open('nightstand-audio'),have=new Set((await box.keys()).map(r=>r.url));return{box,has:async b=>{if(b.own)return true;const d=await loadBook(b);return d.every(c=>!c.a||have.has(new URL(c.a,location).href))}}};
const more=async()=>{const y=tally();$('mStats').innerHTML=[[spell(y.w)||'0 min','this week'],[y.run,y.run===1?'night in a row':'nights in a row'],[spell(y.all)||'0 min','all together']].map(([a,b])=>`<div><b>${a}</b>${b}</div>`).join('');$('mOff').hidden=!WEB||!('caches'in window);$('mFiles').hidden=!WEB;$('dMore').showModal();if($('mOff').hidden)return;
  const o=await offline(),L=[];for(const b of LIB)if((await loadBook(b).catch(()=>[])).some(c=>c.a))L.push([b,await o.has(b).catch(()=>false)]);$('offList').innerHTML=L.map(([b,h])=>`<button data-id="${b.id}" ${h?'data-h="1"':''}><b><svg class="i" viewBox="0 0 24 24"><path d="${h?'M5 12l5 5 9-10':'M12 4v11m-5-4l5 5 5-5M5 20h14'}"/></svg></b>${esc(b.title)}<i>${h?'Saved':Math.round(b.mins*.43)+' MB'}</i></button>`).join('')};
$('bMore').onclick=more;$('mBack').onclick=backup;$('mRest').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;try{const j=JSON.parse(await f.text());if(!j.nightstand)throw 0;await restore(j)}catch(x){say('That isn’t a Nightstand backup.')}};
$('offList').onclick=async e=>{const b=e.target.closest('button');if(!b||b.disabled)return;const i=b.querySelector('i'),o=await offline(),d=await loadBook(byId(b.dataset.id));b.disabled=true;
  if(b.dataset.h){for(const c of d)if(c.a)await o.box.delete(new URL(c.a,location).href);b.disabled=false;return more2()}
  try{for(let n=0;n<d.length;n++){i.textContent=`${Math.round(n/d.length*100)}%`;const u=new URL(d[n].a,location).href;if(!await o.box.match(u)){const r=await fetch(u);if(!r.ok)throw 0;await o.box.put(u,r)}}await more2()}catch(x){i.textContent='Didn’t finish';b.disabled=false}};
const more2=async()=>{$('dMore').close();await more()};
$('outCopy').onclick=()=>{$('outText').select();navigator.clipboard?.writeText($('outText').value).then(()=>say('Copied.',1500),()=>{})};
if(WEB&&'serviceWorker'in navigator)addEventListener('load',()=>navigator.serviceWorker.register('sw.js').catch(()=>{}));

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
const last=LIB.filter(b=>P.books[b.id]?.last).sort((a,b)=>P.books[b.id].last-P.books[a.id].last)[0];if(last)showBook(last.id);
let rt;addEventListener('resize',()=>{clearTimeout(rt);rt=setTimeout(()=>{if(bk&&!body.classList.contains('lib'))layout()},150)});
document.fonts.ready.then(()=>{if(bk&&!body.classList.contains('lib'))layout()});
}
