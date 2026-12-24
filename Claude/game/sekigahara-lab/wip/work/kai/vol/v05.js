// 巻5 ライティング・影・AO
// 画の分解は、本編のパスのシェーダーに重みの uniform を足した版（重みが既定値なら本編と同じ式）と、仕上げの後に重ねる1枚の全画面パスで行う。
// カスケードの計算だけは本編の fitCascades と同じ式をここに写し、「止める」「スナップを切る」を足している。
import { Engine, Pass, U, SHADOWGLSL, SKYGLSL } from '../engine.js';

let K, G, E, T3, W;
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), mix = (a, b, t) => a + (b - a) * t;
const ss = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const osc = (k, a, b) => mix(a, b, .5 - .5 * Math.cos(k * Math.PI * 2));
const CAS = ['#ff5b45', '#5fd06a', '#5b8cff', '#ffd84d'], INK = '#f4efe2', DIM = 'rgba(244,239,226,.62)', CY = '#6fd0ff', OR = '#ffab3d', GY = '#8d9196', BG = 'rgba(9,13,18,.80)';
const FONT = '"Hiragino Sans","Yu Gothic UI","Noto Sans JP",sans-serif', MONO = 'ui-monospace,Consolas,"Noto Sans Mono",monospace';
const EVERY = [1, 1, 2, 10];
const fm = (v) => v < 1 ? (v * 100).toFixed(v < .1 ? 1 : 0) + ' cm' : v < 10 ? v.toFixed(2) + ' m' : v < 1000 ? v.toFixed(0) + ' m' : (v / 1000).toFixed(1) + ' km';
const info = (c) => { const v = U.uShInfo.value[c]; return { tx: v.x, far: v.y, S: v.z, R: v.w }; };

// ───────── 状態 ─────────
const base = () => ({
  lo: 0, taps: E.Q.taps, pcss: 1, contact: 1, crowd: 1, ao: 1, aoDir: 0, dir: 1, amb: 1, spec: 1, fire: 1, mb: 1, fog: 1, dbg: 0, split: -1,     // ライティング
  aoSteps: E.Q.aoSteps, aoSl: E.Q.ao, gt: 0, aoSplit: -1, raw: -1,                                                                                // AO と TAA
  R: 1, M: 1, O: 1, MS: 1,                                                                                                                        // 空
  tint: 0, edge: 0, grid: 0, glow: 0, view: 0, va: 1, wipe: -1, ins: null, dim: 0,                                                                 // 重ねる画
  snap: 1, quant: 1, frozen: 0, sun: null, lock: 1, tick: 0,
});
let P = null, OV = {}, beat = '', active = false, frozen = null, vframe = 0, vacc = 0; const glow = [0, 0, 0, 0], log = [], tri = [0, 0, 0, 0], upd = [0, 0, 0, 0];
const V = {}; for (const n of ['v5A', 'v5B', 'v5C', 'v5D', 'v5F', 'v5S', 'v5K', 'v5L', 'v5T', 'v5H', 'oA', 'oB', 'oG', 'oI', 'oQ', 'oP', 'oT']) V[n] = { value: null };
const TEX = { v5E: { value: null }, tDepth: { value: null }, tG1: { value: null }, tAO: { value: null } };

const DECL = 'uniform vec4 v5A,v5B,v5C,v5D,v5F,v5S; uniform sampler2D v5E; vec4 gA=vec4(0.),gB=vec4(1.,1.,1.,0.),gC=vec4(1.),gD=vec4(0.,1.,0.,0.),gF=vec4(1.,1.,0.,0.); float v5pen=0.,v5ct=1.,v5cs=0.;\n';
const LIGHT_EDIT = [
  ['uniform sampler2D uSh0,uSh1,uSh2,uSh3;', DECL + 'uniform sampler2D uSh0,uSh1,uSh2,uSh3;'],
  ['for(int c=0;c<4;c++){ s=(uShM[c]', 'for(int c=int(gA.x+.5);c<4;c++){ s=(uShM[c]'],
  ['float pen=clamp(dist*.015*(1.+uFilm.y*2.4)/tx,1.1,16.)/size, lit=0.;', 'float pen=mix(1.1,clamp(dist*.015*(1.+uFilm.y*2.4)/tx,1.1,16.),gD.y)/size, lit=0.; v5pen=pen*size*tx;'],
  ['void main(){\n  float d=textureLod(tDepth,vUv,0.).r;', 'void main(){\n  gD.x=float(TAPS); if(vUv.x>=v5S.x){ gA=v5A;gB=v5B;gC=v5C;gD=v5D;gF=v5F; }\n  float d=textureLod(tDepth,vUv,0.).r;'],
  ['shadowPCSS(P,N,L,rnd,TAPS)', 'shadowPCSS(P,N,L,rnd,int(gD.x+.5))'],
  ['cT=contact(P+N*dist*.0008,L,rnd,dist);', 'cT=mix(1.,contact(P+N*dist*.0008,L,rnd,dist),gB.x); v5ct=cT;'],
  ['float cs=water?0.:crowdShade(P);', 'float cs=water?0.:crowdShade(P)*gB.y; v5cs=cs;'],
  ['float ao=mix(1.,textureLod(tAO,vUv,0.).r,uAOon);', 'float ao=mix(1.,textureLod(tAO,vUv,0.).r,uAOon*gB.z);'],
  ['vec3 am=skyAmb(N)*1.4;', 'c*=gC.x*mix(1.,ao,gB.w); vec3 am=skyAmb(N)*1.4;'],
  ['vec3 aoc=mix(vec3(ao),1.-(1.-ao)*(1.-alb*.7),.6); c+=dif*am*aoc;', 'vec3 aoc=mix(vec3(ao),1.-(1.-ao)*(1.-alb*.7),.6*gF.y); c+=dif*am*aoc*gC.y;'],
  ['c+=env*eb*mix(ao*ao,1.,water?.8:0.)*(1.-ro*.75);', 'c+=gC.z*env*eb*mix(ao*ao,1.,water?.8:0.)*(1.-ro*.75);'],
  ['c+=dif*vec3(1.,.42,.12)*uFire[i].w*', 'c+=gF.x*dif*vec3(1.,.42,.12)*uFire[i].w*'],
  ['c+=alb*e.w;', `c+=alb*e.w;
    int dm=int(gD.z+.5); if(dm>0){ float ex=max(textureLod(v5E,vec2(.5),0.).r,1e-4)*1.75; vec3 q=vec3(0.);
      if(dm==1) q=vec3(mix(.012,.42,sh*sat(nl*1.6+.35)));
      if(dm==2){ float w=clamp(log2(max(v5pen,.01)/.01)/7.,0.,1.); q=sh>.999||nl<=0.?vec3(.03):mix(vec3(.05,.30,.60),vec3(1.,.36,.05),w)*(1.-.75*sh); }
      if(dm==3) q=vec3(ao*ao*.42);
      if(dm==4) q=mix(vec3(dot(alb,vec3(.33)))*.25+.01,vec3(1.,.34,.05)*.8,sat(1.-v5ct));
      if(dm==5) q=mix(vec3(dot(alb,vec3(.33)))*.25+.01,vec3(1.,.34,.05)*.8,sat(v5cs*1.3));
      if(dm==6) c=envAt(reflect(-V,N),gD.w); else c=q/ex; }`],
  ['else if(uView==0) c=c*v.a+v.rgb;', 'else if(uView==0){ if(gD.z>.5&&gD.z<5.5&&d>=1.) c=vec3(.004)/max(textureLod(v5E,vec2(.5),0.).r,1e-4); c=mix(c,c*v.a+v.rgb,gC.w); }'],
];
const AO_EDIT = [
  ['uniform float uPix;', 'uniform float uPix; uniform vec4 v5K,v5L; // v5K: steps, slices, 方式, 境界 / v5L: 既定の steps, slices'],
  ['r2=ign(gl_FragCoord.yx+31.,uFrame*1.7), sum=0.;', `r2=ign(gl_FragCoord.yx+31.,uFrame*1.7), sum=0.; bool rt=vUv.x>=v5K.w; float NS=rt?v5K.x:v5L.x,NL=rt?v5K.y:v5L.y;
  if(rt&&v5K.z>.5){ // 比較用：GTAO の内側の積分（視線を基準にした地平線の角と、余弦で重みを付けた弧の解析積分）。拾う点の置き方は本編と同じ
    for(int s=0;s<int(NL+.5);s++){ float a=(float(s)+rnd)*PI/NL; vec2 dir=vec2(cos(a),sin(a)); vec3 X=worldPos(vUv+dir*4./uRes,d)-P; X=normalize(X-V*dot(X,V)); vec3 ax=cross(X,V),pn=N-ax*dot(N,ax); float ln=max(length(pn),1e-4),cn=clamp(dot(pn,V)/ln,-1.,1.),n=(dot(X,pn)<0.?-1.:1.)*acos(cn),c0=-1.,c1=-1.;
      for(int i=0;i<int(NS+.5);i++){ float t=(float(i)+.3+.7*r2)/NS; t*=t; vec2 of=dir*(1.5+t*px)/uRes; for(int k=0;k<2;k++){ vec2 q=vUv+(k==0?of:-of); if(q.x<0.||q.y<0.||q.x>1.||q.y>1.)continue; float dq=textureLod(tDepth,q,0.).r; if(dq>=1.)continue; vec3 D=worldPos(q,dq)-P; float l=max(length(D),1e-4),c=mix(-1.,dot(D,V)/l,sat((1.-l/R)*2.)); if(k==0)c0=max(c0,c);else c1=max(c1,c);} }
      float h1=n+max(-acos(c1)-n,-PI*.5),h2=n+min(acos(c0)-n,PI*.5); sum+=ln*.25*((cn+2.*h1*sin(n)-cos(2.*h1-n))+(cn+2.*h2*sin(n)-cos(2.*h2-n))); }
    o=vec4(vec3(sat(sum/NL)),1.); return; }`],
  ['for(int s=0;s<SLICES;s++){', 'for(int s=0;s<int(NL+.5);s++){'], ['*PI/float(SLICES)', '*PI/NL'], ['for(int i=0;i<STEPS;i++){', 'for(int i=0;i<int(NS+.5);i++){'], ['/float(STEPS); t*=t;', '/NS; t*=t;'], ['sum/float(SLICES)', 'sum/NL'],
];
const TAA_EDIT = [['uniform float uReset,uAlpha;', 'uniform float uReset,uAlpha; uniform vec4 v5T;'], ['if(uReset>.5||', 'if(uReset>.5||vUv.x<v5T.x||']];
const SKY_EDIT = [['uniform float uHaze;', 'uniform float uHaze; uniform vec4 v5H;'], ['vec3(.00065,.00188,.000085)*a.z', 'vec3(.00065,.00188,.000085)*a.z*v5H.z'], ['sum+=T*(bR*de.x*pr+vec3(.004)*uHaze*de.y*pm)+Tv*ms*', 'sum+=T*(bR*de.x*pr*v5H.x+vec3(.004)*uHaze*de.y*pm*v5H.y)+v5H.w*Tv*ms*']];

