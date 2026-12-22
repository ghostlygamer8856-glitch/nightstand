// Moving cover scenes. Each is drawn in units where the screen is at least 400 wide and 800 tall.
// draw(c, W, H, t, s, p, q): t seconds, s scroll 0 (cover) to 1 (revealed), p and q finger position -1..1
const SCENES={};
{
const TAU=Math.PI*2,mix=(a,b,k)=>a+(b-a)*k,cl=(v,a=0,b=1)=>Math.max(a,Math.min(b,v)),ease=k=>k*k*(3-2*k);
const hex=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16));
const col=(a,b,k,o=1)=>{const x=hex(a),y=hex(b);return `rgba(${x.map((v,i)=>Math.round(mix(v,y[i],cl(k)))).join()},${o})`};
const R=(n,seed)=>{let v=seed;return Array.from({length:n},()=>(v=(v*16807+11)%2147483647)/2147483647)};
const grad=(c,y0,y1,...st)=>{const g=c.createLinearGradient(0,y0,0,y1);st.forEach((s,i)=>g.addColorStop(i/(st.length-1),s));return g};
const glow=(c,x,y,r,rgb,o)=>{const g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,`rgba(${rgb},${o})`);g.addColorStop(1,`rgba(${rgb},0)`);c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2)};
const poly=(c,a)=>{c.beginPath();for(let i=0;i<a.length;i+=2)c.lineTo(a[i],a[i+1]);c.closePath();c.fill()};
const dot=(c,x,y,r)=>{c.beginPath();c.arc(x,y,r,0,TAU);c.fill()};
const r1=R(900,77),r2=R(900,1234);

/* DEEP: a colossal crab over one lit station */
const shell=new Path2D('M-230 12C-210-80-120-138 0-142S210-80 230 12C220 46 172 62 130 62L100 78 68 68 40 84 0 74-40 84-68 68-100 78-130 62C-172 62-220 46-230 12Z');
const clawP=new Path2D('M-130 56L-246 76-258 196-206 226-166 130ZM-220 100C-170 92-130 130-116 192-108 230-116 270-140 298-134 262-142 240-156 228-154 258-166 284-192 300-190 250-208 220-220 210Z');
SCENES.deep=(c,W,H,t,s,p,q)=>{const X=W/2,e=ease(s),G=512+e*26;
  const g=c.createRadialGradient(X,300,10,X,300,Math.max(W,H)*.72);g.addColorStop(0,col('#35979a','#1c6168',e));g.addColorStop(.45,col('#11525a','#0a343b',e));g.addColorStop(1,'#04161a');c.fillStyle=g;c.fillRect(0,0,W,H);
  for(let i=0;i<6;i++){const x=X-260+i*104+Math.sin(t*.2+i*2)*26-p*10;c.fillStyle=`rgba(190,240,230,${(.05+.03*Math.sin(t*.5+i))*(1-e*.8)})`;poly(c,[x-14,-10,x+22,-10,x+70+i*16,460,x-50+i*16,460])}
  const leg=(x,kx,ky,fx,w,off,o)=>{const k=Math.sin(t*.45+kx)*4,d=off*p*8;c.fillStyle=o;poly(c,[X+x-w+d,215,X+kx-w*.8+d,ky+k,X+fx+d*.6,G+8,X+kx+w*.9+d,ky+w*.5+k,X+x+w+d,235]);dot(c,X+kx+d,ky+2+k,w*.95)};
  for(const m of[-1,1]){leg(m*80,m*160,150,m*130,13,.5,'#0f4a52');leg(m*105,m*208,170,m*182,13,.5,'#0f4a52')}
  for(const m of[-1,1]){leg(m*110,m*170,118,m*96,17,1,'#08303a');leg(m*140,m*226,140,m*156,19,1,'#08303a')}
  c.save();c.translate(X-p*12,200+Math.sin(t*.5)*4+e*46);const k=1+e*.3;c.scale(k,k);
  c.fillStyle='#051d22';c.fill(shell);
  c.fillStyle='#0c3f46';for(let r=0;r<5;r++)for(let i=-r-3;i<=r+3;i++){const x=i*(27+r*2);if(Math.abs(x)<205){c.beginPath();c.ellipse(x,-116+r*33+i*i*(1.5-r*.12),7+r,4.5+r*.6,0,0,TAU);c.fill()}}
  const lid=cl(Math.abs(Math.sin(t*.37))*30-.4);
  for(const m of[-1,1]){const ex=m*53+p*5,ey=112+q*3+Math.sin(t*.8+m)*3;c.fillStyle='#051d22';poly(c,[m*34-8,64,ex-8,ey-8,ex+8,ey-8,m*34+10,64]);dot(c,ex,ey,13+e*5);
    glow(c,ex+p*4,ey+q*4,26+e*30,'238,106,76',.25+e*.35);c.fillStyle='#ee6a4c';c.beginPath();c.ellipse(ex+p*4,ey+2+q*4,4.4+e*3.5,(4.4+e*3.5)*lid,0,0,TAU);c.fill();c.fillStyle='#ffe0d2';if(lid>.5)dot(c,ex+p*4+1.4,ey+q*4,1.4+e)}
  c.restore();
  for(const m of[-1,1]){c.save();c.translate(X-p*20-m*e*34,204+Math.sin(t*.6+m)*6+e*34);c.scale(m*(1+e*.16),1+e*.16);c.rotate(-e*.08);c.fillStyle='#041a1e';c.fill(clawP);c.restore()}
  c.fillStyle='#04161a';c.beginPath();c.moveTo(-5,G+8);for(let x=0;x<=W+20;x+=20)c.lineTo(x,G+Math.sin(x*.021)*5);c.lineTo(W+5,H+5);c.lineTo(-5,H+5);c.fill();
  const f=(.82+.1*Math.sin(t*7)*Math.sin(t*2.3))*(e>.8?.4+.6*(Math.sin(t*9)>-.6):1);
  glow(c,X,G-18,84,'242,212,121',.55*f);c.fillStyle='#02090b';c.beginPath();c.roundRect(X-24,G-22,22,17,6);c.roundRect(X+3,G-19,20,14,5);c.rect(X-3,G-11,8,3);c.rect(X-13,G-36,1.5,16);c.fill();
  c.fillStyle=`rgba(255,226,138,${f})`;for(const x of[-20,-11,8,16])c.fillRect(X+x,G-16,4,4);if(Math.sin(t*3)>0)dot(c,X-12.3,G-37,1.8);
  for(let i=0;i<90;i++){const z=.3+r1[i]*1.2;c.fillStyle=`rgba(207,230,223,${.12+r2[i]*.4})`;dot(c,(r1[i+100]*W+Math.sin(t*.3+i)*12-p*22*z+W)%W,(r2[i+100]*H*.8+t*7*z-s*180*z+H*4)%(H*.8),z*1.2)}
};

