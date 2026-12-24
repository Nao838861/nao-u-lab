// CG技術解説 巻4「地形と植生」
// 画の分解は、地形・草・木のマテリアルの写しを作り、章のあいだだけ差し替えて行う。章を出ると必ず元のマテリアルへ戻す。
import * as THREE from 'three';
import { Pass, rt, U, GLSL } from '../engine.js';

const C = { cy: '#59d3ee', or: '#ff9a3c', gy: '#9aa3a8', lod: ['#ff5a48', '#58d668', '#5a94ff', '#ffdc4a'] };
const cl = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), ss = (a, b, x) => { x = cl((x - a) / (b - a)); return x * x * (3 - 2 * x); }, mix = (a, b, t) => a + (b - a) * t;
const FAR = 1e6, NOFR = [0, 0, -FAR, 1];

// ───────── マテリアルの差し替え ─────────
const FRONTGLSL = `float frontK(vec2 p,vec4 f){ float q=length(p-f.xy); return smoothstep(f.z,f.z-f.w,q); }\n`;
const T_DECL = `uniform int uVA,uVB; uniform vec4 uFr,uFrD; vec3 ramp4(float k){ int i=int(mod(k+.5,4.)); return i==0?vec3(.86,.10,.06):i==1?vec3(.08,.62,.12):i==2?vec3(.07,.24,.90):vec3(.92,.68,.05); }
  float isoL(float v,float st,float fw){ return 1.-smoothstep(.7,1.7,abs(fract(v/st+.5)-.5)*st/max(fw,1e-5)); }
  float bakeL(vec2 uv,sampler2D t,bool lev){ vec2 S=vec2(textureSize(t,0)),q=uv*S-.5,i=floor(q),f=q-i; float r=0.; for(int k=0;k<4;k++){ vec2 g=vec2(k&1,k>>1); vec3 s=texelFetch(t,ivec2(i+g),0).rgb; float d; if(lev){ vec3 v=abs(s*16.-8.); d=min(min(v.r,v.g),v.b)-1.; } else d=s.r*24.-12.; r+=clamp(.5-d/2.6,0.,1.)*((k&1)==1?f.x:1.-f.x)*((k>>1)==1?f.y:1.-f.y); } return r; }
  uniform vec3 uCam;`;
const T_VIEW = `
    if(vw>0||fEdge>0.){ vec3 G=vec3(.17,.175,.18),A=alb; float lum=dot(alb,vec3(.3,.6,.1)); bool plain=true;
      float fy=fwidth(wPos.y),fl=max(fwidth(min(min(LV.r,LV.g),LV.b)),1e-4),fwz=max(fwidth(ws),1e-4),dl=out_?8.:min(min(LV.r,LV.g),LV.b);
      if(vw==1){ A=mix(vec3(.30,.31,.32),vec3(.16,.55,.70),.75*isoL(wPos.y,10.,fy)*smoothstep(4.,1.5,fy)); }
      else if(vw==2) A=cMap*1.18;
      else if(vw==3) A=cov.r<.05?vec3(.03,.20,.75):mix(G*.8,vec3(.95,.46,.05),smoothstep(.17,1.,cov.r)*.95+.03);
      else if(vw==4){ float an=cov.g*2.2-1.,y=-0.; mat2 m4=mat2(cos(an),-sin(an),sin(an),cos(an)); y=(m4*p).y; float st=isoL(y,5.,max(fwidth(y),fp*.8)); vec3 h=.5+.5*cos(6.2832*(cov.g+vec3(0.,.33,.67))); A=cov.r>.20?mix(h*.30,h*1.0+.05,st):mix(G*.7,vec3(.04,.62,.10),cov.g); }
      else if(vw==5){ float d=cov.b*14.-4.; A=mix(vec3(.95,.42,.04),mix(vec3(.05,.55,.72),G*.6,sat(d/10.)),step(0.,d)); A*=1.-.55*isoL(d,2.,max(fwidth(d),1e-4)); }
      else if(vw==6){ A=mix(vec3(.05,.50,.68),G*.55,sat(dl/8.)); A*=1.-.45*isoL(dl,1.,fl)*step(dl,7.5); A=mix(A,vec3(1.,.42,.03),1.-smoothstep(1.-fl,1.+fl,dl)); }
      else if(vw==17){ vec3 l=1.-smoothstep(vec3(.8),vec3(1.3),LV); A=G*.6+vec3(.9,.06,.03)*l.r+vec3(.04,.72,.10)*l.g+vec3(.06,.22,.95)*l.b; }
      else if(vw==7){ A=ws<0.?mix(vec3(.05,.50,.80),vec3(.01,.06,.30),sat(-ws/5.)):mix(vec3(.55,.42,.20),G*.55,sat(ws/11.5)); A*=1.-.45*isoL(ws,1.,fwz)*step(abs(ws),11.); A=mix(A,vec3(1.,.42,.03),1.-smoothstep(fwz,2.5*fwz,abs(ws))); }
      else if(vw==8){ float o1=max(log2(max(gmF,.02)*330./17.),-1.),k0=floor(o1),f0=smoothstep(.15,.85,o1-k0); A=mix(ramp4(k0+1.),ramp4(k0+2.),f0)*(.20+3.2*lum); }
      else if(vw==12){ A=G+vec3(.02,.55,.75)*tr.x+vec3(.95,.25,.0)*tr.y; }
      else if(vw==13){ A=mix(G,vec3(.03,.16,.42),sat(wet*.9)); A=mix(A,vec3(.05,.62,.90),pud); }
      else if(vw==14){ float a0=bakeL(uv,tLevee,true),a1=bakeL(uv,tWater,false); A=mix(mix(cMap,vec3(.045,.080,.028),a0),vec3(.02,.05,.06),a1)*1.18; vec2 tg=abs(fract(uv*vec2(textureSize(tLevee,0)))-.5); float gx=max(tg.x,tg.y); A*=1.-.22*smoothstep(.5-1.2*fp/2.6,.5,gx)*smoothstep(.5,.15,fp); }
      else if(vw==15){ A=mix(cMap,vec3(.045,.080,.028),1.-smoothstep(1.-fl,1.+fl,dl)); A=mix(A,vec3(.02,.05,.06),1.-smoothstep(-fwz,fwz,ws))*1.18; }
      else if(vw==16){ vec2 cr=textureLod(tClear,p/uDemInfo.zw+.5,0.).rg; A=mix(lum*vec3(1.5),vec3(.95,.40,.04),cr.r*.85); A=mix(A,vec3(.05,.62,.85),cr.g); }
      else if(vw==18) A=sA*1.18;
      else plain=false;
      if(vw==19){ float y=(mat2(ca,-sa,sa,ca)*p).y,L=isoL(y-.3,.6,max(fwidth(y),.002)); alb=mix(alb,vec3(.05,.75,.95),L*step(.2,cov.r)*(1.-body)*(1.-smoothstep(25.,60.,dist))); }
      if(plain){ alb=A; if(vw!=14&&vw!=15) N=normalize(mix(N0,vec3(0,1,0),.35)); else N=N0; rough=.9; metal=0.; if(vw!=1&&vw!=2&&vw!=14&&vw!=15&&vw!=18) fEm=.35; }
      alb=mix(alb,vec3(1.,.50,.10),fEdge*.9); fEm=max(fEm,fEdge*3.); }
`;
const TERR_FSP = [
  ['uniform float uTime,uWet; uniform vec3 uCam;', 'uniform float uTime,uWet; ' + T_DECL],
  ['float grow=smoothstep(.17,.24,cov.r)', 'vec3 cMap=base,N0=N; float fq=uFrD.w>.5?dot(p-uFr.xy,uFrD.xy):length(p-uFr.xy),fEdge=1.-smoothstep(0.,1.,abs(fq-uFr.z)/max(uFr.w,fp*2.5)),fEm=0.; int vw=fq<uFr.z?uVB:uVA; float grow=smoothstep(.17,.24,cov.r)'],
  ['float nearW=1.-smoothstep(260.,700.,dist)', 'float nearW=(vw==10?0.:1.)*(1.-smoothstep(260.,700.,dist))'],
  ['float oW=smoothstep(45.,130.,dist)*', 'float oW=((vw==9||vw==10)?0.:1.)*smoothstep(45.,130.,dist)*'],
  ['vec3 LV=abs(texture(tLevee,uv).rgb*16.-8.);', 'vec3 sA=alb; vec3 LV=abs(texture(tLevee,uv).rgb*16.-8.);'],
  ['alb*=1.18; gbuf(alb,N,rough,metal,wood*.15+mead*.12,0.);', 'alb*=1.18; ' + T_VIEW + ' gbuf(alb,N,rough,metal,wood*.15+mead*.12,fEm);'],
];
const GRASS_VSP = [
  ['uniform vec4 uG;', 'uniform vec4 uG,uFrG; uniform int uGV; uniform vec3 uLayC; uniform float uSnap; ' + FRONTGLSL],
  ['hh*=edge*near;', 'hh*=edge*near*(uFrG.z>9e5?1.:frontK(p,uFrG));'],
  ['*q,.85); tint=', '*q,.85*uSnap); tint='],
  ['emit(W0,W0);', 'if(uGV==1) gc=uLayC*(.25+.9*t); else if(uGV==2) gc=(fld>.5&&!lev?vec3(1.,.42,.05):lev?vec3(.10,.17,.10):vec3(.13))*(.3+.8*t); emit(W0,W0);'],
];
const TREE_DECL = 'in float iid; uniform vec4 uFrT; uniform int uTV; ' + FRONTGLSL + `
  float trG(vec2 p,float id){ if(uFrT.z>9e5) return 1.; float h=fract(id*.61803),q=(uFrT.z-length(p-uFrT.xy))/uFrT.w-h*.8; q=clamp(q,0.,1.); return q<=0.?0.:1.-pow(2.,-9.*q)*cos(q*9.4); }
  vec3 kindC(float k){ return k<.5?vec3(.03,.42,.30):k<1.5?vec3(.05,.45,.80):k<2.5?vec3(.75,.42,.04):vec3(.80,.10,.05); }
`;
const TREE_VSP = [
  ['in float iid;', TREE_DECL], ['vec3 P=position;', 'a.w*=trG(a.xz,iid); vec3 P=position;'],
  ['tw=w; emit(w,w);', 'tw=w; if(uTV==1) tc=vec3(.80,.06,.03); else if(uTV==2) tc=kindC(b.w); emit(w,w);'],
];
const IMP_VSP = [
  ['in float iid;', 'uniform vec3 uVC; ' + TREE_DECL], ['float c=cos(b.x),s=sin(b.x); vec3 ctr=', 'a.w*=trG(a.xz,iid); float c=cos(b.x),s=sin(b.x); vec3 ctr='],
  ['vec3 d=normalize(uCam-ctr);', 'vec3 d=normalize(uVC-ctr);'],
  ['itc*=itc;', 'itc*=itc; if(uTV==1) itc=vec3(.05,.55,.08); else if(uTV==2) itc=kindC(b.w); else if(uTV==3) itc=.06+.6*pow(.5+.5*cos(6.2832*(ai/16.+vec3(0.,.33,.67))),vec3(2.))*(.35+.22*ei);'],
];
const IMP_FSP = [['in vec2 iuv;', 'uniform int uTV; in vec2 iuv;'],
  ['if(impCut(A.a,lod)) discard; float k=1./max', 'if(uTV==4&&(any(lessThan(iuv,vec2(.045,.02)))||any(greaterThan(iuv,vec2(.955,.98))))){ impDepth(0.); gbuf(vec3(1.,.45,.08),vec3(0.,1.,0.),.9,0.,0.,1.2); return; } if(impCut(A.a,lod)) discard; float k=1./max']];

const X = { // 差し替えたマテリアルの値
  uVA: { value: 0 }, uVB: { value: 0 }, uFr: { value: new THREE.Vector4() }, uFrD: { value: new THREE.Vector4() }, uWet: { value: 1 },
  uFrG: { value: new THREE.Vector4(0, 0, FAR, 1) }, uGV: { value: 0 }, uSnap: { value: 1 }, uFrT: { value: new THREE.Vector4(0, 0, FAR, 1) }, uTV: { value: 0 }, uVC: { value: U.uCam.value },
};
const patch = (s, list, tag) => { for (const [a, b] of list) { if (!s.includes(a)) throw new Error(`巻4 ${tag}: 置き換える文が無い: ${a.slice(0, 70)}`); s = s.replace(a, () => b); } return s; };
const copyMat = (m, vs, fs, extra, tag) => {
  const mk = (o, f) => new o.constructor({ glslVersion: o.glslVersion, side: o.side, defines: { ...o.defines }, uniforms: { ...o.uniforms, ...extra }, vertexShader: patch(o.vertexShader, vs, tag + ' VS'), fragmentShader: patch(o.fragmentShader, f, tag + ' FS') });
  const n = mk(m, fs); n.userData.shadow = mk(m.userData.shadow, []); return n;
};

