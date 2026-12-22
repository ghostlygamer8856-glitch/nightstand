// Casting (who says which words, in which voice) and the bridge to the built-in narrator in voice/worker.js.
const NARRATORS=[['June',0],['Theo',5],['Boone',6],['Mara',2],['Otis',7],['Poppy',1],['Hollis',9],['Sable',4],['Jude',8]];/* name, voice number; 0-4 women, 5-9 men; clearest first (voice 3 dropped too many words) */
const Voice=(()=>{
  let w=null,ready=null,n=0;const wait=new Map(),V={state:'off',progress:0,rtf:.8,steps:6};
  V.setup=on=>ready||(ready=new Promise((ok,no)=>{V.state='loading';try{w=new Worker('voice/worker.js')}catch(e){V.state='bad';ready=null;return no(e)}
    const bad=e=>{V.state='bad';wait.forEach(x=>x[1](e));wait.clear();no(e)};
    w.onerror=e=>bad(Error(e.message||'worker'));
    w.onmessage=({data:m})=>{if(m.progress!=null){V.progress=m.progress;V.on?.(m.progress)}else if(m.ready){V.state='ready';ok()}else if(m.fail)bad(Error(m.fail));else{const x=wait.get(m.id);wait.delete(m.id);if(!x)return;if(m.err)x[1](Error(m.err));else{const d=m.pcm.length/m.sr;V.rtf=V.rtf*.7+m.took/1000/d*.3;V.steps=V.rtf<.35?10:V.rtf<.7?8:V.rtf<.95?6:5;x[0](m.pcm)}}};
    w.postMessage({load:1})}));
  V.say=(text,voice,speed,job,seed)=>new Promise((ok,no)=>{const id=++n;wait.set(id,[ok,no]);w.postMessage({id,job,text,voice,speed,steps:V.steps,seed})});
  V.drop=job=>w?.postMessage({drop:job});
  return V})();