/* SNOW: tall still figures that only move inside the gusts */
SCENES.snow=(c,W,H,t,s,p,q)=>{const X=W/2,e=ease(s),cyc=t/8,n=Math.floor(cyc+.5),g=Math.exp(-Math.pow(((cyc+.5)%1-.5)*7,2));
  c.fillStyle=grad(c,0,H,'#22344a','#58748a','#a8bcc7','#7d95a3','#2c3f50');c.fillRect(0,0,W,H);
  const by=mix(330,120,e);c.fillStyle=`rgba(24,34,48,${e*.6})`;c.beginPath();c.moveTo(-20,440);c.bezierCurveTo(W*.08,by+60,X-150,by,X-p*8,by-10);c.bezierCurveTo(X+130,by,W*.94,by+90,W+20,440);c.fill();
  c.fillStyle='#6f8898';c.beginPath();c.moveTo(-5,420);for(let i=0;i<=20;i++)c.lineTo(i/20*W-p*3,392+Math.sin(i*1.7)*9+Math.sin(i*.6)*12);c.lineTo(W+5,H);c.lineTo(-5,H);c.fill();
  c.strokeStyle='#33485a';c.lineWidth=1.6;[.06,.13,.2,.38,.46,.55,.64,.9,.94].forEach((x,i)=>{const a=X+(x-.5)*Math.min(W,520)-p*4,b=392+Math.sin(x*34)*9;c.beginPath();c.moveTo(a-3,b+8);c.lineTo(a,b-52);c.lineTo(a+3,b+8);c.moveTo(a-2,b-14);c.lineTo(a+1.5,b-28);c.stroke()});
  c.fillStyle=grad(c,430,H,'#a9bcc6','#dbe5e9','#4f6778');c.beginPath();c.moveTo(-5,446);for(let i=0;i<=20;i++)c.lineTo(i/20*W,440+Math.sin(i*.9+1)*7);c.lineTo(W+5,H);c.lineTo(-5,H);c.fill();
  const fig=(x,y,h,k,dark)=>{const w=h*.055,l=p*h*.012+Math.sin(t*.25+x)*.8;c.fillStyle=dark;c.beginPath();c.moveTo(x-w,y);c.lineTo(x-w*.9,y-h*.62);c.lineTo(x-w*1.25,y-h*.66);c.lineTo(x-w*.8+l,y-h*.86);c.quadraticCurveTo(x-w*.55+l*2,y-h*1.02,x+w*.3+l*3,y-h);c.quadraticCurveTo(x+w*.9+l*3,y-h*.97,x+w*.75+l,y-h*.85);c.lineTo(x+w*1.25,y-h*.66);c.lineTo(x+w*.9,y-h*.62);c.lineTo(x+w,y);c.lineTo(x+w*.25,y);c.lineTo(x+w*.12,y-h*.5);c.lineTo(x-w*.12,y-h*.5);c.lineTo(x-w*.25,y);c.fill();
    c.fillStyle='rgba(225,236,241,.35)';poly(c,[x-w*.9,y-h*.62,x-w*.5,y-h*.62,x-w*.4+l,y-h*.88,x-w*.7+l,y-h*.86])};
  const st=n%4,F=[[-.42,446,150,0],[.36,452,170,1],[-.2,462,215,2],[.47,478,280,3],[-.5,520,400,4]];
  F.forEach(([x,y,h,i])=>{const on=cl(e*6-i*.9+.9+(st>=i%4?.6:0));if(on<=0)return;const z=1+e*(.25+i*.12)+(st>i%3?.07:0);c.globalAlpha=cl(on);fig(X+x*Math.min(W,460)*(1-e*.12)+(R(1,n*31+i*7+3)[0]-.5)*26-p*(6+i*7),y+e*i*10,h*z,i,col('#7d94a3','#1b2935',.25+i*.18+e*.2));c.globalAlpha=1});
  const hx=X+16-p*16,hy=512+e*14;glow(c,hx,hy,90,'255,214,130',.55);c.strokeStyle='#1c2833';c.lineWidth=2.5;c.beginPath();for(const x of[-17,-6,6,17]){c.moveTo(hx+x,hy+6);c.lineTo(hx+x*1.15,hy+32)}c.stroke();c.fillStyle='#1c2833';c.fillRect(hx-22,hy-12,44,20);poly(c,[hx-28,hy-11,hx,hy-28,hx+28,hy-11]);c.fillRect(hx+9,hy-34,4,14);c.fillStyle='#e9f1f4';poly(c,[hx-28,hy-12,hx,hy-29,hx+28,hy-12,hx,hy-24]);
  c.fillStyle=`rgba(255,217,130,${.85+.1*Math.sin(t*5)})`;c.fillRect(hx-17,hy-7,14,9);c.fillRect(hx+3,hy-7,14,9);
  c.fillStyle=`rgba(214,226,232,${g*.8})`;c.fillRect(0,0,W,H*.72);
  c.lineCap='round';for(let i=0;i<150;i++){const z=.4+r1[i]*1.6,v=(26+g*150)*z,x=((r2[i]*W*1.2+t*34*z+p*-30*z)%(W*1.2))-W*.1,y=(r1[i+200]*H+t*46*z+s*90*z)%H;c.strokeStyle=`rgba(255,255,255,${.25+z*.28})`;c.lineWidth=z*1.5;c.beginPath();c.moveTo(x,y);c.lineTo(x-v*.12-1,y-v*.06-1);c.stroke()}
  c.fillStyle=grad(c,H*.42,H,'rgba(20,32,44,0)','rgba(20,32,44,.72)','rgba(20,32,44,.95)');c.fillRect(0,H*.42,W,H*.58);
};

