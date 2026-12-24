// Keeps the app opening with no signal, and plays recordings that were saved for offline.
const V='46cd2d9f',APP='nightstand-app-'+V,AUDIO='nightstand-audio';
const CORE=['./','index.html',...['scenes.js','story.js','narrator.js','curl.js','app.js'].map(f=>f+'?v='+V),'library.js','app.webmanifest','icons/192.png','fonts/stencil.woff2','fonts/sixcaps.woff2','fonts/dela.woff2','fonts/caprasimo.woff2','fonts/oswald.woff2','fonts/dokdo.woff2','fonts/saira500.woff2','fonts/saira600.woff2','fonts/literata.woff2'];
self.addEventListener('install',e=>e.waitUntil(caches.open(APP).then(c=>c.addAll(CORE.map(u=>new Request(u,{cache:'reload'})))).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(n=>n.startsWith('nightstand-app-')&&n!==APP).map(n=>caches.delete(n)))).then(()=>self.clients.claim())));
/* phones ask for sound in slices, so a saved file has to be able to answer with one */
const slice=async(req,hit)=>{const m=/bytes=(\d*)-(\d*)/.exec(req.headers.get('range')||'');const b=await hit.blob();if(!m)return new Response(b,{headers:{'Content-Type':'audio/mpeg','Content-Length':b.size,'Accept-Ranges':'bytes'}});const n=b.size,s=m[1]?+m[1]:n-+m[2],e=m[1]&&m[2]?Math.min(+m[2],n-1):n-1;return new Response(b.slice(s,e+1),{status:206,headers:{'Content-Type':'audio/mpeg','Content-Range':`bytes ${s}-${e}/${n}`,'Content-Length':e-s+1,'Accept-Ranges':'bytes'}})};
self.addEventListener('fetch',e=>{const u=new URL(e.request.url);if(e.request.method!=='GET'||u.origin!==location.origin)return;
  if(u.pathname.endsWith('.mp3')){e.respondWith(caches.open(AUDIO).then(c=>c.match(u.href)).then(h=>h?slice(e.request,h):fetch(e.request)));return}
  if(u.pathname.includes('/voice/'))return;
  if(u.searchParams.get('v')===V){e.respondWith(caches.match(e.request).then(h=>h||fetch(e.request)));return}
  if(u.pathname.includes('/fonts/')||u.pathname.includes('/icons/')){e.respondWith(caches.match(e.request).then(h=>h||fetch(e.request)));return}
  /* newest first, the saved copy when there's no signal or it's slow */
  e.respondWith((async()=>{const c=await caches.open(APP),old=c.match(e.request,{ignoreSearch:u.pathname.endsWith('/')}),net=fetch(e.request.mode==='navigate'?e.request:new Request(e.request,{cache:'no-cache'})).then(r=>{if(r.ok)c.put(e.request,r.clone());return r});
    try{return await Promise.race([net,new Promise((_,no)=>setTimeout(()=>no('slow'),3500))])}catch(x){return await old||net}})())});