// ───────── 仕上げの後に重ねる画 ─────────
const OVER_FS = `
uniform mat4 uInvVP,uVP; uniform vec3 uCam; uniform sampler2D tDepth,tG1,tAO,tCs; uniform vec4 uCs,oA,oB,oG,oI,oQ,oP,oT; uniform vec2 uRes; uniform float uFrame;
vec3 worldPos(vec2 uv,float d){vec4 p=uInvVP*vec4(vec3(uv,d)*2.-1.,1.);return p.xyz/p.w;}
` + SHADOWGLSL.replace('for(int c=0;c<4;c++){ s=(uShM[c]', 'for(int c=int(oT.x+.5);c<4;c++){ s=(uShM[c]') + SKYGLSL + `
vec3 cc(int c){ return c==0?vec3(1.,.357,.27):c==1?vec3(.373,.816,.416):c==2?vec3(.357,.55,1.):c==3?vec3(1.,.847,.302):vec3(.4); }
float gl(int c){ return c==0?oG.x:c==1?oG.y:c==2?oG.z:oG.w; }
void ov(inout vec4 r,vec3 c,float a){ a=sat(a); r=vec4(c*a,a)+r*(1.-a); }
float disc(vec2 p,vec2 c,float r,float e){ return smoothstep(r+e,r-e,length(p-c)); }
float ring(vec2 p,float r,float w,float e){ return smoothstep(w+e,w-e,abs(length(p)-r)); }
vec4 inset(vec2 w,vec2 px){ // w: 小窓の中 0〜1（下から上）、px: 1画素の大きさ
  vec4 r=vec4(0.); int kd=int(oQ.x+.5); vec3 L=uSunDir; vec3 OR=vec3(1.,.67,.24),CY=vec3(.435,.816,1.);
  if(kd==4){ float Wm=oQ.y; vec2 p=worldPos(oP.xy,textureLod(tDepth,oP.xy,0.).r).xz+vec2(w.x-.5,.5-w.y)*Wm*vec2(1.,px.x/px.y); vec2 q=(p-uCs.xy)/max(uCs.z,1.); float g=uCs.z>0.&&all(lessThan(abs(q),vec2(.5)))?textureLod(tCs,q+.5,0.).r:0.; ov(r,mix(vec3(.05,.06,.08),vec3(1.,.93,.78),g),.94); return r; }
  if(kd==5){ vec3 c=textureLod(uSky,w,0.).rgb; ov(r,pow(1.-exp(-c*oQ.y),vec3(1./2.2)),1.); vec2 s=skyUV(L); vec2 e=(w-s)/px; ov(r,vec3(1.,.95,.6),smoothstep(1.5,.5,abs(length(e)-9.))); ov(r,vec3(1.),.35*smoothstep(1.2,.4,abs(w.y-.5)/px.y)); return r; }
  if(kd==6){ int c=int(floor(w.x*4.)); vec2 u=vec2(fract(w.x*4.),w.y),e=px*vec2(4.,1.); vec4 I=uShInfo[c]; float dd=shRaw(c,u),m=dd*I.y-(I.y-I.w-900.),v=dd>=1.?.10:sat(.5-m/(2.*I.w)*(c==3?5.:1.2)+clamp((shRaw(c,u+vec2(1.3,1.)*e*.8)-dd)*I.y/(e.x*2.*I.w),-1.,1.)*.32); ov(r,mix(vec3(v),cc(c),.10+.45*gl(c)),1.); float b=min(min(u.x,1.-u.x)/e.x,min(u.y,1.-u.y)/e.y); ov(r,cc(c),smoothstep(2.+7.*gl(c),1.+6.*gl(c),b)); return r; }
  vec2 uv0=oP.xy; float d0=textureLod(tDepth,uv0,0.).r; vec3 P0=worldPos(uv0,d0),N0=normalize(textureLod(tG1,uv0,0.).xyz); float dist=length(uCam-P0);
  if(kd==1){ // シャドウマップの中身と、遮蔽物さがし・PCF の点
    vec3 s; int c=shCasD(P0,s,.485); if(c<0) return r; float tx=uShInfo[c].x,range=uShInfo[c].y,size=uShInfo[c].z,H=18.; float slope=1.-sat(dot(N0,L)); s=(uShM[c]*vec4(P0+N0*tx*(.65+2.*slope)+L*tx*.5,1.)).xyz;
    float bias=(tx*.7)/range,search=min(max(2.5,.8/tx),14.),ang=oQ.w,bl=0.,nb=0.; vec2 t=(w*2.-1.)*H,e=px*2.*H; float ds=shRaw(c,s.xy+t/size); bool k=ds<s.z-bias; float gap=(s.z-ds)*range;
    ov(r,k?mix(vec3(.42,.20,.05),vec3(.95,.52,.14),exp(-gap*.12)):vec3(.16,.19,.24),.95); vec2 f=abs(fract(s.xy*size+t)-.5); ov(r,vec3(0.),.35*smoothstep(.5-e.x,.5,max(f.x,f.y)));
    for(int i=0;i<6;i++){ float q=sqrt((float(i)+.5)/6.),a=float(i)*2.399963+ang; vec2 o=vec2(cos(a),sin(a))*q*search; float g=shRaw(c,s.xy+o/size); bool h=g<s.z-bias; if(h){bl+=g;nb++;} float on=step(float(i)/6.,oQ.z*2.); ov(r,h?vec3(1.):vec3(.55),on*disc(t,o,.62,e.x)); ov(r,vec3(0.),on*ring(t-o,.62,e.x,e.x)); }
    ov(r,CY,ring(t,search,e.x*.9,e.x)); if(nb>.5&&oQ.z>.5){ float ds2=(s.z-bl/nb)*range,pen=clamp(ds2*.015/tx,1.1,16.); ov(r,OR,ring(t,pen,e.x*1.4,e.x)); int n=int(oQ.y+.5); for(int i=0;i<n;i++){ float q=sqrt((float(i)+.5)/float(n)),a=float(i)*2.399963+ang; vec2 o=vec2(cos(a),sin(a))*q*pen; float lit=step(s.z-bias*(1.+q*2.),shRaw(c,s.xy+o/size)); float on=step(float(i)/float(n),(oQ.z-.5)*2.2); ov(r,mix(vec3(.12,.05,.02),vec3(1.,.97,.8),lit),on*disc(t,o,.34,e.x)); ov(r,OR,on*ring(t-o,.34,e.x*.6,e.x)); } }
    ov(r,vec3(1.,.1,.1),disc(t,vec2(0.),.22,e.x)); return r; }
  if(kd==2){ // コンタクトシャドウ：太陽へ向かう光線の深度と、その画素の深度の差
    float len=clamp(dist*.028,.25,14.),N=max(oQ.y,1.),v=(w.y-.5)*1.5,ex=px.x,ey=px.y*1.5; vec3 st=P0+N0*dist*.0008; float eps=(dist*.0006+.01)/len; ov(r,vec3(.05,.07,.10),.92); ov(r,OR,.30*step(eps,v)*step(v,.45));
    vec4 q=uVP*vec4(st+L*len*w.x*1.05,1.); vec3 g=q.xyz/q.w*.5+.5; float dz=(length(st+L*len*w.x*1.05-uCam)-length(worldPos(g.xy,textureLod(tDepth,g.xy,0.).r)-uCam))/len; ov(r,vec3(.33,.40,.50),.75*step(v,dz)*step(-.75,v)); ov(r,vec3(1.),smoothstep(ey*1.6,0.,abs(v)));
    bool done=false; for(int i=0;i<int(N);i++){ float t=(float(i)+.65)/N; if(t>oQ.z*1.05||done) break; vec4 b=uVP*vec4(st+L*len*t,1.); vec3 h=b.xyz/b.w*.5+.5; float y=(length(st+L*len*t-uCam)-length(worldPos(h.xy,textureLod(tDepth,h.xy,0.).r)-uCam))/len; bool hit=y>eps&&y<.45; vec2 pp=vec2((w.x*1.05-t)/ex,(v-clamp(y,-.7,.7))/ey); ov(r,hit?vec3(1.,.25,.1):CY,smoothstep(6.5,5.,length(pp))); ov(r,CY,.35*smoothstep(1.,.3,abs(pp.x))); done=hit; } return r; }
  if(kd==3){ // AO：法線を上にした地形の断面と、両側の地平線
    float R=max(1.6,dist*.014),pix=oQ.y,rp=clamp(R/dist*pix,6.,90.),x=w.x*2.-1.,v=(w.y-.22)*1.9,sc=px.x*2.; vec2 dir=vec2(cos(oQ.w),sin(oQ.w)); ov(r,vec3(.05,.07,.10),.92); float lean[2]; float hh[2];
    for(int k=0;k<2;k++){ float m=0.; for(int i=0;i<int(oT.y+.5);i++){ float t=(float(i)+.65)/oT.y; if(float(i)/oT.y>oQ.z*1.2) break; t*=t; vec2 q=uv0+(k==0?1.:-1.)*dir*(1.5+t*rp)/uRes; float dq=textureLod(tDepth,q,0.).r; if(dq>=1.)continue; vec3 D=worldPos(q,dq)-P0; float l=length(D),c=sat(dot(D,N0)/max(l,1e-4)-.09)*sat(1.-l/R*.8); m=max(m,c); float yy=dot(D,N0)/R,xx=(k==0?1.:-1.)*(1.5+t*rp)/(1.5+rp); ov(r,CY,0.); hh[k]=m; } lean[k]=asin(clamp(hh[k],0.,1.)); hh[k]=m; }
    float an=atan(max(v,0.),abs(x)); int sd=x>=0.?0:1; float hz=asin(clamp(hh[sd],0.,1.)); if(v>0.&&length(vec2(x,v))<1.15) ov(r,an>hz?vec3(.22,.52,.75):vec3(.75,.36,.08),.55);
    vec2 q=uv0+x*dir*(1.5+rp)/uRes; vec3 D=worldPos(q,textureLod(tDepth,q,0.).r)-P0; float y=dot(D,N0)/R; ov(r,vec3(.36,.39,.43),.96*step(v,y)); ov(r,vec3(.95),smoothstep(px.y*4.,0.,abs(v-y)));
    if(v>0.) ov(r,OR,smoothstep(sc*1.6,0.,abs(an-hz)*length(vec2(x,v)))*step(length(vec2(x,v)),1.15));
    for(int k=0;k<2;k++) for(int i=0;i<int(oT.y+.5);i++){ if(float(i)/oT.y>oQ.z*1.2) break; float t=(float(i)+.65)/oT.y; t*=t; float sg=k==0?1.:-1.; vec2 u=uv0+sg*dir*(1.5+t*rp)/uRes; vec3 Q=worldPos(u,textureLod(tDepth,u,0.).r)-P0; vec2 pp=vec2(x-sg*(1.5+t*rp)/(1.5+rp),(v-dot(Q,N0)/R)*(px.x*2.)/(px.y*1.9)); ov(r,CY,disc(pp,vec2(0.),sc*4.5,sc)); }
    ov(r,vec3(1.),smoothstep(sc,0.,abs(x))*step(0.,v)*step(v,.8)); return r; }
  return r; }
void main(){ vec4 r=vec4(0.); float d=textureLod(tDepth,vUv,0.).r; vec3 Pw=worldPos(vUv,min(d,.999999)); bool in_=vUv.x>=oB.z; int vw=int(oB.x+.5);
  vec3 s; int c=d<1.?shCasD(Pw,s,.485):-1; vec2 tt=c>=0?s.xy*uShInfo[max(c,0)].z:vec2(0.); vec2 fw=max(fwidth(tt),vec2(1e-6)); if(max(fw.x,fw.y)>40.) fw=vec2(40.);
  if(in_){
    if(vw==1) ov(r,vec3(textureLod(tAO,vUv,0.).r),oB.y);
    if(vw==3){ vec3 n=normalize(textureLod(tG1,vUv,0.).xyz); float tx=uShInfo[max(c,0)].x,rg=uShInfo[max(c,0)].y; vec3 z=c>=0?(uShM[c]*vec4(Pw+n*tx*1.6,1.)).xyz:vec3(0.); float sh=c>=0?step(z.z-tx*.9/rg,shRaw(c,z.xy))*step(0.,dot(n,uSunDir)):1.; ov(r,d>=1.?vec3(.05):vec3(mix(.07,.80,sh)*(.75+.25*n.y)),oB.y); }
    if(vw==4&&uCs.z>0.&&d<1.){ vec2 q=(Pw.xz-uCs.xy)/uCs.z; float g=all(lessThan(abs(q),vec2(.5)))?textureLod(tCs,q+.5,0.).r:0.; ov(r,mix(vec3(.05,.06,.08),vec3(1.,.67,.24),g),oB.y*mix(.55,1.,g)); }
    if(d<1.&&c>=0){ vec2 a=abs(s.xy-.5); float m=max(a.x,a.y); ov(r,cc(c),oA.x*.46); if(oA.w>0.) ov(r,cc(c),oA.w*gl(c)*.42);
      if(oA.z>0.){ vec2 g=abs(fract(tt)-.5),l=smoothstep(.5-fw*1.1,vec2(.5),g); float k=smoothstep(.30,.14,max(fw.x,fw.y)); ov(r,mix(vec3(0.),cc(c),.35),oA.z*k*max(l.x,l.y)*.85); }
      if(oA.y>0.){ float e=(.485-m)*uShInfo[c].z/max(max(fw.x,fw.y),1e-5); ov(r,mix(cc(c),vec3(1.),.45),oA.y*smoothstep(3.5,1.5,e)); } }
  }
  if(oB.w>0.) ov(r,vec3(0.),oB.w);
  if(oI.z>oI.x){ vec2 sz=oI.zw-oI.xy,w=(vUv-oI.xy)/sz,px=vec2(dFdx(vUv.x),dFdy(vUv.y))/sz; if(all(greaterThan(w,vec2(0.)))&&all(lessThan(w,vec2(1.)))){ vec4 q=inset(w,abs(px)); r=q+r*(1.-q.a); } }
  o=r; }`;
let over = null;
function drawOver() {
  const p = P; if (!p || !over) return; const need = p.tint || p.edge || p.grid || p.glow || p.view || p.dim || p.ins; if (!need || !over.ok) return;
  const r = E.r, b = E.b, ac = r.autoClear; TEX.tDepth.value = b.gb.depthTexture; TEX.tG1.value = b.gb.texture[1]; TEX.tAO.value = b.ao.texture; r.autoClear = false; over.run(r, null); r.autoClear = ac;
}
// 小窓の矩形。画面の CSS px（左上が原点）で決め、シェーダーへは下が原点の 0〜1 で渡す
const rect = (kind) => { const s = K.safe, top = s.y + 30 + (P?.top ?? 0), h = s.h - 30 - (P?.top ?? 0), q = Math.min(s.w * .34, h * .82);
  if (kind === 6) { const n = Math.min(s.w * .62 / 4, h * .42); return [s.x, top, n * 4, n]; }
  if (kind === 5) { const n = Math.min(s.w * .40, h * 1.0); return [s.x, top, n, n * .75]; }
  if (kind === 2 || kind === 3) { const n = Math.min(s.w * .42, h * 1.3); return [s.x, top, n, n * .6]; } if (kind === 4) { const n = Math.min(s.w * .26, h * .56); return [s.x, top, n, n]; } return [s.x, top, q, q]; };