/* CITY: rain, storm rails, and a courier riding to the Spire */
const bld=R(400,991);
SCENES.city=(c,W,H,t,s,p,q)=>{const X=W/2,e=ease(s),beat=t%7.3,fl=Math.max(Math.exp(-beat*5)*(Math.sin(beat*46)>-.3?1:.25),e>.72?Math.exp(-((t*1.3)%2.2)*4)*.9:0);
  c.fillStyle=grad(c,0,H*.7,col('#0a1030','#6b7cff',fl*.7),col('#1d2560','#b9c6ff',fl*.8),col('#7a3f84','#e9edff',fl*.8),col('#ff8f6b','#fff2ea',fl*.8));c.fillRect(0,0,W,H);
  c.save();const zm=1+e*.5;c.translate(X,190);c.scale(zm,zm);c.translate(-X,-190-e*10);
  for(let i=0;i<14;i++){const x=((r1[i]*W*1.5+t*5*(1+r2[i]))%(W*1.5))-W*.25,y=20+r2[i+20]*130+e*80;c.fillStyle=col('#141b45','#8f9cf0',fl*.8,.75);c.beginPath();c.ellipse(x,y,110+r1[i+30]*70,26+r2[i]*20,0,0,TAU);c.fill()}
  const top=170+e*20,sx=X-p*6;
  if(fl>.15||e>.72){c.strokeStyle=`rgba(236,240,255,${cl(Math.max(fl,.1))})`;c.lineWidth=2.6+fl*3;c.lineJoin='miter';c.beginPath();const sd=Math.floor(t*(e>.72?1.3/2.2:1/7.3));const z=R(12,sd*97+5);let x=sx;c.moveTo(x,top);for(let i=1;i<10;i++){x+=(z[i]-.5)*56;c.lineTo(x,top-i*(top+30)/9)}c.stroke()}
  const row=(n,y,w,h,o,sh,win,off)=>{for(let i=-1;i<n;i++){const k=(i+1+off)%180,bw=w*(.75+bld[k]*.6),x=i*W/(n-1)-bw/2-p*sh*1.6,bh=h*(.5+bld[k+90]),yy=y-bh+e*sh*5;c.fillStyle=o;c.fillRect(x,yy,bw,H);if(win){for(let a=0;a<Math.floor(bw/9)-1;a++)for(let b=0;b<14;b++)if(bld[(a*7+b*13+k*5)%390]>.62){c.fillStyle=bld[(a+b*3+k)%390]>.8?'rgba(126,232,255,.75)':'rgba(255,214,150,.6)';c.fillRect(x+6+a*9,yy+10+b*13,4,6)}}}};
  row(12,560,54,150,col('#4a3a78','#aab6ff',fl*.6),4,0,0);
  c.fillStyle=col('#111844','#5a68c8',fl*.6);poly(c,[sx-34,H,sx-22,top+150,sx-12,top+60,sx-3,top+20,sx-1.5,top,sx+1.5,top,sx+3,top+20,sx+12,top+60,sx+22,top+150,sx+34,H]);
  for(let i=0;i<34;i++){c.fillStyle=`rgba(126,232,255,${.35+.4*(Math.sin(t*2-i*.5)>.6)})`;const w=5+i*.55;c.fillRect(sx-w,top+78+i*13,w*2,3)}
  row(8,600,62,170,col('#161d4c','#6d7be0',fl*.5),9,1,40);
  const rails=[[-.1,430],[1.1,470],[-.1,590],[1.1,620]];
  rails.forEach(([rx,ry],i)=>{const ax=rx*W,ay=ry+e*70,bx=sx,yb=top+95+i*22,cx=(ax+bx)/2,cy=Math.max(ay,yb)+34;const at=k=>[(1-k)*(1-k)*ax+2*k*(1-k)*cx+k*k*bx,(1-k)*(1-k)*ay+2*k*(1-k)*cy+k*k*yb];
    c.strokeStyle='rgba(255,150,92,.75)';c.lineWidth=2.2;c.beginPath();c.moveTo(ax,ay);c.quadraticCurveTo(cx,cy,bx,yb);c.stroke();
    for(let j=0;j<3;j++){const[a,b]=at((t*.22+j/3+i*.17)%1);glow(c,a,b,12,'126,232,255',.8)}
  });
  row(5,650,92,120,'#0a0f2c',18,1,90);
  [[.1,560,'255,95,162',14,54],[.86,540,'126,232,255',14,62],[.72,610,'255,95,162',34,12]].forEach(([x,y,o,w,h],i)=>{const on=Math.sin(t*3.1+i*2)>-.93?.9:.25,a=x*W-p*28,b=y+e*90;glow(c,a+w/2,b+h/2,60,o,.4*on);c.fillStyle=`rgba(${o},${on})`;c.fillRect(a,b,w,h);c.fillStyle='#0a0f2c';for(let j=0;j<3;j++)w<h?c.fillRect(a+4,b+7+j*h/3,w-8,h/6):c.fillRect(a+5+j*w/3,b+4,w/6,h-8)});
  c.restore();
  {const ax=-30,ay=470+e*40,cx=X-p*30,cy=590+e*20,bx=W+30,yb=330-e*40,at=k=>[(1-k)*(1-k)*ax+2*k*(1-k)*cx+k*k*bx,(1-k)*(1-k)*ay+2*k*(1-k)*cy+k*k*yb];
    c.strokeStyle='#ff9a5c';c.lineWidth=4.5;c.beginPath();c.moveTo(ax,ay);c.quadraticCurveTo(cx,cy,bx,yb);c.stroke();c.strokeStyle='#ffe0c2';c.lineWidth=1.2;c.stroke();
    const k=(t*.17+e*.55)%1.15,[a,b]=at(k),[a2,b2]=at(k+.02),an=Math.atan2(b2-b,a2-a);for(let j=1;j<26;j++){const[u,v]=at(k-j*.013);if(k-j*.013>0)glow(c,u,v,26*(1-j/30),'126,232,255',.6*(1-j/26))}
    c.save();c.translate(a,b-3);c.rotate(an);c.scale(2.1,2.1);c.fillStyle='#7ee8ff';c.fillRect(-14,-4,28,3);c.fillStyle='#080b24';poly(c,[-9,-4,-5,-14,1,-23,9,-22,7,-13,12,-10,10,-4,6,-4,5,-9,0,-11,-4,-4]);dot(c,10,-27,4.6);c.fillStyle='#ff5fa2';poly(c,[6,-24,-13,-28+Math.sin(t*14)*3,-17,-23+Math.sin(t*11)*3,4,-21]);c.fillStyle='#f4f6ff';dot(c,0,-26,4);poly(c,[-4,-28,-2,-35,0,-30,3,-35,4,-28]);glow(c,0,-26,20,'210,200,255',.75);c.restore()}
  c.strokeStyle='rgba(190,214,255,.34)';c.lineWidth=1.1;c.beginPath();for(let i=0;i<170;i++){const z=.6+r1[i],x=(r2[i]*(W+90)-t*70*z+(W+90)*999)%(W+90)-20-p*20*z,y=(r1[i+300]*H+t*720*z)%H;c.moveTo(x,y);c.lineTo(x-3*z,y+20*z)}c.stroke();
  c.fillStyle=grad(c,H*.6,H,'rgba(8,11,34,0)','rgba(8,11,34,.95)');c.fillRect(0,H*.6,W,H*.4);
};

