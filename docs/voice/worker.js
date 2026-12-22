// The built-in narrator. Runs Supertonic (Supertone Inc., weights under OpenRAIL-M, see NOTICE.txt) inside the page,
// on this device: text in, sound out. Messages in: {load:base} then {id,text,voice,speed,steps,seed}. Out: {id,pcm,sr}.
importScripts('ort.wasm.min.js');
const PARTS={duration:['duration.bin'],text:['text1.bin','text2.bin'],vector:['vector1.bin','vector2.bin','vector3.bin'],vocoder:['vocoder1.bin','vocoder2.bin'],voices:['voices.bin'],index:['index.bin']};
const SIZE=84260000,SR=44100,HOP=3072,DIM=144;let S={},ttl,dp,idx;
const store=async()=>{try{return await caches.open('narrator-v2')}catch(e){return null}};
let got=0,told=0;const tell=n=>{got+=n;if(got-told>4e5||n===0){told=got;postMessage({progress:Math.min(1,got/SIZE)})}};
const plain=b=>new Uint8Array(b)[0]===31&&new Uint8Array(b)[1]===139?new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer():b;
const file=async(name,box)=>{const url=new URL('n-'+name,self.location.href).href;let r=box&&await box.match(url).catch(()=>null);if(r){const b=await r.arrayBuffer();tell(b.byteLength);return plain(b)}
  for(let t=0;;t++)try{const f=await fetch(url);if(!f.ok)throw Error('HTTP '+f.status);const rd=f.body.getReader(),a=[];let n=0;for(;;){const{done,value}=await rd.read();if(done)break;a.push(value);n+=value.length;tell(value.length)}
    const o=new Uint8Array(n);let p=0;for(const c of a){o.set(c,p);p+=c.length}if(box)try{await box.put(url,new Response(o.slice()))}catch(e){}return await plain(o.buffer)}catch(e){if(t>2)throw e;await new Promise(z=>setTimeout(z,900))}};
const get=async(k,box)=>{const bs=await Promise.all(PARTS[k].map(f=>file(f,box)));if(bs.length===1)return bs[0];const o=new Uint8Array(bs.reduce((a,b)=>a+b.byteLength,0));let p=0;for(const b of bs){o.set(new Uint8Array(b),p);p+=b.byteLength}return o.buffer};
const load=async()=>{try{caches.delete('narrator-v1')}catch(e){}const box=await store(),q={};
  /* download everything at once, then start the engine as pieces land */
  for(const k of Object.keys(PARTS)){q[k]=get(k,box);q[k].catch(()=>{})}const wasm=file('runtime.bin',box);wasm.catch(()=>{});
  ort.env.wasm.numThreads=1;ort.env.wasm.wasmPaths=new URL('./',self.location.href).href;ort.env.wasm.wasmBinary=await wasm;
  const v=await q.voices;ttl=new Float32Array(v,48,10*50*256);dp=new Float32Array(v,48+ttl.byteLength,10*8*16);idx=new Int32Array(await q.index);
  for(const k of['duration','text','vector','vocoder']){S[k]=await ort.InferenceSession.create(new Uint8Array(await q[k]),{executionProviders:['wasm'],graphOptimizationLevel:'all',enableMemPattern:false});q[k]=null}
  postMessage({ready:true})};
const clean=t=>{t=t.replace(/\bDr\.?(?= [A-Z])/g,'Doctor').replace(/\bMrs\.?(?= [A-Z])/g,'Missus').replace(/\bMr\.?(?= [A-Z])/g,'Mister').normalize('NFKD').replace(/[\u{1F000}-\u{1FAFF}\u2600-\u27BF]/gu,'').replace(/[–‑—―]/g,m=>m==='—'||m==='―'?', ':'-').replace(/[“”«»„]/g,'"').replace(/[‘’´`]/g,"'").replace(/…/g,'...').replace(/[_|/#*~\[\]]/g,' ').replace(/&/g,' and ').replace(/@/g,' at ').replace(/\s+([,.!?;:])/g,'$1').replace(/,\s*,/g,',').replace(/""+/g,'"').replace(/\s+/g,' ').trim();
  if(!/[.!?;:,'")\]]$/.test(t))t+='.';return `<en>${t}</en>`};
const T=(d,s,k='float32')=>new ort.Tensor(k,d,s);
const noise=(n,seed)=>{let a=seed>>>0||1;const u=()=>{a=(a+0x6D2B79F5)|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};const o=new Float32Array(n);for(let i=0;i<n;i+=2){const r=Math.sqrt(-2*Math.log(u()+1e-9)),h=6.2831853*u();o[i]=r*Math.cos(h);if(i+1<n)o[i+1]=r*Math.sin(h)}return o};
const speak=async({text,voice,speed,steps=6,seed=7})=>{
  const ids=[];for(const c of clean(text)){const n=c.codePointAt(0),i=n<65536?idx[n]:-1;if(i>=0)ids.push(BigInt(i))}
  const n=ids.length,ti=T(BigInt64Array.from(ids),[1,n],'int64'),tm=T(new Float32Array(n).fill(1),[1,1,n]),st=T(ttl.slice(voice*12800,(voice+1)*12800),[1,50,256]),sd=T(dp.slice(voice*128,(voice+1)*128),[1,8,16]);
  const dur=(await S.duration.run({text_ids:ti,style_dp:sd,text_mask:tm})).duration.data[0]/speed,L=Math.ceil(dur*SR/HOP),emb=(await S.text.run({text_ids:ti,style_ttl:st,text_mask:tm})).text_emb;
  const lm=T(new Float32Array(L).fill(1),[1,1,L]),tot=T(Float32Array.of(steps),[1]);let x=T(noise(DIM*L,seed),[1,DIM,L]);
  for(let i=0;i<steps;i++)x=(await S.vector.run({noisy_latent:x,text_emb:emb,style_ttl:st,latent_mask:lm,text_mask:tm,current_step:T(Float32Array.of(i),[1]),total_step:tot})).denoised_latent;
  const w=(await S.vocoder.run({latent:x})).wav_tts.data;return w.slice(0,Math.min(w.length,Math.floor((dur+.12)*SR)))};
let chain=Promise.resolve(),dead=new Set();
onmessage=({data:m})=>{if(m.load)load().catch(e=>postMessage({fail:String(e?.message||e)}));else if(m.drop)dead.add(m.drop);else chain=chain.then(async()=>{if(dead.has(m.job))return;try{const t=performance.now(),pcm=await speak(m);postMessage({id:m.id,job:m.job,pcm,sr:SR,took:performance.now()-t},[pcm.buffer])}catch(e){postMessage({id:m.id,job:m.job,err:String(e?.message||e)})}})};