function push() {
  const p = P; V.v5A.value.set(p.lo, 0, 0, 0); V.v5B.value.set(p.contact, p.crowd, p.ao, p.aoDir); V.v5C.value.set(p.dir, p.amb, p.spec, p.fog); V.v5D.value.set(p.taps, p.pcss, p.dbg, p.rough ?? .05); V.v5F.value.set(p.fire, p.mb, 0, 0); V.v5S.value.set(p.split, 0, 0, 0);
  V.v5K.value.set(p.aoSteps, p.aoSl, p.gt, p.aoSplit); V.v5L.value.set(E.Q.aoSteps, E.Q.ao, 0, 0); V.v5T.value.set(p.raw, 0, 0, 0); const H = V.v5H.value; if (H.x !== p.R || H.y !== p.M || H.z !== p.O || H.w !== p.MS) { H.set(p.R, p.M, p.O, p.MS); E.skyKey = ''; }
  V.oA.value.set(p.tint, p.edge, p.grid, p.glow); V.oB.value.set(p.view, p.va, p.wipe, p.dim); V.oG.value.set(...glow); V.oT.value.set(p.lo, p.aoSteps, 0, 0); TEX.v5E.value = E.expo[1].texture;
  if (p.ins) { const [x, y, w, h] = rect(p.ins.kind), Wd = innerWidth, Hh = innerHeight; V.oI.value.set(x / Wd, 1 - (y + h) / Hh, (x + w) / Wd, 1 - y / Hh); V.oQ.value.set(p.ins.kind, p.ins.a ?? 0, p.ins.k ?? 1, p.ins.rot ?? 0); const m = p.ins.uv ? aim() : null; if (m) V.oP.value.set(m[0], 1 - m[1], 0, 0); } else V.oI.value.set(0, 0, 0, 0);
}
const aim = () => mouse && !P.ins.fix ? [mouse.x, mouse.y] : P.ins.uv;
const put = (v) => { P = { ...base(), ...v, ...OV }; push(); };
let seq = 0;
/** ビートを作る。fn(k, now) がその瞬間の重みを返す */
const B = (o, fn = () => ({})) => { const id = 'b' + seq++; return { variant: ['v5light'], ...o, anim: (kit, k, now) => { if (!active) return; if (beat !== id) { beat = id; OV = {}; if (!o.keep) frozen = null; } put(fn(k, now, kit)); tickGlow(now); if (P.frozen && !frozen) freeze(); if (!P.frozen) frozen = null; } }; };

// ───────── 太陽。本編の updateEnvironment と同じ式で、時刻だけを差し替える ─────────
const sunAng = (h) => ({ az: (95 + (h - 7) / 10 * 160) * Math.PI / 180, el: Math.max(3, 42 - Math.abs(h - 11.8) * 7.5) * Math.PI / 180 });
function applySun() {
  const h = P?.sun; if (h == null) return; const { az, el } = sunAng(h), s3 = (a, b, x) => ss(a, b, x), am = 1 - s3(7.5, 10.5, h), pm = s3(12.8, 16.6, h);
  U.uSunDir.value.set(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el)); E.haze = 1 + am * .9 + pm * 1.3; E.p.final.u.uWarm.value = .35 + .4 * am + .8 * pm;
}
// ───────── カスケード。式は engine.js の fitCascades と同じ。止める・スナップを切る・段の描き直しの記録だけを足す ─────────
function freeze() { const c = G.camera; frozen = { cam: c.clone(), d0: lastD0 }; frozen.cam.updateMatrixWorld(); }
let lastD0 = 10; const cut = [[0, 0], [0, 0], [0, 0], [0, 0]], sph = [0, 1, 2, 3].map(() => ({ c: null, R: 0 }));
function fit(cam, d0) {
  lastD0 = d0; const f = frozen; if (f) { cam = f.cam; d0 = f.d0; }
  const v3 = () => new T3.Vector3(), far = [3.2, 14, 70].map((k) => d0 * k), L = U.uSunDir.value, dir = v3(), tan = Math.tan(cam.fov * Math.PI / 360), asp = cam.aspect; cam.getWorldDirection(dir);
  let a = d0 * .55; const S = E.Q.shadow, right = v3().crossVectors(Math.abs(L.y) > .95 ? new T3.Vector3(0, 0, 1) : new T3.Vector3(0, 1, 0), L).normalize(), up = v3().crossVectors(L, right);
  for (let c = 0; c < 4; c++) {
    const ctr = v3(); let R; if (c < 3) { const b = Math.min(far[c], 9000), k2 = tan * tan * (1 + asp * asp), m = Math.min(b, .5 * (a + b) * (1 + k2)); ctr.copy(cam.position).addScaledVector(dir, m); R = Math.hypot(b - m, b * Math.sqrt(k2)) * 1.03; cut[c] = [a, b]; R = Math.min(R, 6200); a = b * .92; } else { ctr.set(0, 200, 0); R = 6300; }
    if (P.quant) R = Math.pow(2, Math.ceil(Math.log2(R) * 6) / 6); if (!E.shStale[c] && (E.frame + c) % EVERY[c]) continue; E.shStale[c] = 0; sph[c] = { c: ctr.clone(), R };
    const tx = 2 * R / S, q = P.snap ? (v) => Math.round(v / tx) * tx : (v) => v, x = q(ctr.dot(right)), y = q(ctr.dot(up)), z = ctr.dot(L), o = E.shCams[c], back = c < 3 ? 2600 + R : 7500;
    o.left = -R; o.right = R; o.top = R; o.bottom = -R; o.near = 0; o.far = back + R + 900; o.position.set(0, 0, 0).addScaledVector(right, x).addScaledVector(up, y).addScaledVector(L, z + back); o.up.copy(up); o.lookAt(v3().copy(o.position).sub(L)); o.updateMatrixWorld(); o.updateProjectionMatrix();
    U.uShM.value[c].copy(new T3.Matrix4().set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1)).multiply(o.projectionMatrix).multiply(o.matrixWorldInverse); U.uShInfo.value[c].set(tx, o.far, S, R);
    const t0 = E.r.info.render.triangles; E.renderShadow(c); tri[c] = E.r.info.render.triangles - t0; upd[c] = E.frame;
  }
  const hit = [0, 1, 2, 3].map((c) => upd[c] === E.frame ? 1 : 0); log.push(hit); if (log.length > 60) log.shift();
}
const wrap = [];
const over1 = (o, k, f) => { const own = Object.getOwnPropertyDescriptor(o, k), v0 = o[k]; o[k] = f(v0); wrap.push(() => { if (own) Object.defineProperty(o, k, own); else delete o[k]; }); };
function enter() {
  if (active) return; active = true; P = { ...base() }; push(); OV = {}; beat = ''; frozen = null; log.length = 0; const Q = E.Q, dof = Q.dof, blur = E.blur; Q.dof = 0; E.blur = false; wrap.push(() => { Q.dof = dof; E.blur = blur; });
  over1(W, 'update', (f) => (...a) => { applySun(); if (P?.sun != null) a[2] = Math.max(1 - ss(7.6, 10, P.sun), ss(12.8, 16.6, P.sun)); return f.apply(W, a); }); addEventListener('pointermove', onMove); wrap.push(() => removeEventListener('pointermove', onMove)); mouse = null; over1(Engine.prototype, 'fitCascades', () => fit); over1(E, 'render', (f) => (...a) => { f.apply(E, a); drawOver(); });
  over1(E.p.expo, 'run', (f) => (...a) => { if (P?.lock && lockN > 20 && E.fresh !== 1) return copyExpo(a); lockN++; return f.apply(E.p.expo, a); }); lockN = 0;
}
let mouse = null; const onMove = (e) => { mouse = { x: e.clientX / innerWidth, y: e.clientY / innerHeight }; };
/** 段の描き直しの光り方。実際の 60fps では追えないので、同じ条件式を毎秒2コマに遅らせて見せる */
let tick0 = -1; const tickGlow = (now) => { const f = Math.floor(now * 2); if (f !== tick0) { tick0 = f; for (let c = 0; c < 4; c++) if ((f + c) % EVERY[c] === 0) glow[c] = 1; } for (let c = 0; c < 4; c++) glow[c] *= .955; };
let lockN = 0, held = null; // 分解表示の間は自動露出を止める。直前の値を持ったまま、入れ替わる2枚へ同じ値を書く
const copyExpo = ([r, t]) => { held.u.tCol.value = E.expo[1].texture; held.run(r, t); };
function leave() { mouse = null; if (!active) return; active = false; while (wrap.length) wrap.pop()(); P = null; frozen = null; OV = {}; E.skyKey = ''; E.shStale = [1, 1, 1, 1]; E.fresh = 1; }

// ───────── 2D の図 ─────────
const _v = {}; const proj = (x, y, z) => { const e = U.uVP.value.elements, w = e[3] * x + e[7] * y + e[11] * z + e[15], X = e[0] * x + e[4] * y + e[8] * z + e[12], Y = e[1] * x + e[5] * y + e[9] * z + e[13]; return { x: (X / w * .5 + .5) * innerWidth, y: (.5 - Y / w * .5) * innerHeight, w, X, Y, on: w > .1 }; };
const NEARW = .5;
function seg3(g, a, b) { // 手前の面で切ってから線を引く
  let p = proj(...a), q = proj(...b); if (p.w < NEARW && q.w < NEARW) return; if (p.w < NEARW || q.w < NEARW) { const t = (NEARW - p.w) / (q.w - p.w), m = a.map((v, i) => v + (b[i] - v) * t), r = proj(...m); if (p.w < NEARW) p = r; else q = r; } g.moveTo(clamp(p.x, -9e3, 9e3), clamp(p.y, -9e3, 9e3)); g.lineTo(clamp(q.x, -9e3, 9e3), clamp(q.y, -9e3, 9e3)); }
const poly3 = (g, pts, close) => { g.beginPath(); for (let i = 0; i + 1 < pts.length + (close ? 1 : 0); i++) seg3(g, pts[i], pts[(i + 1) % pts.length]); g.stroke(); };
const px = (n) => n * clamp(innerHeight / 800, .75, 1.6);
function txt(g, s, x, y, o = {}) { g.font = `${o.b ? 700 : 500} ${px(o.s ?? 14)}px ${o.mono ? MONO : FONT}`; g.textAlign = o.al ?? 'left'; g.textBaseline = 'middle'; if (o.bg) { const w = g.measureText(s).width + px(14), h = px((o.s ?? 14) + 11), x0 = o.al === 'center' ? x - w / 2 : o.al === 'right' ? x - w + px(7) : x - px(7); g.fillStyle = o.bg === true ? BG : o.bg; g.beginPath(); g.roundRect(x0, y - h / 2, w, h, px(4)); g.fill(); } else { g.lineWidth = px(3.5); g.strokeStyle = 'rgba(0,0,0,.65)'; g.lineJoin = 'round'; g.strokeText(s, x, y); } g.fillStyle = o.c ?? INK; g.fillText(s, x, y); }
const plate = (g, x, y, w, h) => { g.fillStyle = BG; g.beginPath(); g.roundRect(x, y, w, h, px(6)); g.fill(); };
function wipeLine(g, sx, a, b) { if (!(sx > .002 && sx < .998)) return; const x = sx * innerWidth, h = innerHeight; g.strokeStyle = INK; g.lineWidth = px(2); g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); const y = K.safe.y + px(10); if (sx > .14) txt(g, a, x - px(14), y, { al: 'right', bg: true, b: 1 }); if (sx < .86) txt(g, b, x + px(14), y, { bg: true, b: 1, c: OR }); }
function both(g, a, b) { const p = P; const s = p.split > 0 ? p.split : p.wipe > 0 ? p.wipe : p.aoSplit > 0 ? p.aoSplit : p.raw; if (s > .002 && s < .998) wipeLine(g, s, a, b); }
function legend(g, what) { const x = K.safe.x, y = K.safe.y + (P?.top ?? 0), w = px(300), rows = 4; plate(g, x, y, w, px(34 + rows * 25)); txt(g, what, x + px(12), y + px(18), { s: 13, c: DIM }); for (let c = 0; c < 4; c++) { const i = info(c), yy = y + px(44 + c * 25); g.fillStyle = CAS[c]; g.fillRect(x + px(12), yy - px(7), px(14), px(14)); txt(g, `段${c}`, x + px(34), yy, { b: 1 }); txt(g, `半径 ${fm(i.R)}`, x + px(74), yy, { s: 13, mono: 1 }); txt(g, `1テクセル ${fm(i.tx)}`, x + px(168), yy, { s: 13, mono: 1, c: OR }); } }
function insFrame(g, title, col = CY) { const q = P?.ins; if (!q) return null; const [x, y, w, h] = rect(q.kind); g.strokeStyle = col; g.lineWidth = px(1.5); g.strokeRect(x, y, w, h); txt(g, title, x, y - px(14), { s: 13, bg: true, c: col }); if (q.uv) { const m = aim(), p = { x: m[0] * innerWidth, y: m[1] * innerHeight }; { g.strokeStyle = col; g.setLineDash([px(5), px(5)]); g.beginPath(); g.moveTo(x + w, y + h * .5); g.lineTo(p.x, p.y); g.stroke(); g.setLineDash([]); g.lineWidth = px(2.5); g.beginPath(); g.arc(p.x, p.y, px(11), 0, 7); g.stroke(); } } return [x, y, w, h]; }
// 段の箱（影のカメラの枠を球の直径だけ切り出した立方体）、球、視錐の区間
function boxes(g, k) {
  if (!frozen) return; const L = U.uSunDir.value, fc = frozen.cam, X = new T3.Vector3(), Y = new T3.Vector3(), Z = new T3.Vector3(); fc.matrixWorld.extractBasis(X, Y, Z); const tan = Math.tan(fc.fov * Math.PI / 360), e = fc.position, q = (d, sx, sy) => [e.x - Z.x * d + X.x * sx * d * tan * fc.aspect + Y.x * sy * d * tan, e.y - Z.y * d + X.y * sx * d * tan * fc.aspect + Y.y * sy * d * tan, e.z - Z.z * d + X.z * sx * d * tan * fc.aspect + Y.z * sy * d * tan];
  for (let c = 3; c >= 0; c--) { const al = ss(.04 + c * .16, .18 + c * .16, k); if (al <= 0) continue; const o = E.shCams[c], R = info(c).R, r = new T3.Vector3(), u = new T3.Vector3(), z = new T3.Vector3(); o.matrixWorld.extractBasis(r, u, z); const back = c < 3 ? 2600 + R : 7500, C = o.position.clone().addScaledVector(L, -back), H = c < 3 ? R : R * .22, at = (a, b, d) => [C.x + r.x * a * R + u.x * b * R + z.x * d * H, C.y + r.y * a * R + u.y * b * R + z.y * d * H, C.z + r.z * a * R + u.z * b * R + z.z * d * H];
    g.strokeStyle = CAS[c]; g.globalAlpha = al * .95; g.lineWidth = px(2.2); for (const d of [-1, 1]) poly3(g, [at(-1, -1, d), at(1, -1, d), at(1, 1, d), at(-1, 1, d)], true); for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) poly3(g, [at(a, b, -1), at(a, b, 1)]);
    g.setLineDash([px(4), px(7)]); g.globalAlpha = al * .4; for (const [a, b] of [[-1, -1], [1, 1]]) poly3(g, [at(a, b, 1), at(a, b, 2.2)]); g.setLineDash([]);
    if (c < 3) { const s = sph[c]; g.globalAlpha = al * .55; g.lineWidth = px(1.2); for (const [A, B2] of [[r, u], [u, z], [r, z]]) { const pts = []; for (let i = 0; i <= 48; i++) { const t = i / 48 * Math.PI * 2, ca = Math.cos(t) * s.R, sa = Math.sin(t) * s.R; pts.push([s.c.x + A.x * ca + B2.x * sa, s.c.y + A.y * ca + B2.y * sa, s.c.z + A.z * ca + B2.z * sa]); } poly3(g, pts); }
      const [a, b] = cut[c]; g.globalAlpha = al * .9; g.lineWidth = px(1.8); g.strokeStyle = INK; for (const d of [a, b]) poly3(g, [q(d, -1, -1), q(d, 1, -1), q(d, 1, 1), q(d, -1, 1)], true); for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) poly3(g, [q(a, i, j), q(b, i, j)]); }
    const t = proj(...at(0, 1, 1)); g.globalAlpha = al; if (t.on && t.x > 0 && t.x < innerWidth && t.y > 0 && t.y < innerHeight * .8) txt(g, `段${c}  半径 ${fm(R)}`, t.x, t.y - px(14), { al: 'center', bg: true, c: CAS[c], b: 1 }); g.globalAlpha = 1; }
  const p = proj(e.x, e.y, e.z); if (p.on) { g.fillStyle = OR; g.beginPath(); g.arc(p.x, p.y, px(7), 0, 7); g.fill(); txt(g, '止めたカメラ', p.x + px(14), p.y + px(16), { bg: true, c: OR, b: 1 }); }
}
/** 段の描き直しの並び。横がフレーム、縦が段 */
function sequencer(g) { const n = 40, cw = px(12), x = K.safe.x, y = rect(6)[1] + rect(6)[3] + px(44), w = cw * n + px(96), h = px(28 + 4 * 24); plate(g, x, y, w, h); txt(g, '直近40フレームで描き直した段（右端が今）', x + px(12), y + px(15), { s: 12, c: DIM });
  for (let c = 0; c < 4; c++) { const yy = y + px(28 + c * 24); txt(g, `段${c}`, x + px(12), yy + px(9), { s: 13, c: CAS[c], b: 1 }); for (let i = 0; i < n; i++) { const e = log[log.length - n + i]; g.fillStyle = e?.[c] ? CAS[c] : 'rgba(255,255,255,.07)'; g.fillRect(x + px(52) + i * cw, yy, cw - px(2), px(18)); } } return [x, y, w, h]; }