let kit, g3, W, eng, on = false, K = 0, swaps = [], extras = null, st0 = {}, hiddenFor = null, lodKeep = null, tick = 0;
function build() {
  const cache = new Map(), list = []; let gi = 0;
  eng.scene.traverse((m) => { const u = m.isMesh && m.material?.uniforms; if (!u) return; const o = m.material; let n = cache.get(o);
    if (!n) { if (u.uPart) n = copyMat(o, [], TERR_FSP, { uVA: X.uVA, uVB: X.uVB, uFr: X.uFr, uFrD: X.uFrD, uWet: X.uWet }, '地形');
      else if (u.uKind) { const c = [[.80, .06, .03], [.05, .55, .08], [.05, .20, .85], [.85, .62, .04], [.85, .62, .04], [.4, .4, .4]][gi++]; n = copyMat(o, GRASS_VSP, [], { uFrG: X.uFrG, uGV: X.uGV, uSnap: X.uSnap, uLayC: { value: new THREE.Vector3(...c) } }, '草'); }
      else if (u.tImpA) n = copyMat(o, IMP_VSP, IMP_FSP, { uFrT: X.uFrT, uTV: X.uTV, uVC: X.uVC }, '板の木');
      else if (u.tTree) n = copyMat(o, TREE_VSP, [], { uFrT: X.uFrT, uTV: X.uTV }, '木'); else return; cache.set(o, n); }
    list.push({ m, o, n, t: u.uPart ? 'terr' : u.uKind ? 'grass' : 'tree', far: m.userData.shMax === -1 && m.geometry.index && u.uPart }); });
  return list;
}
const install = (v) => { for (const s of swaps) { s.m.material = v ? s.n : s.o; if (!v) s.m.layers.mask = 1; } on = v; };

// ───────── 点の層：木の配置点、草の候補点。TAA の後（eng.late）に、深度を見て重ねる ─────────
const PT_FS = `precision highp float; precision highp sampler2D; in vec4 vc; uniform sampler2D tDepth; uniform vec2 uRes; uniform vec3 uSunCol; out vec4 o; void main(){ vec2 q=gl_PointCoord-.5; if(dot(q,q)>.25||vc.a<=0.) discard; float d=texture(tDepth,gl_FragCoord.xy/uRes).r; if(d<gl_FragCoord.z-2e-6) discard; o=vec4(vc.rgb*(dot(uSunCol,vec3(.33))*.13+.06),vc.a); }`;
const points = (n, vs, uni) => { const g = new THREE.BufferGeometry(); g.setDrawRange(0, n); const m = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, transparent: true, depthTest: false, depthWrite: false, uniforms: { ...U, tDepth: eng.depthU, ...uni }, vertexShader: vs, fragmentShader: PT_FS }), p = new THREE.Points(g, m); p.frustumCulled = false; p.visible = false; return p; };
const PTU = { uK: { value: new THREE.Vector4() }, uMode: { value: 0 } };
function makePoints() {
  const tree = points(W.treeCount, `precision highp float; precision highp int; precision highp sampler2D; uniform sampler2D tTree; uniform vec4 uK,uFrT; uniform vec3 uCam; uniform vec2 uRes; out vec4 vc;
    ${FRONTGLSL} vec3 kc(float k){ return k<.5?vec3(.10,.95,.62):k<1.5?vec3(.20,.72,1.):k<2.5?vec3(1.,.66,.12):vec3(1.,.22,.12); }
    void main(){ int i=gl_VertexID*2; ivec2 q=ivec2(i%2048,i/2048); vec4 a=texelFetch(tTree,q,0),b=texelFetch(tTree,q+ivec2(1,0),0); float h=fract(float(gl_VertexID)*.61803),l=clamp(uK.x*1.7-h*.7,0.,1.); l=1.-(1.-l)*(1.-l);
      vec3 w=a.xyz+vec3(0.,1.+(1.-l)*(260.+340.*fract(h*37.7)),0.); float gone=uFrT.z>9e5?0.:smoothstep(uFrT.z+uFrT.w*.2,uFrT.z-uFrT.w*.6,length(a.xz-uFrT.xy)); gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); gl_PointSize=clamp(uRes.y*1.9*a.w/max(distance(uCam,w),1.),2.3,15.)*uRes.y/720.; vc=vec4(kc(b.w)*2.,l<=0.?0.:uK.y*(1.-gone)); }`, { tTree: W.treeMesh[0].m.material.uniforms.tTree, uFrT: X.uFrT, ...PTU });
  // 草：GRASS_VS と同じ式で候補を置き、捨てる理由を色で出す
  const grass = swaps.filter((s) => s.t === 'grass').slice(0, 5).map((s, li) => points(s.o.uniforms.uG.value.y ** 2, `precision highp float; precision highp int; precision highp sampler2D; precision highp sampler3D; ${GLSL.replace(/precision[^;]+;/g, '')} ${W.DEMGLSL} ${W.RELIEFGLSL}
    uniform vec4 uG,uK; uniform vec3 uCam; uniform sampler3D uNoise; uniform int uKind,uMode; uniform vec2 uRes; out vec4 vc; const vec3 LC=vec3(${[['1.,.22,.14'], ['.2,.95,.3'], ['.25,.5,1.'], ['1.,.85,.2'], ['1.,.85,.2']][li]});
    void main(){ int n=int(uG.y); vec2 cell=floor(uCam.xz/uG.x)+vec2(float(gl_VertexID%n),float(gl_VertexID/n))-float(n/2); vec2 h=hash22(cell+float(uKind)*71.),h2=hash22(cell+13.7+float(uKind)*9.),p0=(cell+h)*uG.x,p=p0; float d=distance(p,uCam.xz),R=uG.x*float(n)*.5; int r=0;
      vec2 uv=mapUV(p); vec3 cov=textureLod(tMask,uv,0.).rgb; float w=textureLod(tWater,uv,0.).r*24.-12.,l=leveeD(uv),fld=smoothstep(.45,.6,cov.r),road=smoothstep(.40,.26,cov.b),pat=texture(uNoise,vec3(p/95.,.3)).r,wood=cov.g*(1.-smoothstep(.17,.24,cov.r)); bool lev=l<1.05; if(wood>.3) wood*=1.-glade(p);
      if(d>R||d<uG.z) r=1; else if(w<.7||cov.r<.05) r=2; else if(road>.4&&h2.x>.06) r=3;
      else if(uKind==1){ if((fld>.5&&!lev)||wood>.35||smoothstep(.5,.66,pat+(h2.y-.5)*.25)<.1||lev) r=4; }
      else if(fld>.5&&!lev){ if(l<1.3) r=4; } else if(!lev&&wood>.5){ if(h2.x>.35+.6*pat) r=4; }
      vec3 W0=vec3(p.x,demH(p)+relief(p)+.12,p.y); gl_Position=projectionMatrix*viewMatrix*vec4(W0,1.); float s=uRes.y/720.; gl_PointSize=(r==0?3.2:2.4)*s*clamp(26./max(gl_Position.w,1.),.55,2.2);
      vc=r==1?vec4(0.):r==0?vec4(LC,uK.z):vec4(vec3(.62),uK.w); if(uMode==1&&r>0) vc.a=0.; }`, { ...W.TU, ...PTU, uG: s.o.uniforms.uG, uKind: s.o.uniforms.uKind }));
  return { tree, grass };
}
// ───────── 小窓：小さな面へ描いて読み戻す ─────────
const thumb = (w, h, fs, uni) => { const p = new Pass(fs, uni), t = rt(w, h, { type: THREE.UnsignedByteType }), cv = document.createElement('canvas'), x = cv.getContext('2d'), im = new ImageData(w, h), row = new Uint8Array(w * h * 4); cv.width = w; cv.height = h; let last = -1e9;
  return { cv, p, get(every = 8) { if (tick - last >= every) { last = tick; const r = eng.r, o = r.getRenderTarget(); p.run(r, t); r.readRenderTargetPixels(t, 0, 0, w, h, row); r.setRenderTarget(o); for (let y = 0; y < h; y++) im.data.set(row.subarray((h - 1 - y) * w * 4, (h - y) * w * 4), y * w * 4); for (let i = 3; i < im.data.length; i += 4) im.data[i] = 255; x.putImageData(im, 0, 0); } return cv; } }; };