/* LAKE: a small boat on the moon's path */
SCENES.lake=(c,W,H,t,s,p,q)=>{const X=W/2,e=ease(s),Y=430,mx=X+p*5,my=mix(190,352,e),mr=56+e*22,M=col('#f6f3e2','#ffd58a',e),mrgb=e>.5?'255,213,138':'246,243,226';
  c.fillStyle=grad(c,0,Y,col('#0b1434','#131535',e),col('#273767','#4a3f6b',e),col('#5a6ca3','#c98a7c',e));c.fillRect(0,0,W,Y+2);
  for(let i=0;i<120;i++){c.fillStyle=`rgba(255,255,255,${(.2+.6*Math.abs(Math.sin(t*(.3+r1[i])+i)))*(1-e*.4)})`;dot(c,(r1[i]*W-p*4+W)%W,r2[i]*Y*.9,.5+r2[i+50])}
  glow(c,mx,my,240,mrgb,.4);c.fillStyle=M;dot(c,mx,my,mr);c.fillStyle='rgba(120,120,150,.13)';dot(c,mx-18,my-12,12);dot(c,mx+16,my+14,9);dot(c,mx+8,my-24,6);
  for(const[a,o,sh]of[[26,col('#2a3a68','#6b5477',e),6],[14,'#18244a',12]]){c.fillStyle=o;c.beginPath();c.moveTo(-5,Y);for(let i=0;i<=30;i++)c.lineTo(i/30*(W+30)-15-p*sh,Y-a-Math.abs(Math.sin(i*.42+a)*a*1.7));c.lineTo(W+5,Y);c.fill()}
  c.fillStyle=grad(c,Y,H,col('#3b4a7e','#8a6170',e),'#141d43','#080d24');c.fillRect(0,Y,W,H-Y);
  for(let i=0;i<54;i++){const k=i/54,y=Y+2+k*k*(H-Y),w=(16+k*120)*(.6+.4*Math.sin(t*1.1+i*1.9));c.fillStyle=`rgba(${mrgb},${(.75-k*.6)*(.6+.4*Math.sin(t*1.4+i*2.7))})`;c.fillRect(mx-p*k*24+Math.sin(t*.7+i)*5*k-w/2,y,w,1.4+k*3)}
  for(let i=0;i<40;i++){c.fillStyle=`rgba(255,255,255,${.1+.3*Math.abs(Math.sin(t*.5+i))})`;dot(c,(r2[i]*W+Math.sin(t*.6+i)*2),Y+20+r1[i]*(H-Y)*.7,.9)}
  const bx=X+mix(-104,78,e)+Math.sin(t*.3)*5-p*12,b=506-e*26+Math.sin(t*.9)*2.5,z=1.15-e*.3;c.save();c.translate(bx,b);c.rotate(Math.sin(t*.7)*.025);c.scale(z,z);
  glow(c,40,-34,70,'255,214,130',.6);c.fillStyle='rgba(6,9,26,.5)';c.beginPath();c.ellipse(0,13,62,6,0,0,TAU);c.fill();
  c.fillStyle='#0b0f22';c.beginPath();c.moveTo(-60,-9);c.quadraticCurveTo(0,8,60,-12);c.quadraticCurveTo(46,16,0,16);c.quadraticCurveTo(-46,16,-60,-9);c.fill();
  c.fillStyle='#241a22';c.beginPath();c.moveTo(-30,4);c.quadraticCurveTo(-30,-36,-14,-38);c.quadraticCurveTo(4,-34,2,4);c.fill();c.fillStyle='#d9c9b4';dot(c,-13,-44,8);c.fillStyle='#9aa0ac';c.beginPath();c.arc(-14,-46,8.5,Math.PI*.9,TAU);c.fill();
  const o=Math.sin(t*.9)*.35;c.strokeStyle='#4a3a34';c.lineWidth=2.6;c.beginPath();c.moveTo(-6,-16);c.lineTo(-6-46*Math.cos(o-.5),-16+34+o*16);c.stroke();
  c.strokeStyle='#0b0f22';c.lineWidth=2;c.beginPath();c.moveTo(40,-6);c.lineTo(40,-44);c.stroke();c.fillStyle='#ffe2a0';c.fillRect(36.5,-42,7,10);
  c.strokeStyle='#8fa0bb';c.lineWidth=1.6;c.beginPath();c.moveTo(54,-10);c.lineTo(54,-26);c.stroke();c.fillStyle='#8fa0bb';c.beginPath();c.ellipse(52,-31,9,5.5,-.5,0,TAU);c.fill();c.lineWidth=3;c.beginPath();c.moveTo(58,-34);c.quadraticCurveTo(66,-42,60,-50);c.stroke();c.fillStyle='#e6b45c';poly(c,[60,-53,74,-49,60,-48]);c.restore();
  const fog=Math.sin(e*Math.PI);if(fog>.02)for(let i=0;i<8;i++){const x=((r1[i]*W*1.4+t*8)%(W*1.4))-W*.2;glow(c,x,Y+30+r2[i]*70,130,'214,222,240',.22*fog)}
  for(const m of[-1,1])for(let i=0;i<17;i++){const x=(m<0?-6:W+6)+m*-1*(i*7+r1[i]*9)-p*34,h=(230-i*10)*(.6+r2[i]*.5),sw=Math.sin(t*.8+i*.7)*7;c.strokeStyle='#060a1c';c.lineWidth=3;c.beginPath();c.moveTo(x,H*.86);c.quadraticCurveTo(x,H*.86-h*.6,x+sw+m*-8,H*.86-h);c.stroke();if(i%3===0){c.lineWidth=7;c.lineCap='round';c.beginPath();c.moveTo(x+sw-m*8,H*.86-h);c.lineTo(x+sw*.8-m*7,H*.86-h+24);c.stroke();c.lineCap='butt'}}
  c.fillStyle=grad(c,H*.62,H,'rgba(6,10,28,0)','rgba(6,10,28,.95)');c.fillRect(0,H*.62,W,H*.38);
};