function triBars(g) { const x = K.safe.x, y = K.safe.y + px(150), all = tri.reduce((a, b) => a + b, 0), av = tri.reduce((a, b, c) => a + b / EVERY[c], 0), W0 = px(300), m = Math.max(all, 1); plate(g, x, y, px(480), px(76)); const row = (lab, v, yy, col) => { let xx = x + px(118); txt(g, lab, x + px(12), yy + px(9), { s: 13 }); for (let c = 0; c < 4; c++) { const w = v[c] / m * W0; g.fillStyle = CAS[c]; g.globalAlpha = col; g.fillRect(xx, yy, w, px(18)); g.globalAlpha = 1; xx += w; } txt(g, (v.reduce((a, b) => a + b, 0) / 1e6).toFixed(1) + ' M', xx + px(8), yy + px(9), { s: 13, mono: 1, c: OR }); }; row('毎フレーム全部', tri, y + px(12), .4); row('いまの配分', tri.map((t, c) => t / EVERY[c]), y + px(42), 1); return av / m; }
// 影の点スプライトの形：足元から太陽と反対へ伸びるカプセル
function capsules(g, k) { const sc = 1.6, L = U.uSunDir.value, l = Math.hypot(L.x, L.z) || 1, d = [-L.x / l, -L.z / l], len = Math.min(1.75 * sc * l / L.y, 13), r = .40 * sc, tx = U.uCs.value.z / 4096, R = Math.max(r, tx * .9), w0 = px(330), x = K.safe.x, y = rect(4)[1] + rect(4)[3] + px(16); plate(g, x, y, w0, px(132)); const s = px(300) / 15, cx = x + px(30), cy = y + px(70), n = ss(0, .5, k); g.fillStyle = 'rgba(255,171,61,.25)'; g.beginPath(); g.roundRect(cx - R * s, cy - R * s, (len * n + 2 * R) * s, 2 * R * s, R * s); g.fill(); g.strokeStyle = OR; g.lineWidth = px(1.5); g.stroke(); g.strokeStyle = CY; g.strokeRect(cx + len * n * s / 2 - (len * n + R * 2.5) * s / 2, cy - (len * n + R * 2.5) * s / 2, (len * n + R * 2.5) * s, (len * n + R * 2.5) * s); g.fillStyle = INK; g.beginPath(); g.arc(cx, cy, px(4), 0, 7); g.fill(); txt(g, `長さ ${len.toFixed(1)} m・半径 ${R.toFixed(2)} m`, x + px(12), y + px(16), { s: 13, mono: 1 }); txt(g, '水色＝点スプライトの四角', x + px(12), y + px(118), { s: 12, c: CY }); void d; }
function hourBar(g) { const h = P?.sun; if (h == null) return; const w = innerWidth * .34, x = innerWidth * .5 - w / 2, y = K.safe.y + px(14), { el } = sunAng(h); plate(g, x - px(14), y - px(20), w + px(28), px(56)); g.strokeStyle = DIM; g.lineWidth = px(1.5); g.beginPath(); for (let i = 0; i <= 60; i++) { const q = 7.2 + i / 60 * 9.8, yy = y + px(24) - (sunAng(q).el / .7331) * px(32); i ? g.lineTo(x + i / 60 * w, yy) : g.moveTo(x, yy); } g.stroke(); const xx = x + (h - 7.2) / 9.8 * w, yy = y + px(24) - el / .7331 * px(32); g.fillStyle = OR; g.beginPath(); g.arc(xx, yy, px(7), 0, 7); g.fill(); txt(g, `${Math.floor(h)}時${String(Math.floor(h % 1 * 60)).padStart(2, '0')}分  太陽の高度 ${(el * 180 / Math.PI).toFixed(0)}°`, innerWidth * .5, y + px(50), { al: 'center', bg: true, b: 1 }); }

const UK = [-2561, -102], IS = [-2605, -1304], IE = [87, -594], KU = [-2303, -1117];
// ───────── 章 ─────────
const LAB = {}; // draw から使う文の切り替え
const phase = (k, n) => { const i = Math.min(n - 1, Math.floor(k * n)); return [i, k * n - i]; };
const LG = [['段0', 'c0'], ['段1', 'c1'], ['段2', 'c2'], ['段3', 'c3']];
const S0 = { t: 9, weather: 'clear', rate: 1.6, dof: 0 };
const AOV = ['v5light', 'v5ao', 'v5taa'];

