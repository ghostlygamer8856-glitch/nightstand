// The page turn. The page being turned is drawn onto a sheet that wraps around a cylinder and follows your finger,
// lit from above, with its shadow on the page underneath. app.js decides which page; this file draws it.
const Curl=(()=>{
  const cv=document.getElementById('curl'),gl=cv.getContext('webgl',{alpha:true,antialias:true,premultipliedAlpha:true});
  if(!gl)return null;
  const VS=`attribute vec2 a;uniform vec2 S,G,N;uniform float X,W,F,R,M;varying vec2 v,P;varying float t;
void main(){P=vec2(a.x*W,a.y*S.y);t=0.;vec2 q=P;float z=0.;
  if(M<.5){float d=dot(P-vec2(F,G.y),N);
    if(d>0.){float o;t=d/R;if(t<3.14159){o=R*sin(t);z=R*(1.-cos(t));}else{t=3.14159;o=-(d-3.14159*R);z=2.*R;}q=P+N*(o-d);}}
  else if(M<1.5){P.x-=W;q.x-=W;}
  else{P=vec2(a.x*S.x-X,a.y*S.y);q=P;}
  v=a;vec2 s=vec2(X+q.x,q.y),c=S*.5;s=c+(s-c)*(1.+z/1500.);
  gl_Position=vec4(s.x/S.x*2.-1.,1.-s.y/S.y*2.,.5-z/500.,1.);}`;
  const FS=`precision highp float;uniform vec2 S,G,N;uniform float X,W,F,R,M,L,D;uniform vec3 B;uniform sampler2D A,C;varying vec2 v,P;varying float t;
void main(){float d=dot(P-vec2(F,G.y),N);
  if(M>1.5){float o=max(d-R,0.);gl_FragColor=vec4(0.,0.,0.,P.x<0.?0.:.5*L*exp(-o/(R*.8+7.)));return;}
  vec3 k;float over=max((P+N*(3.14159*R-2.*d)).x-W,0.),fall=1.-.46*L*exp(-over/(9.+R*.45));
  if(M>.5){gl_FragColor=vec4(texture2D(A,vec2((X+P.x)/S.x,v.y)).rgb*fall,1.);return;}
  vec2 u=vec2((X+v.x*W)/S.x,v.y);
  if(t<1.5708){k=texture2D(A,u).rgb;float s=sin(t);k*=1.-.5*s*s;k+=.055*exp(-pow((t-.55)*3.2,2.))*step(.001,t);if(d<=0.)k*=fall;}
  else{k=D>.5?texture2D(C,vec2((X-v.x*W)/S.x,v.y)).rgb:mix(B*1.0+.018,texture2D(A,u).rgb,.09);
    float s=smoothstep(1.5708,3.0,t);k*=mix(.52,1.,s);k+=.075*exp(-pow((t-2.35)*2.4,2.));}
  float e=(1.-v.x)*W;k+=.10*L*(1.-smoothstep(.6,1.6,e));
  gl_FragColor=vec4(k,1.);}`;
  const sh=(k,s)=>{const o=gl.createShader(k);gl.shaderSource(o,s);gl.compileShader(o);if(!gl.getShaderParameter(o,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(o));return o};
  let pr,U={},tex=[],n=0;
  const NX=72,NY=30;
  const init=()=>{pr=gl.createProgram();gl.attachShader(pr,sh(gl.VERTEX_SHADER,VS));gl.attachShader(pr,sh(gl.FRAGMENT_SHADER,FS));gl.bindAttribLocation(pr,0,'a');gl.linkProgram(pr);gl.useProgram(pr);
    for(const k of['S','G','N','X','W','F','R','M','L','D','B','A','C'])U[k]=gl.getUniformLocation(pr,k);
    const p=[],ix=[];for(let y=0;y<=NY;y++)for(let x=0;x<=NX;x++)p.push(x/NX,y/NY);
    for(let y=0;y<NY;y++)for(let x=0;x<NX;x++){const i=y*(NX+1)+x;ix.push(i,i+1,i+NX+1,i+1,i+NX+2,i+NX+1)}n=ix.length;
    gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(p),gl.STATIC_DRAW);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(ix),gl.STATIC_DRAW);
    tex=[0,1].map(i=>{const t=gl.createTexture();gl.activeTexture(gl.TEXTURE0+i);gl.bindTexture(gl.TEXTURE_2D,t);for(const[k,v]of[[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE],[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR]])gl.texParameteri(gl.TEXTURE_2D,k,v);
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(4));return t});
    gl.uniform1i(U.A,0);gl.uniform1i(U.C,1);gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);gl.depthFunc(gl.LEQUAL)};
  try{init()}catch(e){console.warn('page turn off:',e);return null}
  let lost=false;cv.addEventListener('webglcontextlost',e=>{e.preventDefault();lost=true});cv.addEventListener('webglcontextrestored',()=>{init();lost=false});
  let w=1,h=1,x0=0,pw=1;
  return{
    get ok(){return!lost},
    /* a: picture of the page being turned. b: picture of the next spread, only when two pages show at once */
    begin(a,b,W,H,rgb){w=W;h=H;x0=b?W/2:0;pw=W-x0;if(cv.width!==a.width||cv.height!==a.height){cv.width=a.width;cv.height=a.height}gl.viewport(0,0,cv.width,cv.height);
      [a,b].forEach((c,i)=>{if(!c)return;gl.activeTexture(gl.TEXTURE0+i);gl.bindTexture(gl.TEXTURE_2D,tex[i]);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,c)});
      gl.uniform2f(U.S,w,h);gl.uniform1f(U.X,x0);gl.uniform1f(U.W,pw);gl.uniform1f(U.D,b?1:0);gl.uniform3f(U.B,rgb[0]/255,rgb[1]/255,rgb[2]/255)},
    /* k: 0 flat on the right, 1 fully turned. gy: where the finger is, top to bottom */
    draw(k,gy){const e=pw-2*pw*k,big=Math.max(46,Math.min(pw*.2,110));let r=big*Math.min(1,k/.16)*Math.min(1,(1-k)/.2);r=Math.max(.5,Math.min(r,(e+pw)/Math.PI));
      const f=(e+pw-Math.PI*r)/2,side=gy>h/2?1:-1,far=side>0?h-gy:gy;let t=.42*Math.min(1,Math.abs(gy/h-.5)*2.6)*Math.min(1,k/.12)*(1-k);t=Math.min(t,Math.max(0,f)/(far+1));
      const c=1/Math.hypot(1,t);gl.uniform2f(U.G,0,gy);gl.uniform2f(U.N,c,side*t*c);gl.uniform1f(U.F,f);gl.uniform1f(U.R,r);gl.uniform1f(U.L,Math.min(1,r/34));
      gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);const go=m=>{gl.uniform1f(U.M,m);gl.drawElements(gl.TRIANGLES,n,gl.UNSIGNED_SHORT,0)};
      gl.disable(gl.DEPTH_TEST);go(2);if(x0)go(1);gl.enable(gl.DEPTH_TEST);go(0);cv.hidden=false},
    hide(){cv.hidden=true}
  };
})();