/* DAWN: a cracked mask over the city, and a getaway */
const face=new Path2D('M0-128C62-128 96-88 94-22 92 44 46 118 0 128-46 118-92 44-94-22-96-88-62-128 0-128Z');
const crack=[0,-130,6,-96,-7,-66,5,-36,-5,-4,8,30,-6,60,5,96,0,132];
SCENES.dawn=(c,W,H,t,s,p,q)=>{const X=W/2,e=ease(s),Y=470;
  c.fillStyle=grad(c,0,Y,col('#11151c','#2b2438',e),col('#3b4552','#a34a55',e),col('#9fabb8','#ffc48a',e));c.fillRect(0,0,W,Y+2);
  const sy=mix(500,330,e);glow(c,X,sy,300,e>.4?'255,170,110':'220,230,240',.35+e*.35);c.fillStyle=col('#e8eef4','#ffe3b4',e);dot(c,X,sy,40+e*18);
  const sky=(n,b,h,o,sh,k0,win)=>{for(let i=-1;i<n;i++){const k=i+1+k0,w=W/(n-2)*(.7+bld[k]*.5),x=i*W/(n-2)-p*sh,y=b-h*(.35+bld[k+80]);c.fillStyle=o;c.fillRect(x,y,w,H-y);if(bld[k+160]>.7)c.fillRect(x+w/2-1,y-24,2,26);if(win)for(let a=0;a<18;a++){if(bld[(a*11+k*7)%390]>.55){c.fillStyle=`rgba(255,214,150,${.7*(1-e*.5)})`;c.fillRect(x+5+(a%4)*(w-10)/4,y+10+Math.floor(a/4)*16,3.5,6)}}}};
  sky(15,Y,170,col('#57626f','#8d4453',e),5,0,0);sky(11,Y+14,130,col('#2a323c','#4e2b3d',e),11,40,1);
  c.save();c.translate(X-p*14,238-e*28+Math.sin(t*.6)*5);const br=1+e*.12;c.scale(br,br);
  for(const m of[-1,1]){c.save();c.translate(m*e*92,e*e*46);c.rotate(m*e*.36);c.beginPath();c.moveTo(crack[0],crack[1]);for(let i=2;i<crack.length;i+=2)c.lineTo(crack[i],crack[i+1]);c.lineTo(m*140,140);c.lineTo(m*140,-140);c.closePath();c.clip();
    c.shadowColor='rgba(0,0,0,.5)';c.shadowBlur=20;c.fillStyle=grad(c,-130,130,'#ffffff','#dde3ea','#a9b3bf');c.fill(face);c.shadowBlur=0;
    c.fillStyle='rgba(90,102,118,.28)';c.beginPath();c.ellipse(m*66,24,20,58,m*.3,0,TAU);c.fill();
    c.fillStyle='#0c0f14';c.beginPath();c.ellipse(m*39,-18,23,11,m*.14,0,TAU);c.fill();if(m>0||e<.6){glow(c,m*39+p*9,-18+q*3,12,m<0?'201,211,223':'255,59,92',.9)}
    c.fillStyle='rgba(90,102,118,.6)';poly(c,[m*2,18,m*11,44,m*2,48]);c.strokeStyle='#5a6676';c.lineWidth=3;c.beginPath();c.moveTo(0,78);c.quadraticCurveTo(m*20,80,m*32,72);c.stroke();
    if(m<0){c.fillStyle=grad(c,-110,70,'#f2f6fa','#7f8c9c','#dfe7ef');c.strokeStyle='#5a6676';c.lineWidth=1.5;c.beginPath();for(const[a,b]of[[-34,-104],[-58,-30],[-42,-30],[-56,56],[-20,-46],[-38,-46],[-20,-104]])c.lineTo(a,b);c.closePath();c.fill();c.stroke()}
    c.restore()}
  if(e<.98){c.strokeStyle=`rgba(40,48,60,${1-e})`;c.lineWidth=1.8;c.beginPath();for(let i=0;i<crack.length;i+=2)c.lineTo(crack[i],crack[i+1]);if(e<.1){c.moveTo(-7,-66);c.lineTo(-24,-78);c.moveTo(8,30);c.lineTo(28,40);c.stroke()}}
  c.restore();
  c.fillStyle='#12161d';c.fillRect(0,Y+18,W,H);c.fillStyle='#232a34';c.fillRect(0,Y+44,W,50);c.fillStyle='rgba(220,228,236,.7)';for(let i=-1;i<W/60+1;i++)c.fillRect(((i*60-t*260)%(W+60)+W+60)%(W+60)-40,Y+68,30,2.5);
  c.fillStyle='#39434f';c.fillRect(0,Y+36,W,4);for(let i=0;i<W/40+2;i++)c.fillRect(((i*40-t*260)%(W+40)+W+40)%(W+40)-20,Y+36,3,12);
  const car=(x,y,o,cop)=>{c.save();c.translate(x,y+Math.sin(t*19+x)*.7);if(!cop){glow(c,66,-8,80,'255,240,200',.55)}c.fillStyle=o;c.beginPath();c.moveTo(-46,-3);c.lineTo(-46,-17);c.lineTo(-38,-31);c.lineTo(4,-32);c.lineTo(24,-19);c.lineTo(46,-14);c.lineTo(48,-3);c.closePath();c.fill();c.fillStyle='#0d1117';poly(c,[-34,-28,-10,-28,-10,-19,-39,-19]);poly(c,[-6,-28,3,-28,17,-19,-6,-19]);dot(c,-27,-3,8);dot(c,28,-3,8);c.fillStyle='#8b97a5';dot(c,-27,-3,3.5);dot(c,28,-3,3.5);c.fillStyle='#ff3b5c';c.fillRect(-47,-15,4,5);c.fillStyle='#fff3cf';c.fillRect(43,-13,5,4);
    if(cop){const a=Math.sin(t*13)>0;glow(c,-16,-36,54,a?'255,59,92':'70,120,255',.85);c.fillStyle=a?'#ff3b5c':'#467bff';c.fillRect(-22,-36,13,4)}c.restore()};
  if(e>.12)[0,1].forEach(i=>car(X-mix(330,120,e)-i*96+Math.sin(t*1.3+i)*8,Y+74+i*9,'#1a2029',1));
  car(X+mix(-20,86,e)+Math.sin(t*.9)*9-p*10,Y+80,'#8d99a6',0);
  c.fillStyle=grad(c,H*.68,H,'rgba(12,15,20,0)','rgba(12,15,20,.96)');c.fillRect(0,H*.68,W,H*.32);
};