export default {
  id: 5, title: 'ライティング・影・AO', lead: '4枚のシャドウマップ、点スプライトの影、スクリーン空間の遮蔽、大気の LUT。光の当たり方を一つずつ剥がす',
  chapters: [{
    id: '5-1', title: 'CSM 4段：球フィットとテクセルスナップ', legend: LG,
    question: '足もとの草と6km先の山に、限られた解像度の影をどう配るか', answer: '視錐を4段に分け、球で囲んで大きさを固定し、テクセルの格子に合わせて動かす',
    scene: { ...S0, at: KU, cam: [60, 14, 20], look: [-500, 0, 60], fov: 48 },
    beats: [
      B({ sec: 7, lead: '足もとから山まで、影は4枚で足りている', text: '盆地の全域に平行光の影を落とす。手前の槍の柄から6km先の尾根まで、Cascaded Shadow Maps の4段が受け持つ。この章では、4枚をどう置くかを見る。', cam: [40, 10, 12], look: [-500, 2, 50] }),
      B({ sec: 9, lead: '1枚で済ませると、兵の影が消える', ease: 'cut', text: '右は、盆地全体を囲む段3だけで影を引いた画。1テクセルが人より大きいので、兵も槍も影を落とせない。遠くの山の影だけが、左右でほぼ同じに残る。', big: [() => fm(info(3).tx), '段3の1テクセル'], cam: [-122, 5.4, 42], look: [0, 1.6, 2], fov: 42, draw: 'v5wipe:4段すべて|段3だけ' },
        (k) => ({ lo: 3, split: mix(1, .38, ss(.08, .4, k)), top: 130 })),
      B({ sec: 9, lead: '近いほど細かい4段に分ける', text: '画素の世界座標を段0から順に各段の箱へ入れ、最初に収まった段を使う（map-based selection）。視線方向の深度では分けない。境目は選択の境界を乱数で ±3% 揺らし、TAA に混ぜさせる。', ease: 'cut', cam: [30, 12, 20], look: [-500, 0, 50], fov: 48, draw: 'v5legend' },
        (k) => ({ tint: ss(.03, .2, k), edge: ss(.2, .35, k), wipe: 1 - ss(.02, .3, k) })),
      B({ sec: 13, lead: 'カメラを止めて、外から見る', text: '白い枠が視錐の区間、細い円がそれを囲む球、色の箱が影のカメラの範囲。球で囲むと、カメラがどちらを向いても半径が変わらず、テクセルの大きさが一定に保てる。', cam: [560, 520, 900], look: [-260, 0, 40], ease: 'inout', draw: ['v5boxes', 'v5legend'] },
        (k) => ({ tint: .8, edge: 1, frozen: 1 })),
      B({ sec: 11, keep: 1, lead: '最後の1枚は、盆地をまるごと覆う', text: '段3は視錐に合わせず、盆地の中心に固定した半径約6.5kmの箱。どこを向いても入れ替わらないので、更新を間引ける。段の取り合いが無い代わりに、テクセルは粗い。', big: [() => fm(info(3).R * 2), '段3の一辺'], cam: [5200, 5600, 9200], look: [900, 0, 600], draw: ['v5boxes'] },
        (k) => ({ tint: .8, edge: 1, frozen: 1, bx: 1 })),
      B({ sec: 9, lead: 'そのままでは、影の縁が泳ぐ', text: '影のカメラを連続的に動かした場合。シャドウマップの格子（線）が地面の上を滑り、同じ葉の影が毎フレーム違うテクセルへ落ちる。見やすくするため、ここだけ段2の粗い格子を足もとに使っている。', ease: 'cut', cam: [-112, 7.5, 47], look: [-86, 0, 22], fov: 40, note: '図のために段2を強制。スナップだけを切っている', draw: 'v5snap' },
        (k) => ({ lo: 2, view: 3, va: .92, grid: 1, snap: 0 })),
      B({ sec: 9, lead: '格子を地面に貼り付ける', text: '影のカメラの中心を、テクセルの整数倍に丸めてから動かす。半径も 2 の 1/6 乗刻みに丸め、大きさが連続に変わるのを防ぐ。線は地面に止まり、影の縁も止まる。', cam: [-101, 7.5, 51], look: [-75, 0, 26], ease: 'linear', fov: 40, knobs: ['v5snap'], draw: 'v5snap' },
        (k) => ({ lo: 2, view: 3, va: .92, grid: 1, snap: 1 })),
      B({ sec: 8, lead: '4枚が、ひと続きの影になる', text: '段の切り替わりは、完成画では見つけにくい。残る弱点は、カメラが上下して近い地面までの距離が変わる時で、半径が一段変わる瞬間に影の縁がわずかに動く。', ease: 'cut', cam: [-126, 6.5, 44], look: [0, 1.8, 0], fov: 44 }),
    ],
    numbers: [['段の境（最も近い地面までの距離 d0 の倍数）', '3.2 / 14 / 70（段2の上限 9,000m）', 'engine.js fitCascades'], ['段3', '中心 (0, 200, 0)、半径 6,300m を丸めて約 6,502m', 'engine.js fitCascades'], ['半径の丸め', '2^(1/6) 刻み（約12%）', 'engine.js fitCascades'], ['区間の重なり', '次の段は前の段の終わりの 0.92 倍から', 'engine.js fitCascades'], ['解像度（軽量／高／最高／極）', '1024 / 2048 / 4096 / 4096', 'engine.js PRESETS_Q'], ['いまの解像度', () => `${E.Q.shadow}² × 4`, '実行中の値'], ['いまの1テクセル', () => [0, 1, 2, 3].map((c) => fm(info(c).tx)).join(' / '), '実行中の値 uShInfo'], ['段の選択の揺らし', '0.485 − 0.06 × 乱数', 'engine.js shadowPCSS']],
    code: { file: 'engine.js', title: '視錐の区間を囲む球と、テクセルへの丸め（fitCascades）', text: `const b = Math.min(far[c], 9000), k2 = tan * tan * (1 + asp * asp),
  m = Math.min(b, .5 * (a + b) * (1 + k2));       // 区間 a〜b の8隅から等距離の点
ctr.copy(cam.position).addScaledVector(dir, m);
R = Math.hypot(b - m, b * Math.sqrt(k2)) * 1.03; … a = b * .92;
R = Math.pow(2, Math.ceil(Math.log2(R) * 6) / 6); …
const tx = 2 * R / S,
  x = Math.round(ctr.dot(right) / tx) * tx,
  y = Math.round(ctr.dot(up) / tx) * tx, …`, note: 'm は、近い面の隅と遠い面の隅までの距離が等しくなる点。区間が短く画角が広いと b を超えるので、b で止める（遠い面の中心に置く）。' },
    refs: [{ title: 'Deferred Rendering in Killzone 2', who: 'Michal Valient（Guerrilla Games）', where: 'Develop Conference 2007', url: 'https://www.slideshare.net/slideshow/deferred-rendering-in-killzone-2-9691589/9691589', same: 'カスケードを回転させず、視錐の区間を球で囲み、世界の原点を最寄りのテクセルの角へ丸める。この3点が同じ', diff: '本作は区間の長さがカメラの高さで変わるので、半径も 2^(1/6) 刻みに丸める。段の境は乱数で点々と混ぜる', ok: true },
      { title: 'A Sampling of Shadow Techniques', who: 'Matt Pettineo', where: 'The Danger Zone（2013）', url: 'https://therealmjp.github.io/posts/shadow-maps', same: '球で囲む＋テクセルスナップの組み合わせと、その代償（実効解像度の低下）', diff: '本作は段の範囲を地面までの距離に比例させるので、区間が固定という前提が外れる', ok: true },
      { title: 'Common Techniques to Improve Shadow Depth Maps', who: 'Microsoft Learn（DirectX Technical Articles）', where: 'Win32 / DirectX', url: 'https://learn.microsoft.com/en-us/windows/win32/dxtecharts/common-techniques-to-improve-shadow-depth-maps', same: '投影の枠をテクセル単位に丸めて、縁の揺れを止める', diff: '記事は枠の最小・最大を丸める。本作は球の中心を丸め、半径も段階に丸める', ok: true }],
    limits: ['球で囲む方式は、8隅を光の空間で囲む tight fit より無駄が多い。テクセルの一部は視錐の外を写している。', '影のカメラの奥行きは太陽側へ 2,600m + 半径まで延ばしている。山が手前の段へ影を落とせるようにするためで、深度の精度はその分だけ粗くなる。', 'three.js の都合で、深度だけを使うのに R8 のカラーバッファも段ごとに確保している。使っていないメモリ。', '段の境は、近い地面までの距離 d0 に比例させている。丘の縁のように d0 が急に変わる場所では、段の大きさが目に見えて切り替わることがある。'],
  }, {
    id: '5-2', title: '更新頻度の分散', legend: LG,
    question: '4096² の影を4枚、毎フレーム描き直す必要があるか', answer: '遠い段ほど動きが見えない。1・1・2・10フレームに一度で足り、重い段どうしは同じフレームに重ならない',
    scene: { ...S0, at: KU, cam: [-60, 9, 70], look: [0, 3, -10], fov: 44 },
    beats: [
      B({ sec: 6, lead: '兵も馬も草も、影のたびにもう一度描かれる', text: 'シャドウマップは、光の側から場面を描き直した深度。段が4枚あれば、描き直しも4回になる。', cam: [-40, 12, 62], look: [-10, 1, -20] }),
      B({ sec: 9, lead: 'これが、太陽から見た戦場', text: '左から段0〜3の実物の深度。明るいほど太陽に近い。段0には兵と槍、段1と2には隊列、段3には山と森だけが写っている。兵を段3へ描かないのは、1テクセルが人より大きいから。', cam: [-30, 15, 60], look: [-14, 1, -20], draw: 'v5maps' }, (k) => ({ ins: { kind: 6 } })),
      B({ sec: 12, lead: '光った段だけを、描き直している', text: '条件は (frame + c) % every[c]。段0と1は毎フレーム、段2は2フレーム、段3は10フレームに一度。段2は偶数、段3は奇数のフレームに当たるので、この2つが同じフレームに重なることはない。', cam: [40, 44, 110], look: [-150, 0, -20], draw: ['v5maps', 'v5seq'], note: '光り方は毎秒2コマに遅らせた再現。下の並びは実際の直近40フレーム' }, (k) => ({ ins: { kind: 6 }, glow: ss(0, .1, k), tint: .25, edge: .6 })),
      B({ sec: 10, lead: '影に費やす三角形は、これだけ減る', text: '段ごとの三角形数は、いま描いている実測。上が毎フレーム全段を描いた場合、下が間引いた時の1フレームあたりの平均。変わらない画のために払う分を、そのまま削っている。', big: [() => { const a = tri.reduce((s, v) => s + v, 0), b = tri.reduce((s, v, c) => s + v / EVERY[c], 0); return a ? `−${((1 - b / a) * 100).toFixed(0)}%` : '計測中'; }, '影の三角形（平均）'], cam: [90, 60, 150], look: [-180, 0, 0], draw: ['v5tri'] }, () => ({ tint: .22, edge: .5 })),
      B({ sec: 8, lead: '代わりに、遠い影は少し遅れる', text: '太陽を早送りすると、段3の影は最大10フレーム古い向きのまま残る。60fpsなら約0.17秒。実際の時刻の進み方では見えないので、この遅れは受け入れている。', cam: [420, 260, 460], look: [-500, 0, 0], draw: 'v5hour' }, (k) => ({ sun: mix(8.2, 14, ss(.05, .95, k)), lock: 0 })),
    ],
    numbers: [['描き直す間隔（段0〜3）', '1 / 1 / 2 / 10 フレーム', 'engine.js fitCascades の every'], ['段ごとの三角形数', () => tri.map((v) => (v / 1e6).toFixed(2) + 'M').join(' / '), '実測（直近の描き直し）'], ['影のGPU時間', () => { const g = K.gpu(); if (!g) return null; return [0, 1, 2, 3].map((c) => (g['shadow' + c] ?? 0).toFixed(2)).join(' / ') + ' ms'; }, '実測（段0〜3）'], ['兵を描く段', '段0〜2。ただし1テクセルが1mを超えた段では描かない', 'troops.js T.lod'], ['影での最低の LOD', '段0は LOD1、段1は LOD2、段2は LOD3', 'troops.js T.lod']],
    code: { file: 'engine.js', title: '間引きの条件（fitCascades）', text: `const every = [1, 1, 2, 10][c];
if (!this.shStale[c] && (this.frame + c) % every) continue;
this.shStale[c] = 0;`, note: 'shStale は、画質を変えてシャドウマップを作り直した直後だけ立ち、間隔を待たずに全段を描かせる。描かなかった段は行列 uShM も更新しないので、影の絵と行列は常に対で古い。' },
    refs: [],
    limits: ['間引いた段は行列ごと前の値を使うので、像はずれない。遅れるのは中身だけで、段2の境目付近で速く動く騎馬の影が1フレーム遅れる。', '静的な物と動く物を別々に持つ方式（静的な影を残して、動く物だけ重ね描きする）は入れていない。段3は静的な物が中心なので効果があるはずだが、WebGL2 では深度のコピーが増えるため見送っている。', '段3を描くフレームだけ負荷が上がる。平均は下がっても、最悪のフレームは下がらない。'],
  }, {
    id: '5-3', title: 'PCSS：遮る物までの距離でぼかす',
    question: 'なぜ影の縁は、近くで鋭く、離れるほどぼけるのか。それを何回の参照で出せるか', answer: '先に6点で遮る物までの距離を測り、その距離に比例した半径の円の中を数点だけ引く',
    scene: { ...S0, at: IS, cam: [15.5, 2.4, -9], look: [0, 1.7, 0], fov: 38 },
    beats: [
      B({ sec: 7, lead: '幕に映る影は、近い物ほど鋭い', text: '太陽は点ではなく、面積のある光源。遮る物が受け手から離れるほど半影が広がる。幕のすぐ前の草の影は硬く、後ろの旗の影は柔らかい。', cam: [13, 2.1, -7.4], look: [0, 1.7, 0] }),
      B({ sec: 8, lead: '固定幅で引くと、どれも同じ硬さになる', text: '左は PCF の半径を1.1テクセルに固定した画。右が PCSS。違うのは半径の決め方だけで、参照の回数も乱数も同じ。', cam: [12, 2.0, -6.6], look: [0, 1.7, 0], draw: 'v5wipe:固定幅の PCF|PCSS' }, (k) => ({ pcss: 0, inv: 1, split: mix(0, .5, ss(.0, .2, k)) + .12 * Math.sin(k * 6) * ss(.3, .5, k) })),
      B({ sec: 10, lead: 'まず6点で、遮る物を探す', text: '小窓はシャドウマップの実物。橙が光を遮るテクセルで、明るいほど近い。水色の円の中を6点だけ引き、受け手より手前にあった深度の平均を取る。1点も無ければ日なたとして打ち切る。', cam: [11.4, 2.0, -6.2], look: [0, 1.7, .3], draw: 'v5pcss', note: 'マウスを動かすと、調べる画素が変わります' }, (k) => ({ ins: { kind: 1, a: E.Q.taps, k: .5 * ss(.05, .75, k), rot: .7, uv: [mix(.62, .70, osc(k, 0, 1)), .46] } })),
      B({ sec: 10, lead: '測った距離で、ぼかす円の大きさを決める', text: '橙の円が PCF の半径。遮る物までの距離の1.5%を、1.1〜16テクセルに収めて使う。点は黄金角で並べた円盤で、少ない点でも隙間が偏らない。白が日なた、暗い点が影。', cam: [10.8, 2.0, -5.8], look: [0, 1.7, .5], draw: 'v5pcss', note: 'マウスを動かすと、調べる画素が変わります' }, (k) => ({ ins: { kind: 1, a: E.Q.taps, k: .5 + .5 * ss(.05, .6, k), rot: .7, uv: [mix(.70, .56, osc(k, 0, 1)), .46] } })),
      B({ sec: 8, lead: '半影の幅を、色で見る', text: '青は1cm、橙は1m以上。同じ旗の影でも、旗ざおの根もとは狭く、先へ行くほど広い。日なたと、法線が太陽を向かない面は計算しない。', cam: [18, 4.4, -14], look: [-3, 1.2, 2], draw: 'v5heat' }, (k) => ({ dbg: 2, split: 1 - ss(.02, .3, k) })),
      B({ sec: 13, lead: '点を増やすほど、ざらつきが減る', text: 'TAA を切った1フレームだけの画。円盤の向きは画素ごとに乱数で回すので、点が少ないとざらつく。最高画質は12点で、残ったざらつきは次章以降の AO や霧のノイズと一緒に TAA が均す。', cam: [12, 2.0, -6.6], look: [0, 1.7, 0], variant: ['v5light', 'v5taa'], sweep: { knob: 'v5taps', from: 1, to: 32 }, note: '動かしてみてください' }, () => ({ raw: 1 })),
      B({ sec: 9, lead: '日が傾くほど、影は伸びて、ほどける', text: '太陽を下げると遮る物までの距離が延び、半影も広がる。係数1.5%は実際の太陽の視半径（約0.47%）の約3倍。見栄えのために大きくしてあり、物理的に正しい値ではない。', cam: [14, 2.3, -8], look: [0, 1.8, 0], draw: 'v5hour' }, (k) => ({ sun: osc(k, 9, 7.7), lock: 0 })),
    ],
    numbers: [['遮蔽探索', '6点、半径 0.8m（2.5〜14テクセルに制限）', 'engine.js shadowPCSS'], ['PCF の点数（軽量／高／最高／極）', '4 / 8 / 12 / 20', 'engine.js PRESETS_Q taps'], ['半影の半径', '距離 × 0.015（1.1〜16テクセル）', 'engine.js shadowPCSS'], ['太陽の視半径 0.267° の正接', '0.00466', '比較用の天文の値'], ['深度のバイアス', '0.7テクセル × (1 + 2r)、受け手を法線へ 0.65〜2.65テクセルずらす', 'engine.js shadowPCSS'], ['1画素の参照（最高）', '日なた 6回、影の近く 18回', '6 + 12']],
    code: { file: 'engine.js', title: '遮蔽探索から半影の幅まで（shadowPCSS）', text: `for(int i=0;i<6;i++){float r=sqrt((float(i)+.5)/6.),a=float(i)*2.399963+ang;
  float d=shRaw(c,s.xy+vec2(cos(a),sin(a))*r*search);if(d<s.z-bias){block+=d;nb++;}}
if(nb<.5) return 1.;
float dist=(s.z-block/nb)*range; shGap=dist;
float pen=clamp(dist*.015*(1.+uFilm.y*2.4)/tx,1.1,16.)/size, lit=0.;
for(int i=0;i<taps;i++){ … lit+=step(s.z-bias*(1.+r*2.),shRaw(c,s.xy+vec2(cos(a),sin(a))*r*pen));}
return lit/float(taps);`, note: '平行光なので、PCSS の (dReceiver − dBlocker) / dBlocker の割り算が要らず、距離に定数を掛けるだけになる。shGap は木の葉の透け方にも使い回す。' },
    refs: [{ title: 'Percentage-Closer Soft Shadows', who: 'Randima Fernando（NVIDIA）', where: 'SIGGRAPH 2005 Sketches', url: 'https://developer.download.nvidia.com/shaderlibrary/docs/shadow_PCSS.pdf', same: '遮蔽探索 → 半影の推定 → 可変半径の PCF という3段階', diff: '原典は探索36点・PCF 64点で、面光源の式。本作は平行光用の比例式で、6点＋12点に減らし、乱数の回転と TAA で補う', ok: true }],
    limits: ['6点の探索は、細い槍の柄を見落とすことがある。見落とした画素は日なたになり、TAA で薄い影になる。', '半影の上限は16テクセル。段0のテクセルは細かいので、長い影では上限に当たり、段の境で幅がわずかに変わる。', 'NEAREST の深度を手で比較していて、ハードウェアの比較サンプラー（1参照で2×2）は使っていない。同じテクスチャを生の深度としても読むため。'],
  }, {
    id: '5-4', title: 'コンタクトシャドウ',
    question: 'シャドウマップに写らない細い隙間を、どう地面につなぐか', answer: 'G-buffer の深度を太陽へ向けて最大12歩進み、画面に見えている形だけで足もとを補う',
    scene: { ...S0, at: KU, cam: [-112, 3.6, 46], look: [-92, .2, 32], fov: 38 },
    beats: [
      B({ sec: 6, lead: '足が地面に着いて見えるのは、数cmの影のおかげ', text: 'シャドウマップはバイアスの分だけ影が物から離れる。足の裏、柵の根もと、刈り株のような接地の影が、いちばん先に失われる。', cam: [-109, 3.2, 44], look: [-91, .2, 31] }),
      B({ sec: 9, lead: '左は無し、右は有り', text: '同じフレームのまま、コンタクトシャドウだけを切り替えている。刈り株の一本ずつ、柵の竹の重なり、鎧の草摺の下が締まる。', cam: [-107, 2.9, 42.6], look: [-90, .2, 30], draw: 'v5wipe:無し|有り' }, (k) => ({ contact: 0, inv: 1, split: .5 + .2 * Math.sin(k * 7) })),
      B({ sec: 7, lead: '効いている画素だけを、橙で塗る', text: '900m より近い画素で、シャドウマップが日なたと判定した所にだけ計算する。すでに影の中なら調べない。木の葉には効きを35%に弱める。', cam: [-108, 3.4, 44.5], look: [-90, .2, 30], draw: 'v5contact' }, (k) => ({ dbg: 4, split: 1 - ss(.02, .35, k) })),
      B({ sec: 12, lead: '一点から太陽へ、画面の深度を歩く', text: '横軸は太陽へ進んだ距離、白線の上は「画面の表面より奥」。光線が表面の裏へ入り、橙の帯（厚みの仮定は長さの45%）に収まれば遮られたとみなす。帯より奥なら、手前の別の物として通す。', cam: [-106, 2.9, 42.6], look: [-90, .2, 30], draw: 'v5ray', note: 'マウスを動かすと、調べる画素が変わります' }, (k) => ({ ins: { kind: 2, a: E.Q.contact || 12, k: ss(.05, .55, k), uv: [mix(.60, .74, osc(k, 0, 1)), .66] } })),
      B({ sec: 8, lead: '見えていない物は、影を落とせない', text: '頼るのは画面の深度だけなので、画面の外や手前の物の裏は分からない。光線の長さは距離の2.8%（25cm〜14m）に抑え、遠いほど影を薄くして、途切れる所を目立たせない。', cam: [-112, 5, 48], look: [-86, .6, 26], knobs: ['v5contact'] }),
    ],
    numbers: [['歩数（軽量／高／最高／極）', '0 / 8 / 12 / 20', 'engine.js PRESETS_Q contact'], ['光線の長さ', '距離 × 0.028（0.25〜14m）', 'engine.js contact'], ['仮定する厚み', '光線の長さの 45%', 'engine.js contact'], ['深度の余裕', '距離 × 0.0006 + 0.01m', 'engine.js contact'], ['計算する範囲', '900m 未満、かつシャドウマップで日なたの画素', 'engine.js LIGHT_FS'], ['影の濃さ', '近い遮蔽で 0、光線の終わりで 0.5', '1 − sat(1.4 − 0.9 t)']],
    code: { file: 'engine.js', title: '画面の深度を太陽へ進む（contact）', text: `float len=clamp(dist*.028,.25,14.);
for(int i=0;i<CONTACT;i++){ float t=len*(float(i)+rnd+.15)/float(CONTACT);
  vec4 c=uVP*vec4(P+L*t,1.); vec3 q=c.xyz/c.w*.5+.5; …
  float lz=length(worldPos(q.xy,d)-uCam), lq=length(P+L*t-uCam);
  if(lq>lz+dist*.0006+.01&&lq<lz+len*.45) return 1.-sat(1.4-t/len*.9); }`, note: '歩幅は世界座標で等間隔。開始位置は画素ごとの乱数 rnd でずらし、TAA が縞を消す。' },
    refs: [{ title: 'Inside Bend: Screen Space Shadows', who: 'Bend Studio', where: 'SIGGRAPH 2023 の紹介記事', url: 'https://www.bendstudio.com/blog/inside-bend-screen-space-shadows', same: '深度バッファを太陽へ向けて進み、シャドウマップで拾えない細部を補う考え方', diff: '紹介記事だけを確認。実装の細部は本体を読めていないので比べていない', ok: false }],
    limits: ['厚みは仮定なので、槍の柄のような細い物の裏に、実際より太い影が出ることがある。', '画面の端では光線が外へ出て途切れる。', '最高画質で1画素あたり最大12回の行列計算と深度参照。階層深度は使わず、歩数で割り切っている。'],
  }, {
    id: '5-5', title: '遠景の兵の影：点スプライトで描く',
    question: '1人が1テクセルより小さい遠景で、17万人の影をどう落とすか', answer: '形を描き直すのをやめ、1人を1点にして、伸びた影の形を真上から見た1枚の絵へ直接描く',
    scene: { ...S0, at: UK, cam: [260, 230, 220], look: [-60, 0, -40], fov: 42 },
    beats: [
      B({ sec: 7, lead: '空から見ても、一人ずつ影がある', text: '高さ約230m。この距離では段1のテクセルでも人の幅を超え、シャドウマップに兵の形は残らない。それでも足もとには影がある。', cam: [230, 200, 190], look: [-60, 0, -40] }),
      B({ sec: 9, lead: '無いと、兵が地面から浮く', text: '左は CSM だけ、右は点スプライトの影を足した画。影が消えると隊列が模様に見え、立っている向きも読めない。CSM だけの頃は、この欠けがいちばん目立つ弱点だった。', cam: [180, 150, 150], look: [-60, 0, -40], draw: 'v5wipe:CSM だけ|点の影を足す' }, (k) => ({ crowd: 0, inv: 1, split: .5 + .2 * Math.sin(k * 7) })),
      B({ sec: 10, lead: '上から見た1枚に、一人一点で描く', text: '「影をポイントスプライト的に描けないか」という提案から生まれた方式。姿勢テクスチャの位置を頂点シェーダーで読み、GL_POINTS で 4096² の R8 へ描く。メッシュもカリングも要らず、描画命令は1回。', big: [() => U.uCs.value.z ? fm(U.uCs.value.z / 4096) : '—', '影の絵の1テクセル'], cam: [170, 170, 150], look: [-60, 0, -40], draw: 'v5crowd' }, (k) => ({ view: 4, va: ss(.03, .25, k) * .96, top: 130, ins: { kind: 4, a: 46, uv: [.52, .50] } })),
      B({ sec: 11, lead: '点の中に、伸びた影の形を描く', text: '点の四角（水色）の中で、足もとから太陽と反対へ伸びるカプセルを距離関数で塗る。長さは背丈 ÷ tan(太陽の高度)で最大13m。人・騎馬・旗持ちで背丈と太さを変え、先へ行くほど62%まで薄くする。', cam: [120, 110, 100], look: [-60, 0, -40], draw: ['v5crowd', 'v5caps', 'v5hour'] }, (k) => ({ ins: { kind: 4, a: 26, uv: [.52, .50] }, sun: osc(k, 9, 7.6), lock: 0 })),
      B({ sec: 8, lead: '重なりは足さずに、溶かす', text: '合成は dst + src × (1 − dst)。何人重なっても1を超えず、密集した隊の足もとが真っ黒につぶれない。直接光を最大82%、環境光を最大34%落とす。地面から2.4m より上には掛けない。', cam: [150, 120, 40], look: [-60, 0, -40], draw: 'v5crowdw' }, (k) => ({ dbg: 5, split: 1 - ss(.02, .35, k) })),
      B({ sec: 11, lead: '近づけば、本物の影へ引き継ぐ', text: 'シャドウマップの1テクセルが1mから45cmへ細かくなる間に、点の影は消えていく。二重の影も切り替わりの瞬間も出ない。段1が40cmより細かければ、点を描くこと自体をやめる。', cam: [40, 13, 30], look: [-30, 1, -10], knobs: ['v5crowd'], draw: 'v5tx' }),
    ],
    numbers: [['影の絵', '4096²、R8、512〜8,192m 四方（√2 刻み、テクセルに固定）', 'troops.js csRT / T.crowd'], ['点の影が消える所', '1テクセル 1.0m → 0.45m', 'engine.js crowdShade'], ['描き始める条件', '段1の1テクセルが 0.40m を超える、太陽の sin 高度 0.02 以上', 'troops.js T.crowd'], ['影の長さ', '背丈 × 1/tan(高度)、最大 13m', 'troops.js csMat'], ['背丈（倍率を掛ける前）', '徒歩 1.75m、旗持ち 3.1m、騎馬 2.5m', 'troops.js csMat'], ['暗くする量', '直接光 −82%、環境光 −34%（最大）', 'engine.js LIGHT_FS'], ['影の点のGPU時間', () => { const g = K.gpu(); return g ? (g.crowd ?? 0).toFixed(2) + ' ms' : null; }, '実測']],
    code: [{ file: 'troops.js', title: '点の大きさと中心を決める（csMat の頂点シェーダー）', text: `float S=uSun.w,H=(h?2.5:t==6?3.1:1.75)*S,l=min(H*uSun.z,13.),
  tx=uCs.z/4096.,r=(h?.62:.40)*S,R=max(r,tx*.9);
vec2 c=a.xz+uSun.xy*l*.5,u=(c-uCs.xy)/uCs.z; …
float w=l+R*2.5;
o1=vec4(l*.5,R,w,min(1.,b.y)*mix(1.,r/R,.7));
gl_PointSize=w/tx; gl_Position=vec4(u*2.,0.,1.);`, note: 'テクセルより細い影は、太さ R を 0.9テクセルで止め、その分だけ濃さを r/R で薄くする。細い物の被覆率を濃さへ移す考え方。' }, { file: 'engine.js', title: '影の絵を読む側（crowdShade）', text: `vec3 s; int c=shCascade(P,s);
float w=(c<0?1.:smoothstep(.45,1.,uShInfo[c].x))*smoothstep(.5,.46,m);
…
return textureLod(tCs,q+.5,0.).r*w*smoothstep(2.4,.7,P.y-g);` }],
    refs: [],
    limits: ['地面の高さだけを見て塗るので、兵の影が隣の兵の体や柵に落ちることはない。', '影の形は斜面の傾きを無視し、平らな地面として伸ばしている。急な斜面では長さが合わない。', '上から見た1枚なので、橋や崖の上下は区別できない。', 'カメラが高いほど絵の範囲を広げるため、テクセルが影の幅を超えると、一人ずつの影は隊の濃さに溶ける。'],
  }, {
    id: '5-6', title: 'AO：ハーフレゾの HBAO 系',
    question: 'SSAO はやっているのか。どの方式で、どこまで正しいのか', answer: 'やっている。ハーフレゾの HBAO 系 SSAO で、2方向 × 6歩 × 両側の24点。GTAO の解析積分はしていない',
    scene: { ...S0, at: KU, cam: [-112, 5.2, 48], look: [-84, .6, 26], fov: 40 },
    beats: [
      B({ sec: 6, variant: AOV, lead: '日陰の中の形は、AO が描いている', text: '直接光の届かない所は空からの光だけになり、そのままでは平らに見える。兵と兵の間、柵の根もと、鎧の重なりに奥行きを出しているのが Ambient Occlusion。', cam: [-108, 4.6, 46], look: [-82, .6, 24] }),
      B({ sec: 8, variant: AOV, lead: '光も色も外して、遮蔽だけを残す', text: 'スクリーン空間の AO（SSAO の一種）。深度と法線だけを入力に、半分の解像度で計算し、TAA で均した結果。黒いほど周りに空が塞がれている。', cam: [-105, 4.2, 44.5], look: [-81, .6, 23], draw: 'v5wipe:完成画|AO だけ' }, (k) => ({ dbg: 3, split: 1 - ss(.02, .45, k) })),
      B({ sec: 12, variant: AOV, lead: '左右へ歩いて、空の開きを測る', text: '小窓は、その画素の法線を上にした断面。水色の点が拾った深度、橙の線が左右の地平線。法線となす角の正弦から約5°のバイアスを引き、距離で弱めた値の最大を取る。水色の扇が、開いている空。', cam: [-102.5, 3.9, 43], look: [-80, .6, 22], draw: 'v5ao', note: 'マウスを動かすと、調べる画素が変わります' }, (k) => ({ ins: { kind: 3, a: E.p.ao.u.uPix.value, k: ss(.05, .5, k), rot: .3, uv: [mix(.56, .72, osc(k, 0, 1)), .60] } })),
      B({ sec: 10, variant: AOV, lead: '1フレームでは、こんなに粗い', text: '左は1フレームだけの結果。方向と歩幅の始まりを、画素とフレームごとに変わる Interleaved Gradient Noise でずらしている。専用のぼかしは持たず、右のように TAA の指数移動平均（最新の重み8.5%）へ任せる。', cam: [-100, 3.7, 41.6], look: [-79, .6, 21], draw: 'v5wipe:1フレームだけ|TAA で均した結果' }, (k) => ({ dbg: 3, raw: .5 + .18 * Math.sin(k * 7) })),
      B({ sec: 13, variant: AOV, lead: '歩数を増やすと、奥の遮蔽まで届く', text: '歩幅は t² で、近くほど細かい。最高画質は6歩。1歩では接した所しか暗くならず、増やすほど鎧の隙間と兵の間が埋まる。左上は実測のGPU時間（全パスの合計）。', cam: [-101, 3.9, 43], look: [-79, .6, 22], sweep: { knob: 'v5aosteps', from: 1, to: 14 }, note: '動かしてみてください' }, () => ({ dbg: 3 })),
      B({ sec: 12, variant: AOV, lead: '注釈は GTAO、中身は HBAO', text: '右は比較のために足した GTAO の式。視線を基準に左右の地平線の角を取り、余弦で重みを付けた弧を解析的に積分する。左の本編は h(2−h) と 2.3乗の経験式で、接地を濃く見せるが、正解の値には合わせていない。', cam: [-99, 3.7, 41.8], look: [-78, .6, 21], draw: 'v5wipe:本編（HBAO 系）|解析積分（GTAO の式）' }, (k) => ({ dbg: 3, gt: 1, aoSplit: .5 + .18 * Math.sin(k * 7) })),
      B({ sec: 7, variant: AOV, lead: '最後は、空の光にだけ掛ける', text: 'ここで作った1枚を、次の章でどの光に掛けるかを決める。', cam: [-108, 5.4, 48], look: [-80, 1, 22], knobs: ['v5ao'] }),
    ],
    numbers: [['方向 × 歩数（軽量／高／最高／極）', '1×3 / 1×5 / 2×6 / 3×8（それぞれ両側）', 'engine.js PRESETS_Q ao, aoSteps'], ['1画素の深度参照（最高）', '24回 + 中心', '2 × 6 × 2'], ['解像度', () => `${E.b.ao.width}×${E.b.ao.height}（画面の縦横 1/2）`, '実行中の値'], ['届く半径', 'max(1.6m, 距離 × 0.014)、画面で 6〜90px', 'engine.js AO_FS'], ['角のバイアス', '正弦で 0.09（約5.2°）', 'engine.js AO_FS'], ['TAA の最新フレームの重み', '0.085（静止時 0.045）', 'engine.js render'], ['AO のGPU時間', () => { const g = K.gpu(); return g ? (g.ao ?? 0).toFixed(2) + ' ms' : null; }, '実測']],
    code: [{ file: 'engine.js', title: '地平線を探して重みに変える（AO_FS）', text: `vec3 D=worldPos(q,dq)-P; float l=length(D);
float c=sat((dot(D,N)/max(l,1e-4)-.09))*sat(1.-l/R*.8);
if(k==0)h0=max(h0,c);else h1=max(h1,c);
…
sum+=1.-(h0*(2.-h0)+h1*(2.-h1))*.5*1.02;
…
o=vec4(vec3(pow(sat(sum/float(SLICES)),2.3)),1.);`, note: '同じ関数で視線ベクトル V も求めているが、どこにも使っていない。GTAO なら地平線の角は V を基準に測るので、ここが方式の違いを示す一番の証拠になる。' }, { file: '参考：GTAO の内側の積分', title: '解析積分（この章の比較で使った式）', text: `// n: 法線をスライス面へ落とした時の V との角、h1,h2: V から測った左右の地平線
a = ¼(−cos(2h1−n) + cos n + 2 h1 sin n)
  + ¼(−cos(2h2−n) + cos n + 2 h2 sin n)
AO = (1/スライス数) Σ |投影した法線| · a` }],
    refs: [{ title: 'Image-Space Horizon-Based Ambient Occlusion', who: 'Louis Bavoil, Miguel Sainz（NVIDIA）', where: 'SIGGRAPH 2008', url: 'https://developer.download.nvidia.com/presentations/2008/SIGGRAPH/HBAO_SIG08b.pdf', same: '画面の方向ごとに深度を歩いて地平線を探し、接平面からの正弦・角のバイアス・距離の減衰で遮蔽を決める。乱数の回転とハーフレゾ', diff: '原典は sin h − sin t を標本ごとに減衰し、15×15 の cross bilateral で均す。本作は減衰後の最大値を h(2−h) に通し、空間のぼかしを持たず TAA だけで均す', ok: true },
      { title: 'Practical Realtime Strategies for Accurate Indirect Occlusion', who: 'Jorge Jimenez ほか（Activision Blizzard ほか）', where: '2016 Technical Memo', url: 'https://www.iryoku.com/downloads/Practical-Realtime-Strategies-for-Accurate-Indirect-Occlusion.pdf', same: '地平線の探索、ハーフレゾ、時間方向の再利用', diff: '原典は視線を基準にした2つの地平線の間を、二値の可視性として解析的に積分し、4×4 の bilateral と6回転の時間方向で96方向にする。本作はそのどちらもしていない', ok: true }],
    limits: ['名前について：engine.js の先頭の注釈は「GTAO」だが、可視性の解析積分はしていないので、この解説では HBAO 系と呼ぶ。', '半分の解像度の結果を、深度を見ないただの線形補間で拡大している。輪郭の1〜2画素に、背景の AO がにじむ。', '1成分しか使わないのに RGBA16F で持っている。R8 で足り、帯域を減らせる。', '画面の外と、手前の物に隠れた面は見えない。カメラが動いて現れたばかりの所は、数フレームざらつく。'],
  }, {
    id: '5-7', title: 'AO をどの光に掛けるか',
    question: 'AO を画面全体に掛けてはいけないのはなぜか', answer: 'AO は空からの光の遮られ方だから。太陽の光は影が決め、AO は環境光の拡散と映り込みだけを削る',
    scene: { ...S0, at: IS, cam: [30, 7, 30], look: [0, 1.6, 0], fov: 40 },
    beats: [
      B({ sec: 6, lead: '一枚の画は、三つの光の足し算', text: '太陽の直接光、空と地面からの環境光、周囲の映り込み。AO が関わるのは後ろの二つだけ。', cam: [24, 5.6, 25], look: [0, 1.6, 0] }),
      B({ sec: 12, lead: '太陽、空、映り込みに分ける', text: '同じフレームから一つの項だけを残している。直接光は影で切れ、環境光はどこにも影が無い代わりに AO で形が付き、映り込みは鎧と馬具にだけ乗る。', cam: [20, 5, 21], look: [0, 1.6, 0], draw: 'v5terms' }, (k) => { const [i] = phase(k, 3); return { dir: i === 0 ? 1 : 0, amb: i === 1 ? 1 : 0, spec: i === 2 ? 1 : 0, fog: 0, term: i }; }),
      B({ sec: 9, lead: '空の光だけに、AO を掛ける', text: '環境光の拡散だけを出した画。左は AO 無し、右は有り。影の中で物の重なりが読めるのは、この掛け算の分。木の葉は隙間から光が抜けるので、効きを6割にしている。', cam: [18, 4.4, 19], look: [0, 1.6, 0], draw: 'v5wipe:環境光（AO 無し）|環境光 × AO' }, (k) => ({ dir: 0, spec: 0, fog: 0, bothTerm: 1, ao: 0, inv: 1, split: .5 + .2 * Math.sin(k * 7) })),
      B({ sec: 9, lead: '日なたに掛けると、すすけて見える', text: '右は、間違えて直接光にも AO を掛けた画。日の当たる面の溝まで黒ずみ、汚れた模型のようになる。太陽が届くかどうかは、シャドウマップとコンタクトシャドウがもう決めている。', cam: [16, 4, 17], look: [0, 1.6, 0], draw: 'v5wipe:本編|直接光にも掛けた場合' }, (k) => ({ aoDir: 1, split: .5 + .2 * Math.sin(k * 7) })),
      B({ sec: 8, lead: '明るい布の溝は、真っ黒にしない', text: '白い幕や旗の溝では、光が何度も跳ね返る。アルベドが高いほど AO を弱める簡単な式を6割混ぜ、溝に面の色を残す。GTAO の3次式ではない、独自の近似式。', cam: [17.5, 4.2, 19], look: [0, 1.6, 0], draw: 'v5wipe:灰色の AO|アルベドで弱める' }, (k) => ({ mb: 0, inv: 1, split: .5 + .2 * Math.sin(k * 7) })),
      B({ sec: 7, lead: '映り込みには、二乗で強く掛ける', text: '鏡面は ao²。溝の奥で空が映り込むと浮いて見えるため、拡散より強く落とす。漆の透明層だけは表面にあるので、効きを4分の3にしている。', cam: [22, 5, 23], look: [0, 1.8, 0], knobs: ['v5ao'] }),
    ],
    numbers: [['環境光の拡散', 'mix(ao, 1 − (1−ao)(1 − 0.7·albedo), 0.6)', 'engine.js LIGHT_FS'], ['環境光の鏡面', 'ao²（水面は 80% を外す）', 'engine.js LIGHT_FS'], ['漆の透明層', 'mix(ao, 1, 0.25)', 'engine.js LIGHT_FS'], ['木の葉', 'mix(ao, 1, 0.40)', 'engine.js LIGHT_FS'], ['直接光・篝火', '掛けない', 'engine.js LIGHT_FS'], ['寄りの補助光', '0.45 + 0.55·ao', 'engine.js LIGHT_FS']],
    code: { file: 'engine.js', title: '拡散と鏡面への掛け方（LIGHT_FS）', text: `vec3 aoc=mix(vec3(ao),1.-(1.-ao)*(1.-alb*.7),.6);
c+=dif*am*aoc;
…
c+=env*eb*mix(ao*ao,1.,water?.8:0.)*(1.-ro*.75);`, note: 'c にはこの行より前に直接光が足されていて、ao は掛かっていない。' },
    refs: [{ title: 'Practical Realtime Strategies for Accurate Indirect Occlusion', who: 'Jorge Jimenez ほか', where: '2016 Technical Memo', url: 'https://www.iryoku.com/downloads/Practical-Realtime-Strategies-for-Accurate-Indirect-Occlusion.pdf', same: 'アルベドに応じて AO を持ち上げ、暗くなりすぎを防ぐ。鏡面には拡散と別の遮蔽を使う', diff: '本作の多重反射は、原典の3次式ではなく独自の式。鏡面も GTSO ではなく ao² の経験則', ok: true }],
    limits: ['ao² は向きを見ない。反射の先が開けていても、溝なら暗くなる。', 'bent normal を持たないので、環境光の向きは遮蔽の影響を受けない。', '篝火の光には影も AO も掛からず、物の裏まで届く。'],
  }, {
    id: '5-8', title: '大気の LUT・篝火・映り込みの地平線',
    question: '空の色、日ざし、地面の照り返しを、どうすれば時刻に合わせて一緒に動かせるか', answer: '太陽の向きから空を1枚の LUT へ計算し、背景・環境光・映り込み・霧のすべてが同じ1枚を引く',
    scene: { ...S0, at: IE, cam: [180, 90, 60], look: [-1500, 0, 0], fov: 50 },
    beats: [
      B({ sec: 14, variant: ['v5light', 'v5sky'], lead: '太陽ひとつで、盆地のすべてが動く', text: '朝7時半から夕方5時前まで。空の色、日ざしの色、山の影の向き、霧の明るさを決めているのは、太陽の向きと霞の濃さだけ。時刻ごとに用意した絵や色の表は無い。', cam: [150, 110, 90], look: [-1500, 40, 0], draw: 'v5hour' }, (k) => ({ sun: mix(7.4, 16.9, ss(.04, .96, k)), lock: 0 })),
      B({ sec: 11, variant: ['v5light', 'v5sky'], lead: '空はすべて、この小さな1枚から来る', text: '横が方位、縦が仰角の 256×192。視線ごとに大気を20歩進み、各歩で太陽まで7歩の光学的深さを測る。仰角は平方根で割り付け、色の変化が急な地平線（白い線）の近くへ行を集める。', cam: [140, 100, 80], look: [-1500, 60, 0], draw: ['v5sky', 'v5hour'] }, (k) => ({ ins: { kind: 5, a: .45 }, sun: osc(k, 9, 7.5), lock: 0 })),
      B({ sec: 14, variant: ['v5light', 'v5sky'], lead: '散乱の項を、ひとつずつ足す', text: '項を一つずつ足す。Rayleigh が空の青、Mie が太陽の周りの白いにじみ、オゾンの吸収が天頂の青を深くし、最後に多重散乱の近似が暗部を持ち上げる。多重散乱は LUT ではなく、経験的な加算。', cam: [130, 95, 70], look: [-1500, 90, 0], draw: ['v5sky', 'v5skyterms'] }, (k) => { const [i] = phase(k, 4); return { R: 1, M: i > 0 ? 1 : 0, O: i > 1 ? 1 : 0, MS: i > 2 ? 1 : 0, term: i, ins: { kind: 5, a: .45 }, sun: 8.3, lock: 1 }; }),
      B({ sec: 9, variant: ['v5light', 'v5sky'], at: KU, ease: 'cut', cam: [-104, 4.2, 45], look: [-80, .8, 24], fov: 40, lead: '全部を鏡にすると、映っている世界が見える', text: '映り込みは、反射の向きから3層を解析的に引く。上は空の LUT、中ほどは山と人の帯、下は日の当たった地面。画面の反射（SSR）も反射プローブも無い。粗い面ほど境をぼかす。', sweep: { knob: 'v5rough', from: .04, to: .9 }, draw: 'v5env' }, () => ({ dbg: 6, fog: 0 })),
      B({ sec: 9, variant: ['v5light', 'v5sky'], at: IS, ease: 'cut', cam: [15, 2.6, -11], look: [3, 1.6, -3], fov: 40, lead: '篝火は、近い12灯だけが照らす', text: '本陣の篝火からカメラに近い12灯を選び、画素ごとに足す。1/(1 + 0.35 r²) で弱め、30m で切る。影は落とさない。朝と夕に強く、昼は消えていく。', draw: 'v5fire' }, (k) => ({ sun: 7.45, fire: osc(k, 0, 1.0), lock: 1 })),
      B({ sec: 10, variant: ['v5light', 'v5sky'], at: IE, ease: 'cut', cam: [150, 110, 90], look: [-1500, 60, 0], fov: 50, lead: 'そして、日が沈む', text: '太陽の高度は3°で止めてある。それより低いと影が段の箱を突き抜け、空の近似も夜までは持たないため。', knobs: ['v5sun'], draw: 'v5hour' }, (k) => ({ sun: mix(15.2, 16.95, ss(0, .8, k)), lock: 0 })),
    ],
    numbers: [['空の LUT', '256×192、RGBA16F', 'engine.js this.sky'], ['積分の歩数', '視線 20、太陽方向 7', 'engine.js SKY_FS'], ['更新', '太陽の向き（小数3桁）か霞（2桁）が変わった時だけ', 'engine.js updateSky'], ['仰角の割り付け', 'v = 0.5 ± 0.5√|仰角/90°|', 'engine.js skyUV'], ['Rayleigh の散乱係数', '5.8 / 13.5 / 33.1 ×10⁻³ /km、スケールハイト 8km', 'engine.js SKY_FS'], ['Mie', '消散 4.4×10⁻³ × 霞 /km、スケールハイト 1.2km、g = 0.55', 'engine.js SKY_FS'], ['環境光', 'LUT を4方向だけ引いて平均', 'engine.js skyAmb'], ['篝火', () => `同時 12灯（全体 ${W.fires?.length ?? 0} 基から選ぶ）、到達 30m`, 'world.js W.update'], ['太陽の高度', 'max(3°, 42° − 7.5° × |時刻 − 11.8|)', 'main.js updateEnvironment']],
    code: [{ file: 'engine.js', title: '仰角の割り付け（skyUV）', text: `vec2 skyUV(vec3 d){float e=asin(clamp(d.y,-1.,1.))/(PI*.5);
  return vec2(atan(d.x,d.z)/(2.*PI)+.5,.5+.5*sign(e)*sqrt(abs(e)));}` }, { file: 'engine.js', title: '映り込みの3層（envAt）', text: `float w=.05+.75*ro;
vec3 low=mix(hz,gr,smoothstep(.02,-.14-ro*.4,R.y));
return mix(low,s,smoothstep(.10-w,.10+w,R.y));`, note: 'hz は山と人の帯の色、gr は日の当たる地面の色。どちらも太陽と環境光から毎回求めるので、時刻に合わせて勝手に変わる。日の色は、JavaScript 側で同じ大気の透過率を24歩で積分している。' }],
    refs: [{ title: 'Physically Based and Scalable Atmospheres in Unreal Engine（講義スライド）', who: 'Sébastien Hillaire（Epic Games）', where: 'SIGGRAPH 2020 Physically Based Shading Course', url: 'https://blog.selfshadow.com/publications/s2020-shading-course/hillaire/s2020_pbs_hillaire_slides.pdf', same: '遠い空を方位×仰角の LUT に置き、地平線の細部を残すため仰角を非線形に割り付ける', diff: '透過率・多重散乱・空気遠近の LUT を持たない。多重散乱は経験的な加算で、空気遠近は巻6の体積霧が受け持つ', ok: true }],
    limits: ['LUT は地上150m の1点から見た空。カメラの高さが変わっても空は変わらない。', '空の色は太陽を挟んで方位に対称だが、LUT は全方位を持っている。片側だけなら半分で済む。', '映り込みに実際の兵や旗は映らない。漆や水面でも、映るのは空と地平の帯だけ。', '多重散乱の係数は、画を見て合わせた値。'],
  }],

  setup(kit) {
    K = kit; G = kit.g; E = G.eng; W = G.world; T3 = kit.T3; for (const n in V) V[n].value = new T3.Vector4();
    const pick = (...n) => ({ uniforms: Object.fromEntries(n.map((x) => [x, V[x]])) });
    kit.variant('v5light', 'light', LIGHT_EDIT, { uniforms: { ...pick('v5A', 'v5B', 'v5C', 'v5D', 'v5F', 'v5S').uniforms, v5E: TEX.v5E } });
    kit.variant('v5ao', 'ao', AO_EDIT, pick('v5K', 'v5L')); kit.variant('v5taa', 'taa', TAA_EDIT, pick('v5T')); kit.variant('v5sky', 'sky', SKY_EDIT, pick('v5H'));
    over = new Pass('//KAI:巻5 重ねる画\n' + OVER_FS, { ...TEX, oA: V.oA, oB: V.oB, oG: V.oG, oI: V.oI, oQ: V.oQ, oP: V.oP, oT: V.oT }); Object.assign(over.mat, { transparent: true, blending: T3.CustomBlending, blendEquation: T3.AddEquation, blendSrc: T3.OneFactor, blendDst: T3.OneMinusSrcAlphaFactor });
    held = new Pass('uniform sampler2D tCol; void main(){ o=textureLod(tCol,vec2(.5),0.); }', { tCol: { value: null } });
    E.r.compileAsync(over.scene, new T3.Camera()).then(() => { over.ok = true; }, () => { over.ok = true; });
    P = { ...base() }; push(); P = null;

    // ツマミ：触った値は、そのビートの間だけ上書きする
    const kn = (n, key, o) => kit.knob(n, { ...o, get: () => { const v = P?.[key] ?? base()[key]; return o.bool ? !!v : v ?? o.min; }, set: (v) => { if (!P) return; OV[key] = o.bool ? (v ? 1 : 0) : v; if (key === 'aoSteps') OV.aoSteps = Math.round(v); Object.assign(P, OV); push(); } });
    kn('v5taps', 'taps', { label: 'PCF の点数', min: 1, max: 32, step: 1, unit: '点' }); kn('v5aosteps', 'aoSteps', { label: 'AO の歩数', min: 1, max: 16, step: 1, unit: '歩' });
    kn('v5snap', 'snap', { label: 'テクセルスナップ', bool: true }); kn('v5contact', 'contact', { label: 'コンタクトシャドウ', bool: true }); kn('v5crowd', 'crowd', { label: '点スプライトの影', bool: true }); kn('v5ao', 'ao', { label: 'AO', bool: true });
    kn('v5rough', 'rough', { label: 'roughness', min: .04, max: .9, step: .02 }); kn('v5sun', 'sun', { label: '太陽の時刻', min: 7.3, max: 17, step: .05, fmt: (h) => `${Math.floor(h)}時${String(Math.floor(h % 1 * 60 + .01)).padStart(2, '0')}分` });

    const D = (n, f) => kit.draw(n, (g, now, dt) => { if (active && P) f(g, now, kit.beat.k); });
    for (const c of this?.chapters ?? []) for (const b of c.beats) for (const n of [].concat(b.draw ?? [])) if (n.startsWith('v5wipe:')) { const [a, z] = n.slice(7).split('|'); D(n, (g) => both(g, a, z)); }
    D('v5legend', (g) => legend(g, 'いまの4段（実行中の値）')); D('v5boxes', (g, now, k) => boxes(g, P.bx ? 1 : k));
    D('v5snap', (g) => { const s = K.safe; txt(g, P.snap ? 'スナップ あり：線が地面に止まる' : 'スナップ なし：線が地面を滑る', s.x, s.y + px(14), { bg: true, b: 1, c: P.snap ? CY : OR, s: 16 }); txt(g, `線の間隔 = 段2の1テクセル ${fm(info(2).tx)}`, s.x, s.y + px(46), { bg: true, s: 13, mono: 1 }); });
    D('v5maps', (g) => { const [x, y, w] = insFrame(g, `シャドウマップの実物（${E.Q.shadow}² × 4）`); for (let c = 0; c < 4; c++) txt(g, `段${c}  ${fm(info(c).R * 2)}四方`, x + w / 4 * c + px(6), y + rect(6)[3] + px(16), { s: 12, c: CAS[c], b: 1, bg: true }); });
    D('v5seq', (g) => sequencer(g)); D('v5tri', (g) => triBars(g)); D('v5hour', (g) => hourBar(g));
    D('v5pcss', (g) => { const r = insFrame(g, 'シャドウマップの中身（36テクセル四方）'); if (!r) return; const [x, y, w, h] = r; txt(g, '水色の円：遮蔽探索 6点', x, y + h + px(16), { s: 13, c: CY, bg: true }); if (P.ins.k > .5) txt(g, `橙の円：PCF ${Math.round(P.ins.a)}点の半径`, x, y + h + px(42), { s: 13, c: OR, bg: true }); });
    D('v5heat', (g) => { const s = K.safe, x = s.x, y = s.y + px(12), w = px(240), q = g.createLinearGradient(x, 0, x + w, 0); q.addColorStop(0, '#3f95d0'); q.addColorStop(1, '#ff9a40'); plate(g, x - px(8), y - px(14), w + px(16), px(62)); txt(g, '半影の半径', x, y, { s: 13 }); g.fillStyle = q; g.fillRect(x, y + px(14), w, px(8)); txt(g, '1 cm', x, y + px(34), { s: 12, mono: 1 }); txt(g, '1.3 m', x + w, y + px(34), { s: 12, mono: 1, al: 'right' }); both(g, '完成画', '半影の幅'); });
    D('v5contact', (g) => both(g, '完成画', '橙：コンタクトシャドウの画素'));
    D('v5ray', (g) => { const r = insFrame(g, '太陽へ向かう光線の断面'); if (!r) return; const [x, y, w, h] = r; txt(g, '画面の表面より奥', x + px(8), y + px(16), { s: 12, c: DIM }); txt(g, '手前（空中）', x + px(8), y + h - px(14), { s: 12, c: DIM }); txt(g, '太陽へ →', x + w - px(8), y + h - px(14), { s: 12, al: 'right', c: OR }); txt(g, '橙の帯：遮られたとみなす範囲', x, y + h + px(16), { s: 13, c: OR, bg: true }); });
    D('v5crowd', (g) => { const r = insFrame(g, `影の絵の拡大（${P.ins.a}m 四方）`); void r; }); D('v5caps', (g, now, k) => capsules(g, Math.min(1, k * 4)));
    D('v5crowdw', (g) => both(g, '完成画', '橙：点の影が掛かる強さ'));
    D('v5tx', (g) => { const s = K.safe, t = info(1).tx, a = clamp((t - .45) / .55), x = s.x, y = s.y + px(14); plate(g, x - px(8), y - px(16), px(330), px(66)); txt(g, `段1の1テクセル ${fm(t)}`, x, y, { s: 14, mono: 1, c: OR }); g.fillStyle = 'rgba(255,255,255,.12)'; g.fillRect(x, y + px(16), px(300), px(8)); g.fillStyle = OR; g.fillRect(x, y + px(16), px(300) * a * a * (3 - 2 * a), px(8)); txt(g, '点の影の重み', x, y + px(36), { s: 12, c: DIM }); });
    D('v5ao', (g) => { const r = insFrame(g, '法線を上にした断面（方向は2本のうち1本）'); if (!r) return; const [x, y, w, h] = r, m = aim(), R = px(1), a = P.ins.rot, L = Math.min(innerWidth, innerHeight) * .05; void R; g.strokeStyle = OR; g.lineWidth = px(2.5); g.beginPath(); g.moveTo(m[0] * innerWidth - Math.cos(a) * L, m[1] * innerHeight + Math.sin(a) * L); g.lineTo(m[0] * innerWidth + Math.cos(a) * L, m[1] * innerHeight - Math.sin(a) * L); g.stroke(); txt(g, '水色の扇：開いている空　橙の扇：塞がれた向き', x, y + h + px(16), { s: 13, bg: true }); txt(g, '法線', x + w / 2 + px(8), y + px(14), { s: 12, c: DIM }); });
    D('v5terms', (g) => { const n = ['太陽の直接光（AO は掛けない）', '空と地面の環境光（× AO）', '周囲の映り込み（× AO²）'], s = K.safe; n.forEach((t, i) => txt(g, `${i + 1}  ${t}`, s.x + px(8), s.y + px(14 + i * 30), { bg: true, b: P.term === i, c: P.term === i ? OR : DIM, s: P.term === i ? 17 : 14 })); });
    D('v5skyterms', (g) => { const n = ['Rayleigh 散乱', '＋ Mie 散乱', '＋ オゾンの吸収', '＋ 多重散乱の近似'], [x, y, w, h] = rect(5); void w; n.forEach((t, i) => txt(g, t, x + px(8), y + h + px(20 + i * 28), { bg: true, b: P.term === i, c: i <= P.term ? (P.term === i ? OR : INK) : GY, s: 14 })); });
    D('v5sky', (g) => { const r = insFrame(g, '空の LUT の実物 256×192'); if (!r) return; const [x, y, w, h] = r; txt(g, '天頂', x + px(6), y + px(12), { s: 12 }); txt(g, '地平線', x + px(6), y + h * .5 - px(10), { s: 12 }); txt(g, '方位 360°', x + w - px(6), y + h - px(12), { s: 12, al: 'right' }); });
    D('v5env', (g) => { const s = K.safe; [['空の LUT', '#8db4e0'], ['山と人の帯', '#8a8c78'], ['日の当たる地面', '#b79a55']].forEach(([t, c], i) => { txt(g, t, s.x + s.w - px(170), s.y + px(14 + i * 28), { bg: true, c, b: 1 }); }); });
    D('v5fire', (g) => { for (const f of U.uFire.value) { if (!(f.w > 0)) break; const p = proj(f.x, f.y, f.z); if (!p.on || p.x < 0 || p.x > innerWidth || p.y < 0 || p.y > innerHeight) continue; g.strokeStyle = OR; g.lineWidth = px(2); g.beginPath(); g.arc(p.x, p.y, px(16), 0, 7); g.stroke(); } });
    for (const c of ['5-1', '5-2', '5-3', '5-4', '5-5', '5-6', '5-7', '5-8']) { kit.on('enter:' + c, enter); kit.on('leave:' + c, leave); }
  },
};

