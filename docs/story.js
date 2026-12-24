// The story file format: reading it, writing it, and the instructions to give Claude. tools/narrate.py reads the same format.
const Story=(()=>{
  const HEAD=/^((?:[A-Za-z ]+:.*\n+)+)-{3,}[ \t]*\n/;
  const parse=raw=>{let body=raw.replace(/\r/g,'').replace(/^[\ufeff \n]+/,'').replace(/^```\w*\n([\s\S]*?)\n```\s*$/,'$1')+'\n';const head={},m=HEAD.exec(body);
    if(m){for(const l of m[1].split('\n')){const i=l.indexOf(':');if(i>0)head[l.slice(0,i).trim().toLowerCase()]=l.slice(i+1).trim()}body=body.slice(m[0].length)}
    const ch=[];let p=[],g='';const flush=()=>{if(!p.length)return;if(!ch.length)ch.push({t:'',m:'',b:[]});const t=p.join(' ').trim(),b=ch.at(-1).b,v=/^\[voice:\s*(\w+)\]$/i.exec(t);if(v){ch.at(-1).v=v[1];p=[];return}const r=/^\[(knock|radio:?\s*([^\]]*))\]\s*([\s\S]*)/i.exec(t);p=[];
      if(r&&r[1].toLowerCase()==='knock')b.push(['k']);else if(r)b.push(['r',r[3].trim(),r[2].trim()]);else b.push(['p',t.replace(/\*\*?([^*]+)\*\*?/g,'$1')])};
    const loose=!/^#{1,3}\s+\S/m.test(body);
    for(const line of body.split('\n')){const s=line.trim(),e=/^={3,}\s*(\S.*?)\s*=*$/.exec(s);if(e){flush();g=e[1];continue}
      if(/^#{1,3}\s+\S/.test(s)){flush();const[t,...k]=s.replace(/^#+\s*/,'').split('|');ch.push({t:t.trim(),m:k.join('|').trim(),b:[],...(g?{g}:{})});g=''}
      else if(loose&&s.length<90&&/^(chapter|part|prologue|epilogue)\b/i.test(s)&&!/[a-z][.!?]["”]?$/.test(s)){flush();ch.push({t:s.replace(/^(chapter|part)\s+[\w-]+\s*[:.–—-]\s*/i,'')||s,m:'',b:[]})}
      else if(/^([*~_\-•]\s*){3,}$/.test(s)){flush();ch.at(-1)?.b.push(['s'])}else if(!s)flush();else p.push(s)}
    flush();let c=ch.filter(x=>x.b.some(b=>b[0]!=='s'));
    /* one huge lump with no chapters: cut it into parts so it's easier to find your place */
    if(c.length===1&&c[0].b.reduce((a,b)=>a+(b[1]||'').length,0)>15000){const o=[];let x=null,n=0;for(const b of c[0].b){if(!x||n>8000){x={t:'Part '+(o.length+1),m:'',b:[]};o.push(x);n=0}x.b.push(b);n+=(b[1]||'').length}c=o}
    return{head,ch:c}};
  const write=s=>[...['title','hook','blurb','cover','voice','audio','pace','radio','people','season'].filter(k=>s.head[k]).map(k=>`${k}: ${String(s.head[k]).replace(/\n/g,' ')}`),'---','',...s.ch.flatMap(c=>[...(c.g?[`=== ${c.g}`,'']:[]),`# ${c.t||'Chapter'}${c.m?' | '+c.m:''}`,'',...(c.v?[`[voice: ${c.v}]`,'']:[]),...c.b.flatMap(b=>[b[0]==='s'?'***':b[0]==='k'?'[knock]':b[0]==='r'?`[radio: ${b[2]||''}] ${b[1]}`:b[1],''])])].join('\n');
  const ask=(idea,n)=>`Write me an original story for my reading app Nightstand, and give it to me as one text file I can download, named like my-story.txt.

What it's about: ${idea||'surprise me with something good for late at night'}
Length: ${n||5} chapters, about 800 words each.

The file has to look exactly like this:

title: The Title
hook: One line under 12 words that makes me press play
blurb: Two or three short sentences with no spoilers.
cover: snow
voice: Heart
people: Ana f, Tom m, Pip child
---

# First Chapter Title

Normal paragraphs with a blank line between them.

***

# Second Chapter Title

More story.

Rules for the file:
- cover is one of: deep (deep sea), snow, city (neon city), lake (moonlit lake), dawn (heist at sunrise), space, forest (dark woods), antlers (a deer that stands up on a dark road). Pick the closest.
- voice is one of: Heart, Bella, Sarah, Nicole (whispery), Emma (British), Michael, Fenrir, Puck, George (British).
- If different people tell different chapters, give a chapter its own voice with a line like [voice: Michael] right under its title.
- people lists everyone who talks, each with f, m or child.
- Each chapter starts with # and a title. *** on its own line is a scene break.
- A line that comes over a radio, phone or speaker is its own paragraph, starting like this: [radio: Tom] Can anybody hear me?
- No other formatting, no notes before or after the story.

It will be read out loud, so write plain, vivid sentences that sound good spoken. Invent your own characters and world. End each chapter on a pull into the next one.`;
  return{parse,write,ask}})();