/* SPACE and FOREST: extra covers for stories added in the app */
SCENES.space=(c,W,H,t,s,p,q)=>{const X=W/2,e=ease(s);c.fillStyle=grad(c,0,H,'#0a0d1f','#1b1f4a','#0b0d20');c.fillRect(0,0,W,H);
  for(let i=0;i<5;i++)glow(c,W*r1[i]-p*8,H*.6*r2[i],190,i%2?'80,120,200':'200,90,130',.16);
  for(let i=0;i<220;i++){const z=.3+r1[i]*1.4;c.fillStyle=`rgba(255,255,255,${.3+.6*Math.abs(Math.sin(t*r2[i]+i))})`;dot(c,(r2[i]*W-p*14*z-t*3*z+W*99)%W,(r1[i+300]*H+s*-70*z+H*4)%H,z)}
  const r=mix(104,190,e),x=X+30-p*16,y=mix(260,330,e);glow(c,x,y,r*1.9,'255,170,120',.3);c.save();c.beginPath();c.arc(x,y,r,0,TAU);c.clip();c.fillStyle=grad(c,y-r,y+r,'#ffc79a','#d9664e','#5a2346');c.fillRect(x-r,y-r,r*2,r*2);for(let i=0;i<9;i++){c.fillStyle=`rgba(80,20,50,${.08+r1[i]*.16})`;c.beginPath();c.ellipse(x+Math.sin(t*.1+i)*14,y-r+i*r/4.2,r*1.2,r*.07*(1+r2[i]),.1,0,TAU);c.fill()}c.fillStyle='rgba(8,8,26,.55)';c.beginPath();c.arc(x+r*.5,y+r*.35,r*1.12,0,TAU);c.rect(x+r*2,y-r*2,-r*4,r*4);c.fill('evenodd');c.restore();
  c.save();c.translate(x,y);c.rotate(-.35+p*.05);for(let i=0;i<5;i++){c.strokeStyle=`rgba(255,214,180,${.55-i*.09})`;c.lineWidth=r*.05;c.beginPath();c.ellipse(0,0,r*(1.4+i*.09),r*(.3+i*.02),0,-.12,Math.PI+.12);c.stroke()}c.restore();
  const sx=X+mix(-120,-10,e)+Math.sin(t*.5)*8-p*26,sy=mix(480,440,e)+Math.sin(t*.8)*5;glow(c,sx-30,sy,40,'126,232,255',.6+.2*Math.sin(t*20));c.fillStyle='#e8ecf6';poly(c,[sx+26,sy,sx-6,sy-9,sx-24,sy-6,sx-24,sy+6,sx-6,sy+9]);c.fillStyle='#8c95b3';poly(c,[sx-4,sy-8,sx-22,sy-21,sx-24,sy-6]);poly(c,[sx-4,sy+8,sx-22,sy+21,sx-24,sy+6]);c.fillStyle='#7ee8ff';dot(c,sx+8,sy,3);
  c.fillStyle=grad(c,H*.6,H,'rgba(8,9,24,0)','rgba(8,9,24,.95)');c.fillRect(0,H*.6,W,H*.4)};