const Cast=(()=>{
  const SAY='said|asked|whispered|shouted|called|yelled|muttered|replied|answered|added|repeated|bellowed|announced|reported|breathed|murmured|snapped|agreed|hissed|cried|continued|began|admitted|decided|warned|growled|laughed|sighed|told|went on|says|asks';
  const rx=n=>n.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
  /* for stories with no cast list: find who gets speech tags, guess he or she from the words nearby, hand out voices */
  const auto=(text,narr)=>{const c={},re=new RegExp(`(?:["”’]\\s+(?:${SAY})\\s+([A-Z][a-z]+)|["”]\\s+([A-Z][a-z]+)\\s+(?:${SAY}))`,'g');let m;while(m=re.exec(text)){const n=m[1]||m[2];if(!/^(He|She|It|They|I|We|The|Then|And|But|You)$/.test(n))c[n]=(c[n]||0)+1}
    const f=[0,2,1,4].filter(v=>v!==narr),h=[5,6,7,9,8].filter(v=>v!==narr),o={};
    Object.entries(c).sort((a,b)=>b[1]-a[1]).slice(0,10).forEach(([n])=>{let s=0,x;const near=new RegExp(`\\b${n}\\b[^\\n]{0,90}`,'g');while(x=near.exec(text))s+=(x[0].match(/\b(she|her)\b/gi)||[]).length-(x[0].match(/\b(he|his|him)\b/gi)||[]).length;const list=s>0?f:h;o[n]=list[0];list.push(list.shift())});return o};
  /* "Ana f, Tom m, Pip child" -> a voice each */
  const people=(line,narr)=>{const f=[0,2,1,4].filter(v=>v!==narr),h=[5,6,7,9,8].filter(v=>v!==narr),o={he:[]};for(const x of(line||'').split(',')){const m=/^\s*(.+?)\s+(f|m|child)\s*$/i.exec(x);if(!m)continue;const k=m[2].toLowerCase();if(k==='child')o[m[1]]=1;else{const l=k==='f'?f:h;o[m[1]]=l[0];l.push(l.shift())}}return Object.keys(o).length>1?o:null};
  /* paras: [{units:[text...], who}] -> for each unit, [{x,v,radio}] */
  const chapter=(paras,cast,narr,full)=>{const names=Object.keys(cast||{}).filter(n=>typeof cast[n]==='number').sort((a,b)=>b.length-a.length).map(n=>({n,v:cast[n],a:new RegExp(`\\b(?:${SAY})\\b[^.?!"“”]{0,22}\\b${rx(n)}\\b`),b:new RegExp(`\\b${rx(n)}\\b(?: \\w+ly)?,? (?:${SAY})\\b`),s:new RegExp(`(?:^|[.!?] )(?:The |the )?${rx(n)}\\b`),any:new RegExp(`\\b${rx(n)}\\b`)}));
    const last={he:null,she:null,it:null};let recent=[],gap=9;const sex=p=>(cast.it||[]).includes(p.n)?'it':(cast.he||[]).includes(p.n)?'he':p.v<5?'she':'he';
    const mean=narrText=>{const by=k=>{let best=null,at=1e9;for(const p of names){const m=k(p).exec(narrText);if(m&&m.index<at){at=m.index;best=p}}return best};
      let p=by(x=>x.a)||by(x=>x.b);const me=new RegExp(`\\bI (?:${SAY})\\b|\\b(?:${SAY}) I\\b`).exec(narrText);if(p)return p;if(me)return'me';
      let m=new RegExp(`\\b(he|she|it) (?:\\w+ly )?(?:${SAY})\\b|\\b(?:${SAY}) (he|she|it)\\b`,'i').exec(narrText);if(m)return last[(m[1]||m[2]).toLowerCase()];
      if(/^I\b/.test(narrText.trim()))return'me';p=by(x=>x.s);if(p)return p;m=/^\s*(He|She|It)\b/.exec(narrText);if(m)return last[m[1].toLowerCase()];return undefined};
    return paras.map(P=>{
      if(P.who!==undefined)return P.units.map(x=>[{x,v:cast?.[P.who]??narr,radio:1}]);
      if(!full)return P.units.map(x=>[{x,v:narr}]);
      const all=P.units.join(' ');let q=false,nt='';for(const ch of all){if(ch==='“'||(ch==='"'&&!q)){q=true;nt+=' '}else if(ch==='”'||(ch==='"'&&q)){q=false;nt+=' '}else if(!q)nt+=ch}
      const talk=/["“]/.test(all);let who=null;
      if(talk){nt=nt.trim();who=nt?mean(nt):undefined;if(who===undefined)who=gap<2&&recent.length>1?recent[1]:null;if(who){recent=[who,...recent.filter(r=>r!==who)].slice(0,2)}gap=0}else gap++;
      let at=-1;for(const p of names){const re=new RegExp(p.any,'g');let m;while(m=re.exec(nt||all)){if(m.index>at||true)last[sex(p)]=last[sex(p)]&&m.index<at?last[sex(p)]:p;at=Math.max(at,m.index)}}
      if(who&&who!=='me')last[sex(who)]=who;
      const v=who&&who!=='me'?who.v:narr;let open=false;
      return P.units.map(u=>{const o=[];let b='';const put=()=>{const x=b.trim();b='';if(!/[\p{L}\p{N}]/u.test(x)){if(o.length&&x)o[o.length-1].x+=x;return}const z=open?v:narr,l=o[o.length-1];if(l&&l.v===z)l.x+=' '+x;else o.push({x,v:z})};
        for(const ch of u){if(ch==='“'||(ch==='"'&&!open)){put();open=true}else if(ch==='”'||(ch==='"'&&open)){put();open=false}else b+=ch}put();return o.length&&o.every(z=>z.x.length>=38)?o:[{x:u,v:o.length===1&&u.length>=30?o[0].v:narr}]})})};
  return{auto,people,chapter}})();