let TH = null;
function makeThumbs() {
  const imp = W.treeMesh.find((t) => t.l === 1).m.material.uniforms, tu = W.TU;
  TH = {
    atlas: thumb(768, 1108, `uniform sampler2D tA,tB; void main(){ vec4 a=textureLod(tA,vUv,1.5),b=textureLod(tB,vUv,1.5); float k=1./max(a.a,.05); vec3 n=normalize(b.rgb*k*2.-1.); float l=.35+.85*max(dot(n,normalize(vec3(.5,.7,.5))),0.); float row=floor(vUv.y*4.); vec3 c=row<.5?vec3(.42,.60,.30):row<1.5?vec3(.42,.60,.36):row<2.5?vec3(.78,.62,.28):vec3(.85,.40,.24); vec3 g=c*(a.r*k/.6)*l*1.7; o=vec4(mix(vec3(.05,.065,.08),g,smoothstep(.15,.6,a.a)),1.); }`, { tA: imp.tImpA, tB: imp.tImpB }),
    nrm: thumb(768, 1108, `uniform sampler2D tA,tB; void main(){ vec4 a=textureLod(tA,vUv,1.5),b=textureLod(tB,vUv,1.5); float k=1./max(a.a,.05); o=vec4(mix(vec3(.05,.065,.08),b.rgb*k,smoothstep(.15,.6,a.a)),1.); }`, { tA: imp.tImpA, tB: imp.tImpB }),
    zed: thumb(768, 1108, `uniform sampler2D tA,tB; void main(){ vec4 a=textureLod(tA,vUv,1.5),b=textureLod(tB,vUv,1.5); float k=1./max(a.a,.05); o=vec4(mix(vec3(.05,.065,.08),vec3(smoothstep(.15,.85,b.a*k)),smoothstep(.15,.6,a.a)),1.); }`, { tA: imp.tImpA, tB: imp.tImpB }),
    tr: thumb(300, 300, `uniform sampler2D tTr; void main(){ vec2 t=textureLod(tTr,vec2(vUv.x,1.-vUv.y),0.).rg; o=vec4(vec3(.06,.075,.09)+vec3(.05,.62,.80)*t.r*.8+vec3(1.,.40,.05)*t.g,1.); }`, {}),
    sh: [0, 1, 2, 3].map((c) => thumb(260, 260, `uniform sampler2D uSh${c}; uniform vec4 uShInfo[4]; void main(){ float r=uShInfo[${c}].y,d=textureLod(uSh${c},vUv,0.).r; vec2 e=vec2(1.5)/260.; float a=textureLod(uSh${c},vUv+vec2(e.x,0.),0.).r-textureLod(uSh${c},vUv-vec2(e.x,0.),0.).r,b=textureLod(uSh${c},vUv+vec2(0.,e.y),0.).r-textureLod(uSh${c},vUv-vec2(0.,e.y),0.).r,s=uShInfo[${c}].w*2./260.*3.; vec3 n=normalize(vec3(-a*r/s,-b*r/s,1.)); o=vec4(d>=1.?vec3(.03):vec3(.55,.62,.68)*(.25+.9*max(dot(n,normalize(vec3(-.5,.5,.7))),0.)),1.); }`, {})),
    pick: null, map: {},
  };
  TH.cu = { value: new THREE.Vector2() }; const cg = (b) => `uniform sampler2D tA,tB; uniform vec2 uCell; void main(){ vec2 u=(uCell+vUv)/16.; vec4 a=textureLod(tA,u,0.),b=textureLod(tB,u,0.); float k=1./max(a.a,.05),row=floor(uCell.y/4.); vec3 g; ${b} o=vec4(mix(vec3(.05,.065,.08),g,smoothstep(.2,.55,a.a)),1.); }`, cu = { tA: imp.tImpA, tB: imp.tImpB, uCell: TH.cu };
  TH.cell = [`vec3 n=normalize(b.rgb*k*2.-1.),c=row<.5?vec3(.42,.60,.30):row<1.5?vec3(.42,.60,.36):row<2.5?vec3(.78,.62,.28):vec3(.85,.40,.24); g=mix(vec3(.42,.34,.27),c,step(.5,a.g*k))*(a.r*k/.6)*(.35+.85*max(dot(n,normalize(vec3(.5,.7,.5))),0.))*1.7;`, 'g=b.rgb*k;', 'g=vec3(smoothstep(.15,.85,b.a*k));'].map((b) => thumb(144, 208, cg(b), cu));
  const m = (n, t, body) => { TH.map[n] = thumb(420, 268, `uniform sampler2D t; void main(){ vec3 c=textureLod(t,vUv,2.).rgb; o=vec4(${body},1.); }`, { t }); };
  m('col', tu.tMap, 'pow(c,vec3(1./2.2))*1.25'); m('mask', tu.tMask, 'c'); m('lev', tu.tLevee, 'c'); m('wat', tu.tWater, 'vec3(c.r)');
  // 選ばれたマス：シェーダーと同じ式を GPU で計算して読み戻す（乱数の桁落ちまでそろえるため）
  TH.pick = { ids: [], cells: [], u: { tTree: W.treeMesh[0].m.material.uniforms.tTree, uImp: imp.uImp, uId: { value: new Float32Array(4) } } };
  TH.pick.p = new Pass(`uniform sampler2D tTree; uniform vec4 uImp[4]; uniform vec3 uCam; uniform float uId[4]; void main(){ float iid=uId[int(gl_FragCoord.x)]; int i=int(iid)*2; ivec2 q=ivec2(i%2048,i/2048); vec4 a=texelFetch(tTree,q,0),b=texelFetch(tTree,q+ivec2(1,0),0),I=uImp[int(b.w)]; float c=cos(b.x),s=sin(b.x); vec3 ctr=a.xyz+vec3(0.,I.z*a.w*b.y,0.),d=normalize(uCam-ctr),L=vec3(c*d.x+s*d.z,d.y,c*d.z-s*d.x);
    float h1=fract(sin(iid*12.9898)*43758.5453),h2=fract(h1*57.31),az=atan(L.x,L.z)/6.283185*16.; float ai=mod(floor(az+h1*.7+.15),16.),el=asin(clamp(L.y,-1.,1.)),ef=(el-.04)/.47; float ei=clamp(floor(ef+h2*.8+.1),0.,3.); o=vec4(ai/255.,(b.w*4.+ei)/255.,0.,1.); }`, TH.pick.u);
  TH.pick.rt = rt(4, 1, { type: THREE.UnsignedByteType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
}
const v3 = new THREE.Vector3(), proj = (g, x, y, z) => { v3.set(x, y, z).project(g3.camera); return { x: (v3.x * .5 + .5) * g.w, y: (.5 - v3.y * .5) * g.h, on: v3.z < 1 && Math.abs(v3.x) < 1 && Math.abs(v3.y) < 1 }; };
function pickCells(g) { const P = TH.pick, D = W.treeData;
  if (tick - (P.at ?? -99) > 45 || !P.ids.length) { P.at = tick; const c = [], cam = g3.camera.position, want = [[.36, .30], [.46, .42], [.56, .33], [.64, .46]]; const best = want.map(() => [1e9, -1]);
    for (const t of W.treeMesh) { if (t.l !== 1) continue; const b = t.buf.main; if (!b) continue; const sp = Math.max(1, b.n >> 13); for (let i = 0; i < b.n; i += sp) { const id = b.a.array[i], o = id * 8, dx = D[o] - cam.x, dz = D[o + 2] - cam.z, d = Math.hypot(dx, dz); if (d < 100 || d > 420) continue; const s = proj(g, D[o], D[o + 1] + 8 * D[o + 3], D[o + 2]); if (!s.on) continue; want.forEach((w, j) => { const e = Math.hypot(s.x / g.w - w[0], (s.y / g.h - w[1]) * .6) + d / 9000; if (e < best[j][0]) best[j] = [e, id]; }); } }
    P.ids = [...new Set(best.map((b) => b[1]).filter((i) => i >= 0))]; }
  if (!P.ids.length) return; P.ids.forEach((v, i) => { P.u.uId.value[i] = v; }); if (tick % 3 === 0 || !P.cells.length) { const r = eng.r, o = r.getRenderTarget(), px = new Uint8Array(16); P.p.run(r, P.rt); r.readRenderTargetPixels(P.rt, 0, 0, 4, 1, px); r.setRenderTarget(o); P.cells = P.ids.map((_, i) => [px[i * 4], px[i * 4 + 1]]); } }

// ───────── 章のビートが出す「状態」を当てる ─────────
const KV = { snap: 1 };
const DEF = { va: 0, vb: 0, fr: NOFR, dir: null, grass: true, gr: null, gv: 0, snap: null, trees: true, tg: null, tv: 0, troops: true, wet: null, hold: false, tp: 0, tpA: 1, gp: 0, gpX: 0, gpOnly: false, far: true };
let hold = null, fogAt = -1;
function apply(s) {
  st0 = s = { ...DEF, ...s }; tick++; if (!on) install(true);
  X.uVA.value = s.va; X.uVB.value = s.vb; X.uFr.value.set(...s.fr); s.dir ? X.uFrD.value.set(s.dir[0], s.dir[1], 0, 1) : X.uFrD.value.set(0, 0, 0, 0);
  s.gr ? X.uFrG.value.set(...s.gr) : X.uFrG.value.set(0, 0, FAR, 1); s.tg ? X.uFrT.value.set(...s.tg) : X.uFrT.value.set(0, 0, FAR, 1); X.uGV.value = s.gv; X.uTV.value = s.tv; X.uSnap.value = s.snap ?? KV.snap;  X.uWet.value = s.wet ?? U.uWet.value;
  for (const q of swaps) q.m.layers.mask = (q.t === 'grass' ? s.grass : q.t === 'tree' ? s.trees : true) ? 1 : 0;
  if (hiddenFor === null || (hiddenFor.length > 0) === s.troops) { if (hiddenFor?.length) for (const [m, k] of hiddenFor) m.layers.mask = k; hiddenFor = []; if (!s.troops) { const own = new Set(swaps.map((q) => q.m)); eng.scene.traverse((m) => { if ((m.isMesh || m.isPoints) && !own.has(m)) { hiddenFor.push([m, m.layers.mask]); m.layers.mask = 0; } }); } eng.fx.visible = s.troops; }
  if (s.hold) { hold ??= U.uCam.value.clone(); X.uVC.value = hold; } else { hold = null; X.uVC.value = U.uCam.value; }
  extras.tree.visible = s.tp > 0; extras.grass.forEach((p, i) => { p.visible = s.gp > 0 || s.gpX > 0; if (s.gpOnly !== false && s.gpOnly !== i) p.visible = false; const n = swaps.filter((q) => q.t === 'grass')[i].o.uniforms.uG.value.y; p.geometry.setDrawRange(0, n * n); });
  PTU.uK.value.set(s.tp, s.tpA, s.gp, s.gpX);
}
function reset() { if (hiddenFor?.length) for (const [m, k] of hiddenFor) m.layers.mask = k; hiddenFor = null; eng.fx.visible = true; if (on) install(false); if (extras) { extras.tree.visible = false; extras.grass.forEach((p) => { p.visible = false; }); } hold = null; X.uVC.value = U.uCam.value; if (lodKeep !== null) { eng.Q.lod = lodKeep; lodKeep = null; } st0 = { ...DEF }; }

// ───────── 重ねる図の道具 ─────────
const FT = '"Yu Gothic UI","Hiragino Sans",sans-serif';
const txt = (g, s, x, y, o = {}) => { g.save(); g.font = `${o.b ? 700 : 500} ${o.s ?? 14}px ${o.m ? 'Consolas,monospace' : FT}`; g.textAlign = o.a ?? 'left'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.lineWidth = 4; g.strokeStyle = 'rgba(0,0,0,.72)'; g.strokeText(s, x, y); g.fillStyle = o.c ?? '#fff'; g.fillText(s, x, y); g.restore(); };
const box = (g, x, y, w, h, t, c = C.or) => { g.save(); g.fillStyle = 'rgba(8,11,14,.72)'; g.fillRect(x - 8, y - (t ? 28 : 8), w + 16, h + (t ? 36 : 16)); g.strokeStyle = c; g.lineWidth = 1.5; g.strokeRect(x - 8, y - (t ? 28 : 8), w + 16, h + (t ? 36 : 16)); g.restore(); if (t) txt(g, t, x, y - 14, { s: 13, b: 1, c: c[0] === 'r' ? '#fff' : c }); };
const line = (g, a, b, c = C.or, w = 2, dash) => { g.save(); g.strokeStyle = c; g.lineWidth = w; g.shadowColor = c; g.shadowBlur = 8; if (dash) g.setLineDash(dash); g.beginPath(); g.moveTo(...a); g.lineTo(...b); g.stroke(); g.restore(); };
const ring = (g, x, y, r, c = C.or) => { g.save(); g.strokeStyle = c; g.lineWidth = 2.5; g.shadowColor = c; g.shadowBlur = 10; g.beginPath(); g.arc(x, y, r, 0, 7); g.stroke(); g.restore(); };
const legend = (g, list, x, y, t) => { const w = Math.max(...list.map(([, s]) => s.length)) * 13.5 + 42, h = list.length * 21; box(g, x, y, w, h, t, 'rgba(255,255,255,.35)'); list.forEach(([c, s], i) => { g.fillStyle = c; g.fillRect(x, y + i * 21 + 4, 16, 12); txt(g, s, x + 24, y + i * 21 + 10, { s: 13 }); }); };
const SX = (g) => (cur?.beats[kit.beat?.i]?.sweep && kit.safe ? kit.safe.x + kit.safe.w - 250 : (kit.safe?.x ?? g.w * .05) + 8), SY = (g) => (kit.safe?.y ?? g.h * .13) + 30 + (kit.beat?.i >= 0 && cur?.beats[kit.beat.i]?.big ? 142 : 0), SH = (g) => Math.max(150, (kit.safe ? kit.safe.y + kit.safe.h : g.h * .74) - SY(g) - 8);
let cur = null;
const S = (g) => Math.min(g.w / 1280, g.h / 720), H = (x, z) => g3.heightAt(x, z);
// 指す先の印。世界の点に輪と引き出し線を出す
const mark = (g, x, y, z, s, dx = 70, dy = -60, c = C.or) => { const p = proj(g, x, y, z); if (!p.on) return; ring(g, p.x, p.y, 9, c); const q = [p.x + dx, p.y + dy]; line(g, [p.x + Math.sign(dx) * 7, p.y + Math.sign(dy) * 7], q, c, 1.5); txt(g, s, q[0] + (dx > 0 ? 6 : -6), q[1], { a: dx > 0 ? 'left' : 'right', b: 1, c }); };
const mapWin = (g, name, x, y, w, t, c) => { const cv = TH.map[name].get(100000), h = w * 268 / 420; box(g, x, y, w, h, t, c); g.drawImage(cv, x, y, w, h); const q = g3.controls.target; const px = x + (q.x / 10441.46 + .5) * w, py = y + (q.z / 6655.07 + .5) * h; ring(g, px, py, 6, C.or); return [px, py]; };

const P0 = [-2150, -250], PT = [1420, 420], PN = [-2960, -1040];
const sun = () => U.uSunDir.value;
const beat = (o) => ({ ...o, anim: (k_, k, now) => { K = k; apply(o.st ? o.st(k, now) : {}); o.also?.(k, now); }, st: undefined, also: undefined });
const F = (c, r, w = 14) => [c[0], c[1], r, w];

const vol = {
  id: 4, title: '地形と植生', lead: '四枚の地表マップと一枚の配置画像から、盆地と45万本の木を立ち上げる',
  chapters: [
    { id: '4-1', title: '地表マップ', question: '10km×6.6kmの地面を、何のデータで決めているか', answer: '4020×2571の画像4枚。色のほかに、材質・稲の列の向き・道と畦と川までの距離を画素に持たせた',
      scene: { t: 9.6, at: P0, cam: [560, 150, 620], look: [0, 0, 0], fov: 40, play: true, rate: 1 },
      beats: [
        beat({ lead: 'この盆地は、四枚の画像から描いている', text: '標高は国土地理院 DEM10B から作った670×428の格子。地表は、色・材質マスク・畦の距離・水の距離の4枚。', sec: 5, cam: [470, 125, 540], look: [-20, 0, -20] }),
        beat({ lead: 'ぜんぶ剥がすと、標高の面だけになる', text: '草、木、兵、地表の絵を外した地形メッシュ。格子は約15.6m。水色の線は標高10mごとの等高線。', sec: 6, cam: [430, 120, 470], look: [-60, 0, -60],
          st: (k) => ({ va: k < .02 ? 0 : 0, vb: 1, fr: F(P0, 8200 * k ** 2.6 + 1), grass: k < .12, gr: k < .12 ? [0, 0, FAR, 1] : null, trees: true, tg: [P0[0], P0[1], 0, 1], troops: false }) }),
        beat({ lead: '色を塗り、材質を分け、畦と川を通す', text: '色マップ→材質マスクで田・原・森を描き分け→距離場から畦と川を起こす。輪が通った所から一段ずつ加わる。', sec: 11, cam: [300, 95, 380], look: [-120, 0, -90], draw: 'v4steps', big: ['4', '枚の地表マップ'],
          st: (k) => { const q = cl(k * 3.2), n = Math.min(2, Math.floor(k * 3.2)), f = k * 3.2 - n, A = [1, 2, 18][n], B = [2, 18, 0][n]; return { va: A, vb: B, fr: F(P0, k > .97 ? FAR : 8200 * cl(f) ** 2.6 + 2, 9), grass: false, tg: [0, 0, -FAR, 1], troops: false, q }; } }),
        beat({ lead: '草が伸び、木が生え、軍勢が戻る', text: '草と木は地表の画像を読んで置き場所を決める。同じ画像が、色・凹凸・植生・水たまりを決めるので、境目がずれない。', sec: 9, cam: [210, 60, 300], look: [-170, 4, -130],
          st: (k) => ({ gr: [P0[0] + 120, P0[1] + 150, 900 * ss(0, .5, k) ** 1.5 + 1, 60], tg: [P0[0], P0[1], 6500 * ss(.12, .92, k) ** 2 + 1, 260], troops: k > .55 }) }),
        beat({ lead: 'マスクの赤は「田か、水か」', text: 'R は 0 が水面、0.15 が陸、そこから1までが田の強さ。橙が濃いほど稲株がはっきり出る。', sec: 6, cam: [260, 170, 330], look: [-90, 0, -90], draw: 'v4mask', st: (k) => ({ vb: 3, fr: F(P0, 8200 * k ** 2.4 + 1), grass: k < .1, troops: false, trees: k < .1 }) }),
        beat({ lead: '緑は「稲の列の向き、または森の濃さ」', text: 'G は田では耕地の角度（−1〜1.2rad を0〜1へ）、田でなければ森の被覆率。R で意味を切り替えて1チャンネルを二役に使う。', sec: 7, cam: [180, 150, 300], look: [-140, 0, -110], draw: 'v4mask', st: (k) => ({ va: 3, vb: 4, fr: F(P0, 8200 * k ** 2.4 + 1), grass: false, troops: false, trees: false }) }),
        beat({ lead: '青は「道の縁まで何メートルか」', text: 'B は道の縁からの距離 −4〜10m。縁を草の模様で揺らしてから0で切るので、解像度より細かい、不ぞろいな路肩になる。', sec: 7, cam: [130, 60, 150], look: [20, 0, 30], draw: 'v4mask', st: (k) => ({ va: 4, vb: k > .72 ? 0 : 5, ...(k > .72 ? { va: 5, fr: F(P0, 900 * ((k - .72) / .28) ** 1.6 + 1) } : { fr: F(P0, 8200 * (k / .72) ** 2.4 + 1) }), grass: false, troops: false, trees: k > .72 }) }),
      ],
      numbers: [['地表マップの大きさ', '4020×2571（約2.6m/px）', 'bake_ground.py S=3'], ['標高格子', '670×428（約15.6m）', 'data/dem.js'], ['範囲', '10,441m × 6,655m', 'data/dem.js meters_x, meters_y'], ['ファイル（base64前）', '色 JPEG 1.89MB／マスク PNG 2.96MB／畦 PNG 3.18MB／水 PNG 0.20MB', 'data/ground.js を復号して計測'], ['GPU 上', '1枚 41.3MB、ミップ込み約55MB、4枚で約220MB', '4020×2571×RGBA8 から計算'], ['田とみなす区画', '区画の平均が0.40を超える', 'bake_ground.py is_field'], ['近景の格子', '2.0m間隔 360×360、0.42m間隔 400×400', 'world.js patches']],
      code: { file: 'tools/bake_ground.py', title: '材質マスクの3チャンネル', text: `# R=水面(0) / 陸(0.15)〜田(1)、G=田では田の向き・田でなければ森の濃さ、B=道の縁からの距離(-4〜10m)
mask = np.stack((np.where(riv, 0, 0.15 + 0.85 * field_cover),
                 np.where(field_cover > 0.05, angle, w_forest),
                 (road_edge + 4) / 14), axis=2)` },
      refs: [{ title: 'Priority-Flood: An Optimal Depression-Filling and Watershed-Labeling Algorithm for Digital Elevation Models', who: 'Barnes, Lehman, Mulla', where: 'Computers & Geosciences 62, 2014（arXiv 1511.04463）', url: 'https://arxiv.org/abs/1511.04463', same: '縁から優先度付きキューで窪地を埋め、川を途切れさせない', diff: '要旨だけを確認。本作は1画素ごとに0.002mの勾配を足す', ok: false }], limits: '田・道幅・村の規模は、土地利用図と地形からの復元上の仮定で、1600年の実測ではない。4枚とも非圧縮の RGBA8 で GPU に置いており、BC 圧縮はしていない（距離場は8bitの段がそのまま位置の誤差になるため、圧縮には検討が要る）。田の色と森の向きの境では G の意味が入れ替わるので、線形補間すると1画素ぶん中間の値が出る。' },

    { id: '4-2', title: '畦・川岸・道縁の距離場', question: '1画素2.6mの画像で、幅2mの畦をどうやって鋭く描くか', answer: '色ではなく「縁までの符号付き距離」を焼き、描く時に画素の広さで切る。補間しても縁の位置が動かない',
      scene: { t: 9.6, at: [-2330, -430], cam: [70, 26, 80], look: [0, 0, 0], fov: 38, play: true, rate: 1 },
      beats: [
        beat({ lead: '畦の幅は約2m。画像の1画素より細い', text: '地表マップは1画素約2.6m。それでも寄った画では、畦と水際の線が画面の解像度で出ている。', sec: 5, cam: [48, 17, 58], look: [-6, 0, -8] }),
        beat({ lead: '色として焼くと、こうなる', text: '同じ2.6m/pxに、畦と川を被覆率で焼いてバイリニア補間した場合。升目が元の画素。線はにじみ、太さが揺れる。比較の間だけ、畦の色を濃くしてある。', sec: 7, cam: [36, 14, 44], look: [-8, 0, -10], draw: 'v4dfA', st: (k) => ({ va: 15, vb: 14, fr: [P0[0] - 180, P0[1] - 180, -160 + 320 * ss(0, .5, k), .25], dir: [1, 0], grass: false, troops: false, trees: false }) }),
        beat({ lead: '同じ解像度で、距離を焼くと線になる', text: '条件は同じで、画素に持つ値だけを距離に替えた。補間した距離を fwidth の幅で切る。左右とも模様と草は外してある。', sec: 8, cam: [26, 11, 34], look: [-9, 0, -10], draw: 'v4dfB', st: (k) => ({ va: 15, vb: 14, fr: [P0[0] - 180, P0[1] - 180, mix(6, -26, .5 - .5 * Math.cos(k * 9)), .2], dir: [1, 0], grass: false, troops: false, trees: false }) }),
        beat({ lead: '畦までの距離を、1mごとの線で見る', text: '橙が畦の本体（中心から1m）。帯の境・区画の境・耕地区の境を RGB に分け、3つの絶対値の最小を取る。', sec: 7, cam: [60, 50, 70], look: [-10, 0, -10], draw: 'v4dfC', st: (k) => ({ va: 15, vb: k < .6 ? 6 : 17, ...(k < .6 ? { fr: F([-2330, -430], 260 * (k / .6) ** 1.4 + .1, .8) } : { va: 6, fr: F([-2330, -430], 260 * ((k - .6) / .4) ** 1.4 + .1, .8) }), grass: false, troops: false, trees: false }) }),
        beat({ lead: '符号を持つから、線が切れない', text: '畦をはさんで符号が変わる距離なら、補間しても0の位置が残る。絶対値で焼くと、画素の間で最小値が浮いて畦が途切れる。', sec: 8, cam: [40, 34, 46], look: [-10, 0, -10], draw: 'v4sign', st: () => ({ va: 6, grass: false, troops: false, trees: false }) }),
        beat({ lead: '川も、岸からの距離一枚で決まる', text: '水面、砂利の岸、濡れた土、1.15mの掘り込みを、同じ符号付き距離から作る。DEM の流量累積から引いた流路を均した線が元。', sec: 8, cam: [330, 22, 300], look: [262, -1, 246], st: (k) => ({ va: 7, vb: 0, fr: F([-2068, -184], 190 * ss(.15, .75, k) ** 1.4, .8), grass: k > .5, troops: false, trees: true }) }),
      ],
      numbers: [['畦の距離', '±8m を8bit、1段 6.3cm', 'bake_ground.py levee_f'], ['水の距離', '±12m を8bit、1段 9.4cm', 'bake_ground.py water_sd'], ['道の距離', '−4〜10m を8bit、1段 5.5cm', 'bake_ground.py mask'], ['畦の盛り上がり', '0.34m', 'world.js relief()'], ['川の掘り込み', '1.15m', 'world.js relief()'], ['川とみなす流量', '上流の画素数 14,000 超（約0.85km²）', 'bake_ground.py river']],
      code: { file: 'world.js', title: '画素より細い畦は、幅を画素で止めて濃さを下げる', text: `vec3 LV=abs(texture(tLevee,uv).rgb*16.-8.); float ld=out_?9.:min(min(LV.r,LV.g),LV.b);
vec2 lg=vec2(dFdx(ld),dFdy(ld)); float fw=clamp(length(lg)*1.1,1e-3,fp), …
  wR=1.+.30*min(cot,14.)*min(fa*cot*.5+.15,1.)*smoothstep(120.,500.,dist),
  wB=max(wR,fw), body=(1.-smoothstep(wB-fw*.5,wB+fw*.5,ld))*wR/wB;` },
      refs: [{ title: 'Improved Alpha-Tested Magnification for Vector Textures and Special Effects', who: 'Chris Green（Valve）', where: 'SIGGRAPH 2007 Course', url: 'https://steamcdn-a.akamaihd.net/apps/valve/2007/SIGGRAPH2007_AlphaTestedMagnification.pdf', same: '低解像度の8bitに距離を入れ、拡大しても輪郭を鋭く保つ', diff: '本作は地物の種類ごとにチャンネルを分け、距離をメートルで復元して、幅・高さ・色・草の有無に使う', ok: true }, { title: 'Priority-Flood: An Optimal Depression-Filling and Watershed-Labeling Algorithm for Digital Elevation Models', who: 'Barnes, Lehman, Mulla', where: 'Computers & Geosciences 62, 2014（arXiv 1511.04463）', url: 'https://arxiv.org/abs/1511.04463', same: '縁から優先度付きキューで窪地を埋め、川を途切れさせない', diff: '要旨だけを確認。本作は1画素ごとに0.002mの勾配を足す', ok: false }], limits: '3系統に分けたので、同じ系統の畦が8mより近く並ぶと距離が正しくない。8bitの段は6.3cmで、真上から数mまで寄ると縁に段が見える余地がある。遠くの畦は、低い角度で立ち上がりの側面が見える分だけ幅を足している（wR の式）。幾何としての0.34mは近景の格子の中だけで、外では法線と幅だけの表現になる。' },

    { id: '4-3', title: 'フットプリントで選ぶオクターブ・ディテール', question: '寄っても引いても、地面の模様が消えも繰り返しもしないようにするには', answer: '1画素が地面で占める広さから模様の周期を選び、隣り合う2段を混ぜる。画面上の粒の大きさがいつも同じになる',
      scene: { t: 9.8, at: PN, cam: [60, 30, 70], look: [-40, 0, -50], fov: 42, play: true, rate: 1 },
      beats: [
        beat({ lead: '引いても、地面が無地にならない', text: '使っている模様は1024×1024の1枚だけ。距離に応じて、貼る大きさを変えている。', sec: 6, cam: [120, 60, 140], look: [-60, 0, -80], st: () => ({ troops: false }) }),
        beat({ lead: '貼る大きさを固定すると、遠くが消える', text: '左は固定周期（17m・2.1m・0.63m の3枚重ね）だけ。遠くではミップが平均して、のっぺりした色になる。右は周期を選んだ版。', sec: 8, cam: [170, 90, 200], look: [-120, 0, -140], draw: 'v4octA', st: (k) => ({ va: 0, vb: 9, fr: [PN[0], PN[1], mix(-95, 95, .5 - .5 * Math.sin(k * 7.5)), .6], dir: [.76, -.65], grass: false, troops: false, trees: true }) }),
        beat({ lead: '色の帯が、選ばれた模様の大きさ', text: '画素の広さ px から l=log2(330px/17)。周期 17·2^k m の2段を混ぜる。赤8.5m、緑17m、青34m、黄68mで一巡。', sec: 9, cam: [230, 140, 270], look: [-160, 0, -180], draw: 'v4octB', st: (k) => ({ va: 0, vb: 8, fr: F(PN, 3500 * (k * 1.5) ** 2 + 1, 6), grass: false, troops: false, trees: false }) }),
        beat({ lead: '引くと、帯が足元へ流れてくる', text: '1周期は画面で約165〜660画素に収まる。混ぜた時に眠くならないよう √(f²+(1−f)²) で割り、コントラストを保つ。', sec: 9, cam: [420, 420, 520], look: [-160, 0, -180], draw: 'v4octB', st: () => ({ va: 8, grass: false, troops: false, trees: false }) }),
        beat({ lead: '寄れば、列も粒も細部へ引き継ぐ', text: '45m より近くでは固定周期の模様、刈株の列、凹凸の法線が受け持つ。どれも画素の広さで減衰し、折り返しを出さない。', sec: 8, cam: [26, 6, 30], look: [-14, 0, -18], st: (k) => ({ va: 8, vb: 0, fr: F([PN[0] - 14, PN[1] - 18], 9000 * cl(k * 1.25) ** 3 + 1, 3), grass: k > .75, troops: false, trees: true }) }),
      ],
      numbers: [['模様の画像', '1024×1024、1枚（JPEG 1.36MB）', 'data/ground_detail.js'], ['周期', '17·2^k m（k ≥ −1）', 'world.js octave()'], ['効き始め', '45〜130m でなめらかに入る', 'world.js oW'], ['固定周期の受け持ち', '260〜700m で抜ける', 'world.js nearW'], ['刈株の列', '画素の広さ0.05mから減衰し、0.17mで0（周期0.6m）', 'world.js row, ffw'], ['1画素の参照', 'オクターブで2回、田ではさらに2回', 'world.js om, of']],
      code: { file: 'world.js', title: '周期を選ぶ', text: `vec3 octave(vec2 q,vec2 gx,vec2 gy,float px){
  float l=max(log2(px*330./17.),-1.),k=floor(l),f=smoothstep(.15,.85,l-k); vec3 o[2];
  for(int i=0;i<2;i++){ float e=k+float(i),s=1./(17.*exp2(e)),a=e*2.4+1.;
    mat2 r=mat2(cos(a),-sin(a),sin(a),cos(a))*s;
    o[i]=textureGrad(tGrain,r*q+e*.37,r*gx,r*gy).rgb-.5; }
  return mix(o[0],o[1],f)/sqrt(f*f+(1.-f)*(1.-f)); }` },
      refs: [{ title: 'Texture repetition', who: 'Inigo Quilez', where: 'iquilezles.org', url: 'https://iquilezles.org/articles/texturerepetition/', same: '元の座標の微分を textureGrad に渡し、ミップの選択を壊さずに貼り方を変える', diff: 'あちらは同じ大きさの模様をずらして繰り返しを隠す。本作は画素の広さで模様の周期そのものを替える', ok: true }, { title: 'Bump Mapping Unparametrized Surfaces on the GPU', who: 'Morten S. Mikkelsen', where: 'Journal of Graphics, GPU, and Game Tools 15(1), 2010', url: 'https://www.slideshare.net/hodgman/bump-mapping-unparametrized-surfaces-on-the-gpu', same: '地面の高さ hgt の画面微分から法線を傾ける', diff: '本作は画素の広さで高さの振幅を先に減衰させる', ok: true }], limits: '模様は世界に固定されるが、引き続けると段が入れ替わるので、ゆっくり別の模様へ溶けていく。物理的に正しい縮小ではなく、見た目のコントラストを保つための作り物。px には、縦横のフットプリントの相乗平均を使う。最大値を使うと、低い角度で周期が大きくなりすぎる。段ごとに2.4rad ずつ回し、繰り返しの向きがそろうのを避けている。' },

    { id: '4-4', title: '草', question: '配置データを一つも持たずに、どうやって草原を作るか', answer: 'カメラの周りの格子の番号から位置をハッシュで作り、地表マップを見て生やす・捨てるを頂点シェーダーで決める',
      scene: { t: 9.8, at: [-2050, -150], cam: [16, 4.2, 18], look: [-100, -14, -130], fov: 46, play: true, rate: 1 },
      beats: [
        beat({ lead: '草の配置データは、一つも無い', text: 'インスタンス属性も空。gl_InstanceID から格子の番地を作り、ハッシュで位置・向き・背丈を決める。', sec: 5, cam: [9, 2.6, 10], look: [-100, -8, -130], st: () => ({ troops: false }) }),
        beat({ lead: 'あるのは、カメラに付いてくる格子だけ', text: '株を消して候補点だけにした。格子の番地は世界に固定なので、カメラが動いても同じ場所の株は同じ姿のまま。', sec: 8, cam: [9, 6, 12], look: [-90, -45, -120], draw: 'v4grid', st: (k) => ({ grass: k < .06, troops: false, trees: true, gp: ss(0, .3, k), gpX: ss(0, .3, k) * .9 }), big: ['430,144', '候補の株（毎フレーム）'] }),
        beat({ lead: '灰色の点は、地表マップを見て捨てた株', text: '水面、道、森の間引き、田の畦ぎわ。マスクと距離場を引き、条件を外れたら頂点を画面の外へ送って終わる。', sec: 8, cam: [4, 13, 6], look: [-92, -78, -92], draw: 'v4cull', st: () => ({ grass: false, troops: false, gp: 1, gpX: .95 }) }),
        beat({ lead: '残った点から、一斉に草が伸びる', text: '1インスタンスは4〜14枚の葉をまとめた株。草の3層は葉の幅の係数を .10 → .26 → .75 と太くし、間隔を広げた分の密度を補う。', sec: 7, cam: [10, 4, 12], look: [-100, -22, -130], st: (k) => ({ troops: false, gr: [-2050, -150, 95 * ss(0, .9, k) ** 1.6 + .1, 7], gp: 1 - ss(.2, .8, k), gpX: .9 * (1 - ss(0, .35, k)) }) }),
        beat({ lead: '遠い株ほど、まばらで太い葉に替える', text: '距離帯は6つ定義してあり、この版で描かれるのは5つ。赤・緑・青が草、黄がすすき。境では背丈を0へ縮めて消し、アルファは使わない。', sec: 9, cam: [12, 16, 17], look: [-90, -56, -120], draw: 'v4layers', st: (k) => ({ troops: false, gv: 1 }) }),
        beat({ lead: '風は、根元を止めて先だけを流す', text: '3D ノイズを風向きへ流し、葉の高さの2乗で先端ほど大きく曲げる。同じ風が木の葉も揺らす。', sec: 7, cam: [4, 1.9, 4], look: [-110, 1, -140], st: () => ({ troops: true }) }),
      ],
      numbers: [['1層目（赤）', '0.20m間隔 260×260 = 67,600', 'world.js grass'], ['2層目（緑）', '0.62m間隔 340×340 = 115,600', 'world.js grass'], ['3層目（青）', '1.90m間隔 380×380 = 144,400', 'world.js grass'], ['すすき（黄）', '1.25m間隔 112×112 = 12,544 と 300×300 = 90,000', 'world.js grass'], ['6つ目の距離帯', '3.1m間隔 340×340。この版では非表示', 'world.js W.update'], ['送る三角形', '10,784,320（捨てる株を含む）', '三角形18・18・15・130・41 × 株数'], ['画質「高」', '一辺の数を √0.5 倍', 'world.js W.setGrass'], ['CPU の仕事', '株ごとの処理は無し', 'world.js']],
      code: { file: 'world.js GRASS_VS', title: '番地から位置を作り、捨てる', text: `int n=int(uG.y); vec2 cell=floor(uCam.xz/uG.x)+vec2(float(gl_InstanceID%n),float(gl_InstanceID/n))-float(n/2);
vec2 h=hash22(cell+float(uKind)*71.), … ; vec2 p=(cell+h)*uG.x; float d=distance(p,uCam.xz),R=uG.x*float(n)*.5;
gl_Position=vec4(0,0,-9,1); … if(d>R||d<uG.z||any(greaterThan(abs(p),uDemInfo.zw*.499))) return;
vec2 uv=mapUV(p); vec3 cov=textureLod(tMask,uv,0.).rgb; float w=textureLod(tWater,uv,0.).r*24.-12.,l=leveeD(uv);
if(w<.7||cov.r<.05) return; … if(road>.4&&h2.x>.06) return;` },
      refs: [{ title: 'Procedural grass rendering', who: 'Faber, Kuth, Meyer, Oberberger（AMD ほか）', where: 'AMD GPUOpen, 2024', url: 'https://gpuopen.com/learn/mesh_shaders/mesh_shaders-procedural_grass_rendering/', same: '配置を保存せず、遠いほど本数を減らして残る葉を太くする', diff: 'あちらはメッシュシェーダー。本作は固定の格子をカメラに追従させ、頂点シェーダーで要らない株を捨てる。1インスタンスは4〜14枚の葉の株', ok: true }], limits: '捨てる株も頂点シェーダーは走る。画面の後ろの株も同じで、視錐カリングは無い（compute と間接描画が無い WebGL2 での割り切り）。6つ目の距離帯（3.1m間隔、128〜527m）は、表示を決める高さの表が5つ分しか無いため、この版では常に非表示（実行して確認）。画質「高」では一辺の数だけが減るため、1層目の外周が約18mへ縮み、2層目の内側（19m）との間に薄い所ができる。' },

    { id: '4-5', title: '稲の刈株', question: 'ばらばらに置いた株を、どうやって田の列にそろえるか', answer: '材質マスクに持つ耕地の角度へ座標を回し、0.6mごとの線へ85%だけ寄せる',
      scene: { t: 9.8, at: [-2342, -497], cam: [9, 4.2, 12], look: [-90, -34, -120], fov: 44, play: true, rate: 1 },
      beats: [
        beat({ lead: '刈り終えた田には、株の列がある', text: '前の章と同じ草の格子。田の中だけ、株が列に並び、隣の田では向きが変わる。', sec: 5, cam: [6, 3.2, 8], look: [-90, -30, -120], st: () => ({ troops: false }) }),
        beat({ lead: 'そろえる前は、ただの散らばり', text: 'ハッシュで置いたままの株（橙）。間隔も列も無く、田ではなく草むらに見える。', sec: 6, cam: [5, 4.2, 7], look: [-85, -48, -115], st: (k) => ({ troops: false, gv: 2, snap: 1 - ss(.1, .5, k) }) }),
        beat({ lead: '0.6mごとの線へ、85%だけ寄せる', text: '水色の線が列の中心。残り15%のずれを残して、手で植えた不ぞろいに見せる。', sec: 8, cam: [3, 4.4, 5], look: [-80, -70, -110], draw: 'v4rows', knobs: ['v4snap'], sweep: { knob: 'v4snap', from: 0, to: 1 }, st: () => ({ troops: false, gv: 2, va: 19 }) }),
        beat({ lead: '列の向きは、地図の画素が持っている', text: 'マスクの G が耕地の角度。株・地面の縞・遠景の濃淡が同じ角度を読むので、近景から遠景まで列がつながる。', sec: 8, cam: [60, 45, 80], look: [-70, -20, -95], draw: 'v4mask', st: (k) => ({ troops: false, grass: true, gv: 2, va: 0, vb: 4, fr: F([-2336, -488], 420 * ss(0, .8, k) ** 1.6 + .1, 1.5), trees: true }) }),
        beat({ lead: '遠くの田は、見る向きで明るさが変わる', text: '株が消えた後も、視線と列のなす角で0.80〜1.20倍する。列に沿って見る田は明るく、横切って見る田は暗い。', sec: 8, cam: [230, 120, 120], look: [-40, 0, -60], st: () => ({ troops: true }) }),
      ],
      numbers: [['列の間隔', '0.6m', 'world.js GRASS_VS'], ['寄せる割合', '0.85', 'world.js GRASS_VS'], ['株の高さの係数', '0.36〜0.58', 'world.js hh'], ['地面の縞の周期', '2π/10.47 = 0.600m', 'world.js row'], ['列の異方性', '0.80〜1.20倍', 'world.js along']],
      code: { file: 'world.js GRASS_VS', title: '列へ寄せる', text: `else if(fld>.5&&!lev){ hh=.36+.22*h2.x; float a=cov.g*2.2-1.,ca=cos(a),sa=sin(a);
  vec2 q=mat2(ca,-sa,sa,ca)*p; q.y=(floor(q.y/.6)+.5)*.6;
  p=mix(p,transpose(mat2(ca,-sa,sa,ca))*q,.85); … if(l<1.3)return; }` },
      refs: [{ title: 'Procedural grass rendering', who: 'Faber, Kuth, Meyer, Oberberger（AMD ほか）', where: 'AMD GPUOpen, 2024', url: 'https://gpuopen.com/learn/mesh_shaders/mesh_shaders-procedural_grass_rendering/', same: '配置を保存せず、遠いほど本数を減らして残る葉を太くする', diff: 'あちらはメッシュシェーダー。本作は固定の格子をカメラに追従させ、頂点シェーダーで要らない株を捨てる。1インスタンスは4〜14枚の葉の株', ok: true }], limits: '列に沿った方向の間隔はそろえていないので、株どうしが重なる所や空く所がある。角度は8bitで、1段が約0.5度。地面の縞は少し蛇行させてあり、株の列とは最大で0.16mほどずれる。向きによる明るさは見た目に合わせた係数で、株の遮蔽を計算したものではない。' },

    { id: '4-6', title: '45万本の木を置く', question: '木は何本あり、一本ごとに何のデータを持つか', answer: '449,981本。1本は RGBA32F の2テクセル＝32バイト。色分け画像と固定の種から、起動時に毎回同じ並びを作る',
      scene: { t: 10.2, at: PT, cam: [-900, 330, -1250], look: [150, 60, 250], fov: 42, play: true, rate: 1 },
      beats: [
        beat({ lead: '山を覆う木は、すべて一本ずつ立っている', text: '南宮山。貼った絵の森ではなく、どの木も位置・大きさ・向き・色を別々に持つ。', sec: 5, cam: [-760, 290, -1100], look: [130, 70, 220], st: () => ({}) }),
        beat({ lead: '木を消して、45万の種をまく', text: '保存しているのは4色の画像1枚（PNG 241KB）。8mの升目ごとに1点を揺らして置き、森の色の上だけを残す。', sec: 9, cam: [-640, 330, -980], look: [160, 60, 280], draw: 'v4seed', big: [() => Math.round(W.treeCount * cl(K * 1.7 - .1)).toLocaleString('en-US'), '本'],
          st: (k) => ({ vb: 1, fr: F([PT[0] - 700, PT[1] - 1000], 9000 * cl(k * 2.2) ** 2 + 1, 12), tg: [0, 0, -FAR, 1], tp: ss(.08, .95, k), troops: false, grass: false }) }),
        beat({ lead: '点のひとつひとつが、木へ変わる', text: '輪の通った所から、点を木の形へ差し替える。杉275,071、赤松81,599、広葉樹67,107、もみじ26,204本。', sec: 9, cam: [-420, 190, -760], look: [230, 80, 380], draw: 'v4kinds', st: (k) => ({ va: 1, vb: 0, fr: F([PT[0] - 420, PT[1] - 760], 9000 * ss(.02, 1, k) ** 2.2 + 1, 10), tg: [PT[0] - 420, PT[1] - 760, 9000 * ss(.02, 1, k) ** 2.2 + 1, 220], tp: 1, troops: false, grass: false }) }),
        beat({ lead: '一本のデータは、32バイト', text: '1テクセル目に x・y・z と倍率、2テクセル目に向き・高さの倍率・色・樹種。色は sRGB 風に√で詰めた24bitを1つの float に入れる。', sec: 10, cam: [-330, 110, -560], look: [-60, 40, -200], draw: 'v4data', st: () => ({ troops: false }) }),
        beat({ lead: '樹種と色づきは、谷ごとにまとまる', text: '樹種は低い周波数の波と乱数、紅葉の進みは尾根の波と標高で決める。一本ずつ勝手に選ぶと、色の点が散って見える。', sec: 8, cam: [-560, 260, -800], look: [150, 60, 260], draw: 'v4kinds', st: (k) => ({ tv: k > .12 && k < .72 ? 2 : 0 }) }),
        beat({ lead: '木を払った所は、一枚の地図で決める', text: '橙が払った範囲。458,545本を並べ終えてから抜くので、残る木の位置も姿も変わらない。地面と草も同じ地図を読む。', sec: 8, cam: [-700, 520, -760], look: [0, 0, 80], draw: 'v4clear', st: (k) => ({ vb: 16, fr: F([PT[0] - 100, PT[1]], 2200 * ss(0, .5, k) ** 1.5 + 1, 10), tg: [0, 0, k < .6 ? -FAR : FAR, 1], trees: k > .6, grass: false, ...(k > .6 ? { tg: [PT[0], PT[1], 5000 * ((k - .6) / .4) ** 2 + 1, 200] } : {}) }) }),
      ],
      numbers: [['本数（最高・極）', () => (W && W.step === 8 ? W.treeCount.toLocaleString('en-US') : '449,981') + '本', '実行して計数（treeStep 8）'], ['本数（高）', '288,177本', '実行して計数（treeStep 10）'], ['本数（軽量）', '158,065本', '実行して計数（treeStep 13.5）'], ['払う前（最高・極）', '458,545本', "W.clear('A', 8) で計数"], ['1本のデータ', '8 float = 32B（RGBA32F×2）', 'world.js buildTrees'], ['全体', '449,981×32B = 14.40MB、テクスチャは2048×448で14.68MB', '実行して確認'], ['描く時に送る量', '番号 iid（float）だけ、1本4B', 'world.js W.lod'], ['塊', '160m四方×4種、空でない物 8,262', '実行して計数'], ['保存する配置データ', '4020×2571、4色 PNG、240,581B', 'data/trees.js']],
      code: { file: 'world.js buildTrees', title: '1本の8つの値', text: `for (let z = -SY / 2; z < SY / 2; z += step) for (let x = -SX / 2; x < SX / 2; x += step) {
  const jx = x + rnd() * step, jz = z + rnd() * step, …
  const forest = G > R * 1.02 && G < 110 && R + G + B < 215, lone = !forest && rnd() < .0007;
  if ((!forest && !lone) || (forest && rnd() < .16)) continue; … }
d.set([x, y, z, s, rnd() * 6.28, hs, e(a[0]) + e(a[1]) * 256 + e(a[2]) * 65536, k], i * 8);
if (cutHere(W.cut, x, z)) { d.fill(0, i * 8, i * 8 + 8); continue; } /* 乱数は使い切ってから抜く */` },
      refs: [], limits: '升目に1本なので、間隔は8mが目安で、もっと密な林は作れない。画質で升目の大きさが変わると、並びが別物になる（固定の種でも、乱数を使う順が変わるため）。現実の植生調査ではなく、斜度と地表の色分けからの割り付け。起動時の生成は CPU の1スレッドで、この PC で0.5〜0.9秒かかった。' },

    { id: '4-7', title: '木の形・インポスター・樹木の影', question: '45万本を、どうやって描き、どうやって影を落とすか', answer: '約103m までは葉の札で組んだ木、その先は256枚から選ぶ2三角形の板。影は太陽から見た板を4段の CSM へ描く',
      scene: { t: 10.4, at: [-3180, 640], cam: [-70, 26, -120], look: [40, 8, 60], fov: 40, play: true, rate: 1 },
      beats: [
        beat({ lead: 'どこからが「板」か、見分けられるか', text: '約103m より先の木は、2つの三角形に貼った絵。近くは1本422〜1,042三角形の立体。', sec: 6, cam: [-56, 22, -100], look: [40, 8, 60], st: () => ({ troops: false }) }),
        beat({ lead: '赤が立体、緑が板。境は点々と混ぜる', text: '切り替えは62+34×lod m（最高で102.8m）。3m 幅の間、両方を描き、補い合うディザで画素を分ける。TAA が均す。', sec: 8, cam: [-4, 24, -24], look: [44, 10, 78], draw: 'v4lod', st: (k) => ({ tv: k > .06 ? 1 : 0, troops: false }) }),
        beat({ lead: '板だと分かるように、向きを止めて回り込む', text: '板の向きを決める視点だけを固定し、カメラを横へ動かした。橙が板の縁。厚みは無く、奥行きは絵と一緒に焼いた値を画素ごとに書き戻している。', sec: 9, cam: [150, 34, -20], look: [40, 8, 70], st: (k) => ({ tv: 4, hold: k > .04, troops: false }) }),
        beat({ lead: '4種の木を、64方向から撮った一枚', text: '16方位×4仰角を起動時に焼く。1マス144×208、4×4 の超解像から縮小。明るさ・葉・色調と被覆、法線と奥行きの2枚組。', sec: 10, cam: [-30, 30, -90], look: [60, 6, 80], draw: 'v4atlas', st: () => ({ troops: false }) }),
        beat({ lead: '画面の木と、選ばれたマスを結ぶ', text: '視線を木の向きへ戻し、方位と仰角で1マスを選ぶ。境目に木ごとの乱数を足し、隣どうしが同時に切り替わるのを防ぐ。', sec: 9, cam: [20, 34, -120], look: [70, 6, 80], draw: 'v4pick', st: () => ({ troops: false }) }),
        beat({ lead: '影は、太陽から見た木の板で描く', text: '影の描画では板を太陽へ向け、太陽の方位と仰角でマスを選ぶ。葉の抜きも同じアルファ。色の付いた所が、左の段の受け持ち。', sec: 10, cam: [-20, 60, -110], look: [50, 0, 60], draw: 'v4shadow', show: { pass: 'v4cas' }, st: () => ({ troops: false }) }),
        beat({ lead: '遠くの山の影は、最後の一枚が受け持つ', text: '段3は盆地全体を1テクセル3.2mで描き、10フレームに1度更新。449,981本の全部が入る。木漏れ日は、遮る葉までの距離で薄める式で足す。', sec: 9, cam: [-420, 260, -520], look: [120, 20, 160], draw: 'v4shadow3', st: () => ({}) }),
      ],
      numbers: [['近い木の三角形', '杉1,042／赤松716／広葉樹540／もみじ422', '実行して計数'], ['板', '2三角形', 'trees.js impQuad'], ['切り替え', '最高102.8m／高89.2m／軽量77.3m／極136.8m、幅3m', 'world.js W.lod: 62+34×lod'], ['アトラス', '2304×3328 RGBA8 ×2枚、ミップ込み約82MB', '16×144, 16×208 から計算'], ['マス', '16方位×4仰角×4種 = 256', 'trees.js IA, IE'], ['影の段0', '近い木は立体（切り替え距離の0.6倍まで）、先は板', 'world.js W.lod'], ['影の段1〜3', 'すべて板', 'world.js W.lod: sh>=1'], ['段0・1の打ち切り', '塊が6,000m より遠ければ描かない', 'world.js W.lod'], ['段3', '半径6,502m、1テクセル3.17m（4096）', '実行して確認'], ['更新', '段0・1は毎、段2は2、段3は10フレームごと', 'engine.js fitCascades'], ['木漏れ日', '0.50·exp(−0.42·遮蔽物までの距離)', 'engine.js LIGHT_FS']],
      code: { file: 'trees.js / engine.js', title: '影では板を太陽へ向ける。葉には漏れ光を足す', text: `#ifdef SHADOW
vec3 d=normalize(uSunDir);
#else
vec3 d=normalize(uCam-ctr);
#endif
… float ai=mod(floor(az+h1*.7+.15),16.),el=asin(clamp(L.y,-1.,1.)),ef=(el-.04)/.47; float ei=clamp(floor(ef+h2*.8+.1),0.,3.);
// engine.js：樹冠の内側へ漏れる光
if(leaf&&sh<1.) sh=mix(.50*exp(-max(shGap,0.)*.42),1.,sh);` },
      refs: [{ title: 'Imposter Baking and Rendering', who: 'Arycama', where: '個人ブログ, 2024', url: 'https://arycama.github.io/2024/10/05/Imposters.html', same: '深度を焼き、画素ごとに奥行きを戻して影や AO と交わらせる', diff: 'あちらは八面体写像と3枚の混合。本作は方位16×仰角4の格子から1枚だけを選び、切り替わる角度を木ごとにずらす', ok: true }], limits: 'マスの間は補間しない。ゆっくり回り込むと、木が一本ずつカチッと向きを変えるのが見える。本画面の板は撮った時の奥行きを画素ごとに書き戻すが、影の板は太陽へ向いた平面のままで、奥行きを持たない。段3は1テクセル3.2mで、木の影の形は残らず、林の縁と山の起伏の濃淡になる。段3の外へ影は落ちない。森の地面は、色マップの側でも暗く描いてある。' },

    { id: '4-8', title: '踏み跡と水', question: '兵が通った跡と、前夜の雨を、地面と草へどう伝えるか', answer: '足の形を上面の1枚へ最大値で書き込み、草の頂点と地面の画素が同じ絵を読む。水は濡れの値一つで増減する',
      scene: { t: 9.4, at: 'fukushima', cam: [22, 7, 26], look: [0, .6, 0], fov: 44, play: true, rate: 1 },
      beats: [
        beat({ lead: '足が着いた所だけ、草が倒れる', text: '姿勢テクスチャの位置と歩行の位相から、片足ずつ跡を付ける。馬は4つの蹄。予告編のカットだけで使う仕組みを、ここで動かしている。', sec: 6, cam: [16, 4.5, 19], look: [-3, .5, -3], st: () => ({}) }),
        beat({ lead: '兵を消すと、踏み跡の地図が見える', text: '90m四方を1536×1536で持つ。1テクセル約5.9cm。水色が倒れた草、橙がのぞいた土。', sec: 8, cam: [18, 16, 22], look: [-2, 0, -2], draw: 'v4tramp', st: (k) => ({ vb: 12, fr: F(trC, 90 * ss(0, .5, k) ** 1.4 + .1, .4), grass: false, troops: false }) }),
        beat({ lead: '同じ一枚を、草と地面が読む', text: '草は背丈を最大84%縮め、乱数の向きへ寝かせる。地面は土の色・へこみ・泥の濡れに使う。書き込みは最大値合成なので、跡は消えない。', sec: 8, cam: [10, 7, 14], look: [-70, -58, -100], draw: 'v4tramp', st: (k) => ({ va: 12, vb: 0, fr: F(trC, 60 * ss(0, .5, k) ** 1.4 + .1, .3), gr: [trC[0], trC[1], 70 * ss(.05, .6, k) ** 1.4 + .1, 3], troops: k > .85 }) }),
        beat({ lead: '前夜の雨は、田と轍に残る', text: '水色が水たまり、紺が濡れた土。畦に囲まれた低い所と轍を、模様の濃淡から選ぶ。', sec: 8, cam: [60, 30, 80], look: [-20, 0, -30], draw: 'v4wet', st: (k) => ({ vb: 13, fr: F(trC, 520 * ss(0, .7, k) ** 1.5 + .1, 1.2), wet: 1, grass: false, troops: false, trees: false }) }),
        beat({ lead: '日が高くなると、同じ式で乾いていく', text: '濡れ uWet を8時の1.00から13時の0.28へ。濡れた分だけ色を暗くして roughness を0.55へ寄せ、水たまりは0.09まで下げて空を映す。', sec: 9, cam: [75, 34, 95], look: [-30, 0, -40], draw: 'v4wetK', st: (k) => ({ wet: mix(1, .28, ss(.1, .85, k)), troops: true }) }),
      ],
      numbers: [['踏み跡マップ', '1536×1536 RGBA8', 'troops.js trRT'], ['範囲', 'この画では90m四方（約5.9cm/px）', 'v04.js → troops.tramp()'], ['人・馬の点の大きさ', '1.7m・4.2m', 'troops.js trMat'], ['草を倒す距離', '90m まで', 'world.js GRASS_VS'], ['地面に出す距離', '220m まで', 'world.js TERR_FS'], ['濡れ', '晴れ以外：8時 1.00 → 13時 0.28', 'main.js uWet'], ['水たまりの距離', '120〜420m で消す', 'world.js pud']],
      code: { file: 'troops.js / world.js', title: '最大値で溜め、草が読む', text: `blending: THREE.CustomBlending, blendEquation: THREE.MaxEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor
// 足ごとの接地。歩行の位相 ph が踏み込みの前後の時だけ押す
float ph=fract(o1.y+(s>0.?0.:.5)+(H&&i>1?.3:0.)); if(o1.z>.4&&abs(ph-.25)>.16) continue;
// world.js：草
vec2 tr=d<90.?tramp(p):vec2(0); float flat_=tr.x*(.75+.5*h.x); hh*=1.-min(.84,flat_*.86);` },
      refs: [], limits: '踏み跡は、通常の再生では範囲を0にして止めてあり、予告編の一部のカットだけで使っている。範囲を動かすと地図を消して描き直すので、カメラが長く移動する本編では跡が途切れる。書き込みは最大値で、草が起き上がる動きは無い。水たまりは水の流れではなく、模様の低い所を選んでいるだけ。' },
  ],

  async setup(k) {
    kit = k; g3 = k.g; W = g3.world; eng = g3.eng; swaps = build(); extras = makePoints(); makeThumbs(); 
    // 差し替え用のプログラムを先に翻訳しておき、章へ入った瞬間の引っかかりを減らす
    install(true); try { const w = eng.warm(); install(false); await Promise.race([w, new Promise((r) => setTimeout(r, 6000))]); } catch (e) { install(false); }
    for (const c of vol.chapters) { k.on('enter:' + c.id, () => { reset(); cur = c; TH.pick.ids = []; TH.dt = null; k.add(extras.tree); extras.grass.forEach((p) => k.add(p)); if (c.id === '4-8') enterTramp(); }); k.on('leave:' + c.id, () => { reset(); if (c.id === '4-8') g3.troops.tramp(0, 0, 0, 0); }); }

    const steps = ['標高', '＋色', '＋材質', '＋畦・川'];
    k.draw('v4steps', (g) => { const s = S(g), n = cl(Math.floor(K * 3.2) + 1, 1, 3), y = SY(g) - 26; steps.forEach((t, i) => { const x = SX(g) + i * 132 * s; g.save(); g.fillStyle = i <= n ? (i === n ? C.or : 'rgba(255,255,255,.75)') : 'rgba(255,255,255,.18)'; g.fillRect(x, y, 122 * s, 4); g.restore(); txt(g, t, x, y + 20, { s: 16 * s, b: i === n, c: i <= n ? '#fff' : 'rgba(255,255,255,.4)' }); });
      const w = 190 * s, x = SX(g), y0 = y + 72; if (n === 1) mapWin(g, 'col', x, y0, w, '色 RGB', C.cy); if (n === 2) mapWin(g, 'mask', x, y0, w, '材質マスク R・G・B', C.cy); if (n === 3) { mapWin(g, 'lev', x, y0, w, '畦の距離 ±8m', C.cy); mapWin(g, 'wat', x, y0 + w * .64 + 48, w, '水の距離 ±12m', C.cy); } });
    k.draw('v4mask', (g) => { const s = S(g), x = SX(g), y = SY(g), w = 220 * s; mapWin(g, 'mask', x, y, w, '材質マスク（輪は今の場所）', C.cy); const v = Math.max(st0.vb, st0.va), L = v === 3 ? [['#f0760d', '田（濃いほど株が強い）'], ['#232527', '陸'], ['#0833c0', '水面']] : v === 4 ? [['#e0a040', '田：列の向き（縞の方向）'], ['#0aa020', '森：被覆率']] : [['#f26b0a', '道の中'], ['#0d8cb8', '縁から2mごと'], ['#1b1c1d', '10m 以上']]; legend(g, L, x, y + w * .64 + 46, v === 3 ? 'R' : v === 4 ? 'G' : 'B'); });
    const frontLabel = (g, l, r) => { // 境界の両側に、どちらが何かを出す
      const [cx, cz, q] = st0.fr, d = st0.dir; if (!d) return; let best = null; for (let i = -90; i <= 90; i++) { const x = cx + d[0] * q - d[1] * i * 3, z = cz + d[1] * q + d[0] * i * 3, p = proj(g, x, H(x, z), z); if (p.on && p.x > g.w * .2 && p.x < g.w * .66 && p.y > g.h * .14 && p.y < g.h * .62 && (!best || Math.abs(p.y - g.h * .3) < Math.abs(best.y - g.h * .3))) best = { ...p, x0: x, z0: z }; } if (!best) return; const e = proj(g, best.x0 + d[0] * 3, H(best.x0, best.z0), best.z0 + d[1] * 3), sg = e.x > best.x ? 1 : -1; txt(g, l, best.x - sg * 16, best.y, { a: sg > 0 ? 'right' : 'left', s: 16, b: 1, c: '#fff' }); txt(g, r, best.x + sg * 16, best.y, { a: sg > 0 ? 'left' : 'right', s: 16, b: 1, c: C.cy }); };
    k.draw('v4dfA', (g) => frontLabel(g, '色を焼く 2.6m/px', '距離を焼く 2.6m/px')); k.draw('v4dfB', (g) => frontLabel(g, '色を焼く 2.6m/px', '距離を焼く 2.6m/px'));
    k.draw('v4dfC', (g) => { const x = SX(g), y = SY(g); K < .6 ? legend(g, [['#ff6b08', '畦の本体（1m 以内）'], ['#0d80ad', '等距離線は1mごと'], ['#1a1b1c', '8m 以上（畦なし）']], x, y, '畦までの距離') : legend(g, [['#e6100a', 'R：帯の境'], ['#0ab81a', 'G：区画の境'], ['#0f38f2', 'B：耕地区の境']], x, y, '3チャンネルの分担'); });
    k.draw('v4sign', (g) => { // 補間の図：符号付きと絶対値
      const s = S(g), w = 360 * s, h = 130 * s, x = SX(g), y0 = SY(g), off = .5 + .42 * Math.sin(K * 9); const px = [0, 1, 2, 3, 4], lev = 1.5 + off * .9; [['符号付きの距離を補間 → 0 が残る', (v) => v - lev, C.cy], ['絶対値を補間 → 底が浮いて途切れる', (v) => Math.abs(v - lev), C.gy]].forEach(([t, f, c], j) => { const y = y0 + j * (h + 52); box(g, x, y, w, h, t, c); const X_ = (v) => x + v / 4 * w, Y = (d) => y + h * .55 - d * h * .20; line(g, [x, Y(0)], [x + w, Y(0)], 'rgba(255,255,255,.35)', 1); const zero = X_(lev); line(g, [zero, y], [zero, y + h], C.or, 1.5, [5, 4]); g.save(); g.strokeStyle = c; g.lineWidth = 3; g.beginPath(); px.forEach((v, i) => { i ? g.lineTo(X_(v), Y(f(v))) : g.moveTo(X_(v), Y(f(v))); }); g.stroke(); g.fillStyle = '#fff'; px.forEach((v) => { g.beginPath(); g.arc(X_(v), Y(f(v)), 4, 0, 7); g.fill(); }); g.restore(); const i = Math.floor(lev), a = f(i), b = f(i + 1), m = j ? Math.min(a, b) : 0; txt(g, j ? `最小 ${(m * 2.6).toFixed(2)}m` : '0 の位置 ＝ 畦', zero + 8, Y(m) - 14, { s: 13, b: 1, c: C.or }); }); txt(g, '白い点が画素の中心（2.6mごと）、橙の破線が本当の畦', x, y0 + 2 * (h + 52) - 18, { s: 13 }); });
    k.draw('v4octA', (g) => frontLabel(g, '固定周期のみ', 'オクターブあり')); // va=0 が外側
    k.draw('v4octB', (g) => { const x = SX(g), y = SY(g); legend(g, C.lod.map((c, i) => [c, `周期 ${[8.5, 17, 34, 68][i]}m`]), x, y, '選ばれた段（4段で一巡）'); const c = g3.camera.position, t = g3.controls.target, d = c.distanceTo(t), px = 2 * Math.tan(g3.camera.fov * Math.PI / 360) / eng.b.h * d; txt(g, `注視点まで ${Math.round(d)}m　1画素 ${px.toFixed(2)}m`, x, y + 108, { s: 14, m: 1, c: C.or }); });
    k.draw('v4grid', (g) => { // 足元の格子の線（0.62m の層を8升ごと）
      const c = g3.controls.target, q = .62 * 4, R = 9; g.save(); g.strokeStyle = 'rgba(89,211,238,.55)'; g.lineWidth = 1; const X0 = Math.floor(c.x / q), Z0 = Math.floor(c.z / q); for (let i = -R; i <= R; i++) for (const s of [0, 1]) { g.beginPath(); let pen = false; for (let j = -R; j <= R; j++) { const x = (X0 + (s ? j : i)) * q, z = (Z0 + (s ? i : j)) * q, p = proj(g, x, H(x, z) + .05, z); if (!p.on) { pen = false; continue; } pen ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y); pen = true; } g.stroke(); } g.restore();
      legend(g, [[C.lod[0], '残した株（1層目）'], [C.lod[1], '残した株（2層目）'], [C.gy, '捨てた株'], [C.cy, '格子（4升ごと）']], SX(g), SY(g), '候補点'); });
    k.draw('v4cull', (g) => { legend(g, [[C.lod[0], '0.20m 間隔の層'], [C.lod[1], '0.62m 間隔の層'], [C.lod[3], 'すすき'], [C.gy, '捨てた株']], SX(g), SY(g), '候補点'); const c = g3.controls.target; let r = null, w = null; for (let a = 0; a < 6.28; a += .1) for (let d = 2; d < 60; d += 1.5) { const x = c.x + Math.cos(a) * d, z = c.z + Math.sin(a) * d, p = proj(g, x, H(x, z), z); if (!p.on || p.y > g.h * .6 || p.x > g.w * .7 || p.x < g.w * .3) continue; if (!r && W.maskAt(x, z)[2] < 60) r = [x, z]; if (!w && W.waterAt(x, z) < -.5) w = [x, z]; } if (r) mark(g, r[0], H(...r), r[1], '道：94%を捨てる', 60, -70); if (w) mark(g, w[0], H(...w) - 1, w[1], '水面：すべて捨てる', -60, -60, C.cy); });
    k.draw('v4layers', (g) => { legend(g, [[C.lod[0], '0〜26m　0.20m間隔'], [C.lod[1], '19〜105m　0.62m間隔'], [C.lod[2], '78〜361m　1.90m間隔'], [C.lod[3], 'すすき 0〜70m・44〜188m']], SX(g), SY(g), '草の層'); });
    k.draw('v4rows', (g) => { legend(g, [['#ff6b0d', '刈株'], [C.cy, '列の中心（0.6mごと）']], SX(g), SY(g)); txt(g, `寄せる割合 ${(X.uSnap.value * 85).toFixed(0)}%`, SX(g), SY(g) + 70, { s: 18, b: 1, c: C.or }); });
    const KN = [['#0d7a57', '杉'], ['#1580d0', '赤松'], ['#d88010', '広葉樹'], ['#dc2a18', 'もみじ']], KC = [['#19f29e', '杉 275,071'], ['#33b8ff', '赤松 81,599'], ['#ffa81f', '広葉樹 67,107'], ['#ff381f', 'もみじ 26,204']];
    k.draw('v4kinds', (g) => { if (st0.tp > 0) legend(g, KC, SX(g), SY(g), '樹種と本数'); else if (st0.tv === 2) legend(g, KN, SX(g), SY(g), '樹種'); });
    k.draw('v4seed', (g) => { legend(g, KC.map(([c, t]) => [c, t.split(' ')[0]]), SX(g), SY(g), '1点＝1本'); });
    k.draw('v4data', (g) => { // 画面の一本と、その2テクセル
      const D = W.treeData; if (!TH.dt || tick - TH.dt.at > (TH.dt.i < 0 ? 6 : 400)) { let b = [1e9, -1]; const c = g3.camera.position; for (const h of W.chunks) { if (h.c.distanceTo(c) > 520) continue; for (let i = h.s; i < h.s + h.n; i++) { const o = i * 8, d = Math.hypot(D[o] - c.x, D[o + 2] - c.z); if (d < 60 || d > 340) continue; const p = proj(g, D[o], D[o + 1] + 8, D[o + 2]); const e = Math.hypot(p.x / g.w - .6, p.y / g.h - .36); if (p.on && e < b[0]) b = [e, i]; } } TH.dt = { at: tick, i: b[1] }; }
      const i = TH.dt.i; if (i < 0) return; const o = i * 8, p = proj(g, D[o], D[o + 1] + 6 * D[o + 3], D[o + 2]), s = S(g), x = SX(g), y = SY(g), cw = 88 * s, ch = 46 * s, col = D[o + 6], rgb = [col % 256, Math.floor(col / 256) % 256, Math.floor(col / 65536)], lin = rgb.map((v) => Math.round(255 * ((v / 255) ** 2) ** (1 / 2.2)));
      const cell = [['x', D[o].toFixed(1)], ['y', D[o + 1].toFixed(1)], ['z', D[o + 2].toFixed(1)], ['倍率', D[o + 3].toFixed(2)], ['向き', D[o + 4].toFixed(2)], ['高さ倍率', D[o + 5].toFixed(2)], ['色 24bit', '#' + rgb.map((v) => v.toString(16).padStart(2, '0')).join('')], ['樹種', ['杉', '赤松', '広葉樹', 'もみじ'][D[o + 7]]]];
      box(g, x, y, cw * 4, ch * 2, `${i.toLocaleString('en-US')} 番の木　RGBA32F × 2 ＝ 32B`, C.cy); cell.forEach(([a, b], j) => { const cx = x + (j % 4) * cw, cy = y + (j >> 2) * ch; if (K * 10 > j * .7) { g.save(); g.fillStyle = j === 6 ? `rgb(${lin})` : j < 4 ? 'rgba(89,211,238,.16)' : 'rgba(255,154,60,.16)'; g.fillRect(cx + 2, cy + 2, cw - 4, ch - 4); g.restore(); txt(g, a, cx + 8, cy + 13 * s, { s: 11 * s, c: '#cfe' }); txt(g, b, cx + 8, cy + 31 * s, { s: 15 * s, b: 1, m: 1 }); } });
      if (p.on) { line(g, [x + cw * 4 + 8, y + ch], [p.x, p.y], C.or, 2); ring(g, p.x, p.y, 16); } });
    k.draw('v4clear', (g) => { legend(g, [['#f26a0c', '木を払った範囲'], ['#0d9ed8', '踏み固めた道']], SX(g), SY(g)); txt(g, '458,545 − 8,564 ＝ 449,981 本', SX(g), SY(g) + 72, { s: 17, b: 1, c: C.or }); });
    k.draw('v4lod', (g) => { legend(g, [[C.lod[0], '立体（422〜1,042三角形）'], [C.lod[1], '板（2三角形）']], SX(g), SY(g), '木の描き分け'); const n = [0, 1].map((l) => W.treeMesh.filter((t) => t.l === l).reduce((a, t) => a + (t.buf.main?.n ?? 0), 0)); txt(g, `立体 ${n[0].toLocaleString('en-US')} 本　板 ${n[1].toLocaleString('en-US')} 本（視錐を通った塊）`, SX(g), SY(g) + 72, { s: 14, b: 1 }); });
    const sheet = (g, th, x, y, h, t, c) => { const w = h * 768 / 1108; box(g, x, y, w, h, t, c); g.drawImage(th.get(100000), x, y, w, h); return w; };
    k.draw('v4atlas', (g) => { // 一枚の上をなぞり、そのマスを大きく出す
      const h = SH(g), y = SY(g), x = SX(g), w = sheet(g, TH.atlas, x, y, h, '16方位 × 4仰角 × 4種 ＝ 256マス', C.cy), n = K * 64, a = Math.floor(n) % 16, sp = Math.min(3, Math.floor(K * 4)), e = Math.floor(K * 16) % 4, row = sp * 4 + e, ah = (h - 30) * .62, aw = ah * 144 / 208; TH.cu.value.set(a, row);
      g.strokeStyle = C.or; g.lineWidth = 2.5; const cx = x + a * w / 16, cy = y + h - (row + 1) * h / 16; g.strokeRect(cx, cy, w / 16, h / 16);
      TH.cell.forEach((c, j) => { const px = x + w + 40 + j * (aw + 26), py = y; if (px + aw > g.w * .78) return; if (!j) line(g, [cx + w / 16, cy + h / 32], [px - 8, py + ah * .5], C.or, 1.5); box(g, px, py, aw, ah, ['明るさ × 葉の色', '法線', '奥行き'][j], j ? C.cy : C.or); g.drawImage(c.get(1), px, py, aw, ah); });
      txt(g, `${['杉', '赤松', '広葉樹', 'もみじ'][sp]}　方位 ${(a * 22.5).toFixed(1)}°　仰角 ${[2.3, 29.2, 56.1, 83.1][e]}°`, x + w + 40, y + ah + 28, { s: 16, b: 1 }); });
    k.draw('v4pick', (g) => { pickCells(g); const h = SH(g), y = SY(g), x = SX(g), w = sheet(g, TH.atlas, x, y, h, '16方位 × 4仰角 × 4種', C.cy), D = W.treeData; TH.pick.ids.forEach((id, i) => { const c = TH.pick.cells[i]; if (!c) return; const o = id * 8, p = proj(g, D[o], D[o + 1] + 6 * D[o + 3], D[o + 2]), cx = x + c[0] * w / 16, cy = y + h - (c[1] + 1) * h / 16; g.strokeStyle = C.or; g.lineWidth = 2.5; g.strokeRect(cx, cy, w / 16, h / 16); if (!p.on) return; line(g, [cx + w / 16, cy + h / 32], [p.x, p.y], C.or, 1.6); ring(g, p.x, p.y, 20); txt(g, `方位${c[0]}・仰角${c[1] % 4}`, p.x + 24, p.y - 14, { s: 13, b: 1 }); }); });
    const shw = (g, c, x, y, w) => { const I = U.uShInfo.value[c]; box(g, x, y, w, w, `段${c}　1テクセル ${I.x < 1 ? (I.x * 100).toFixed(1) + 'cm' : I.x.toFixed(2) + 'm'}`, C.lod[c]); g.drawImage(TH.sh[c].get(c === 3 ? 20 : 5), x, y, w, w); };
    const cnt = (v) => [0, 1].map((l) => W.treeMesh.filter((t) => t.l === l).reduce((a, t) => a + (t.buf[v]?.n ?? 0), 0));
    k.draw('v4shadow', (g) => { const c = Math.min(3, Math.floor(K * 4)), w = Math.min(g.w * .27, SH(g) - 46), x = SX(g), y = SY(g), n = cnt('s' + c); shw(g, c, x, y, w); txt(g, `立体 ${n[0].toLocaleString('en-US')} 本　板 ${n[1].toLocaleString('en-US')} 本`, x, y + w + 20, { s: 15, b: 1 }); txt(g, '太陽から見た深度（陰影は見やすく付けた）', x, y + w + 40, { s: 12, c: C.gy }); });
    k.pass('v4cas', `void main(){ float d=textureLod(tDepth,vUv,0.).r; vec3 c=textureLod(tFinal,vUv,0.).rgb; if(d<1.){ vec3 P=worldPos(vUv,d),s; int q=shCascade(P,s),a=int(min(3.,floor(uK*4.))); float h=q<0?1.:shadow1(P); if(q==a) c=mix(c,segCol(q)*(.25+.75*h),.62); else c=mix(vec3(dot(c,vec3(.3,.6,.1))),c,.25)*.55; } o=vec4(c,1.); }`, {}, { label: 'いまの段が受け持つ範囲' });
    k.draw('v4shadow3', (g) => { const w = Math.min(g.w * .27, SH(g) - 30), x = SX(g), y = SY(g); shw(g, 3, x, y, w); txt(g, `板 ${cnt('s3')[1].toLocaleString('en-US')} 本`, x, y + w + 18, { s: 16, b: 1, c: C.lod[3] }); });
    k.draw('v4tramp', (g) => { const w = Math.min(g.w * .22, SH(g) - 80), x = SX(g), y = SY(g); box(g, x, y, w, w, '踏み跡マップ 1536×1536', C.cy); g.drawImage(TH.tr.get(3), x, y, w, w); legend(g, [['#12b0dc', '倒れた草'], ['#ff6a10', 'のぞいた土']], x, y + w + 22); });
    k.draw('v4wet', (g) => legend(g, [['#0d9ee6', '水たまり（roughness 0.09）'], ['#08296b', '濡れた土']], SX(g), SY(g)));
    k.draw('v4wetK', (g) => { const x = SX(g), y = SY(g), w = 260 * S(g), v = st0.wet ?? 0; box(g, x, y, w, 46, '濡れ uWet', C.cy); g.fillStyle = 'rgba(255,255,255,.15)'; g.fillRect(x, y + 24, w, 10); g.fillStyle = C.cy; g.fillRect(x, y + 24, w * v, 10); txt(g, v.toFixed(2), x, y + 10, { s: 18, b: 1, m: 1 }); });

    k.knob('v4lod', { label: '木を板へ切り替える距離', min: 12, max: 160, step: 1, unit: 'm', get: () => Math.round(62 + 34 * eng.Q.lod), set: (v) => { lodKeep ??= eng.Q.lod; eng.Q.lod = (v - 62) / 34; } });
    k.knob('v4snap', { label: '列へ寄せる割合', min: 0, max: 1, step: .05, get: () => KV.snap, set: (v) => { KV.snap = v; } });
  },
};
let trC = [0, 0];
function enterTramp() { const u = kit.sim().byId.fukushima, L = kit.sim().cohorts.filter((c) => c.n && Math.hypot(c.x - u.x, c.z - u.z) < 600); trC = [u.x, u.z]; g3.troops.tramp(trC[0], trC[1], 90, 0); void L; }
export default vol;