SCENES.forest=(c,W,H,t,s,p,q)=>{const X=W/2,e=ease(s);c.fillStyle=grad(c,0,H*.75,'#0d2320','#2d5a4c','#8fb08a');c.fillRect(0,0,W,H);glow(c,X-p*4,360,260,'226,240,180',.5);
  [[13,'#2a5548',11,4],[9,'#17382f',20,12],[6,'#081c18',36,26]].forEach(([n,o,w,sh],l)=>{for(let i=0;i<=n;i++){const k=i+l*30,x=i*W/n+(r1[k]-.5)*44-p*sh+(i<n/2?-1:1)*e*sh*1.5+(l===2?(i<n/2?-34:34)*(Math.abs(i-n/2)<1.1?1:0):0),z=w*(.7+r2[k]*.7);c.fillStyle=o;poly(c,[x-z*.6,-10,x+z*.6,-10,x+z,H,x-z,H]);c.strokeStyle=o;c.lineWidth=z*.3;for(let j=0;j<4;j++){const y=60+j*90+r1[k+j]*50,m=j%2?1:-1;c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(x+m*z*2,y-10,x+m*z*(3+r2[k+j]*2),y-44+Math.sin(t*.6+k)*4);c.stroke()}}
    c.fillStyle=`rgba(170,205,170,${.13-l*.03})`;for(let i=0;i<4;i++){c.beginPath();c.ellipse(((r2[i+l*5]*W*1.4+t*9)%(W*1.4))-W*.2,470+l*34,170,22,0,0,TAU);c.fill()}});
  {const b=cl(Math.abs(Math.sin(t*.33))*24-.5);for(const m of[-1,1]){const x=X+m*(24+e*12)-p*4,y=mix(330,300,e);glow(c,x,y,40+e*30,'255,190,90',e*.7);c.fillStyle=`rgba(255,206,110,${e})`;c.beginPath();c.ellipse(x+p*4,y+q*3,9+e*5,(6+e*5)*b,m*.25,0,TAU);c.fill();c.fillStyle='#081c18';c.fillRect(x+p*6-1.5,y-9*b,3,18*b)}}
  for(let i=0;i<34;i++){const a=Math.max(0,Math.sin(t*(.6+r1[i])+i*2)),x=r1[i]*W+Math.sin(t*.4+i)*26-p*24,y=200+r2[i]*360+Math.cos(t*.5+i)*18;glow(c,x,y,12,'236,240,130',a*.9);c.fillStyle=`rgba(255,255,210,${a})`;dot(c,x,y,1.6)}
  c.fillStyle=grad(c,H*.58,H,'rgba(5,18,15,0)','rgba(5,18,15,.96)');c.fillRect(0,H*.58,W,H*.42)};
}
