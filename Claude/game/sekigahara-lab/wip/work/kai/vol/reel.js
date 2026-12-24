// 冒頭のブレークダウン・リール（約76秒）。録画ではなく、動いている本編のフレームをその場で分解する。
// 使い方：
//   import reel from './kaisetsu/reel.js';
//   await reel.play(kit);            // 終わるか、飛ばされるまで待つ。戻り値は 'end' | 'skip'。kit.g（= window.__g）だけを使う
//   reel.stop()                      // 途中で止める（Esc・画面の「とばす」でも止まる）
// 変えた値（uniform、マテリアル、表示、カメラ、時刻、画質以外の設定）は stop() で必ず元へ戻す。
import * as THREE from 'three';
import { Engine, Pass, rt, U, GLSL, GOUT, SHADOWGLSL } from '../engine.js';
import { REST, B as BN } from '../motion.js';

const V3 = THREE.Vector3, V = (x, y, z) => new V3(x, y, z), cl = (k) => Math.max(0, Math.min(1, k)), sm = (a, b, x) => { x = cl((x - a) / (b - a)); return x * x * (3 - 2 * x); }, io = (k) => { k = cl(k); return k < .5 ? 4 * k * k * k : 1 - (-2 * k + 2) ** 3 / 2; }, out = (k) => 1 - (1 - cl(k)) ** 3, mix = (a, b, k) => a + (b - a) * k, xp = (a, b, k) => a * (b / a) ** k;
const FONT = '"Hiragino Mincho ProN","Yu Mincho","YuMincho","Noto Serif CJK JP","Noto Serif JP",serif', SANS = '"Yu Gothic UI","Hiragino Sans","Noto Sans JP",sans-serif';
export const SIM_T = 9.6 * 3600; // 合戦の時刻は 9時36分で通す（日の位置と霧だけを動かす）

// 場面の時刻（秒）
export const S = { face: 0, pull: 2.8, basin: 9.2, stop: 11.6, wire: 14.0, slabs: 19.0, fall: 29.5, build: 30.8, solo: 46.5, mind: 57.0, sun: 66.0, title: 73.0, end: 78.5 };

let R = null; // 実行中の状態

// ───────── シェーダーの差し替え ─────────
const EMIT0 = 'void emit(vec3 w,vec3 pw){ gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); vCur=uVP*vec4(w,1.); vPrv=uPVP*vec4(pw,1.); }';
// 波の内側へ入った物から、地面から生えるように立ち上がる
const EMIT1 = `uniform vec4 uRlA; uniform vec2 uRlB; uniform sampler2D uRlT;
void emit(vec3 w,vec3 pw){ float q=clamp((uRlA.z-distance(w.xz,uRlA.xy))/uRlA.w,0.,1.); if(q<1.){ float g=textureLod(uRlT,w.xz/uRlB+.5,0.).r,k=1.-pow(1.-q,3.); k*=1.+.38*sin(q*3.14159)*(1.-q*.5); float d=(w.y-g)*(k-1.)-(1.-smoothstep(0.,.25,q))*3.; w.y+=d; pw.y+=d; }
  gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); vCur=uVP*vec4(w,1.); vPrv=uPVP*vec4(pw,1.); }`;
const swap = (s, a, b) => { if (!s.includes(a)) throw new Error('reel: 差し替え元が見つからない ' + a.slice(0, 60)); return s.replace(a, () => b); };
const like = (m, vs, fs, extra) => { const q = new (m.isRawShaderMaterial ? THREE.RawShaderMaterial : THREE.ShaderMaterial)({ glslVersion: m.glslVersion, side: m.side, uniforms: { ...m.uniforms, ...extra }, defines: m.defines, vertexShader: vs, fragmentShader: fs, transparent: m.transparent, depthTest: m.depthTest, depthWrite: m.depthWrite, blending: m.blending }); if (m.extensions) q.extensions = m.extensions; q.userData = m.userData; return q; };
const kindOf = (m) => /iid/.test(m.vertexShader) && /tInst/.test(m.vertexShader) ? 'men' : /uClearing/.test(m.vertexShader) && /gl_InstanceID/.test(m.vertexShader) ? 'grass' : /tTree/.test(m.vertexShader) ? 'tree' : /instanceMatrix|in vec3 sc|out vec3 sc/.test(m.vertexShader) ? 'thing' : 'land';

function patchMaterials(st) {
  const E = st.eng, T = U.uTerr, I = U.uTerrInfo.value; st.layer = {}; for (const k of ['men', 'grass', 'tree', 'thing']) st.layer[k] = { value: new THREE.Vector4(0, 0, 1e6, 1) };
  st.solo = { value: new THREE.Vector4(-1, 0, 0, 0) }; st.part = { value: new THREE.Vector4(9, 0, 0, 0) };
  const B = { value: new THREE.Vector2(I.x, I.y) }; st.map = new Map(); st.back = new Map();
  st.adopt = () => E.scene.traverse((o) => { if (!o.isMesh || o.userData.reel) return; const m = o.material; if (st.back.has(m)) return; let q = st.map.get(m);
    if (!q) { const kind = kindOf(m); let vs = m.vertexShader; if (kind !== 'land') vs = swap(vs, EMIT0, EMIT1);
      if (kind === 'men') { vs = swap(vs, 'if(p1.x<=0.) return;', 'if(p1.x<=0.) return; if(uRlS.x>=0.&&abs(float(id)-uRlS.x)>.5) return;'); vs = swap(vs, 'uniform sampler2D tLord;', 'uniform vec4 uRlS,uRlP;\n#ifdef HERO\nin vec4 rlP;\n#endif\nuniform sampler2D tLord;');
        // 部品ごとに飛んできて収まる。rlP：部品の中心と、着る順番（0〜4。0 体 1 布 2〜3 甲冑 3.4 持ち物）
        vs = swap(vs, 'lp*=S*bw; vec2 w=', `lp*=S*bw;
  #ifdef HERO
  if(uRlS.x>=0.){ float q=clamp((uRlP.x-rlP.w)/.30,0.,1.),e=1.-pow(1.-q,3.); if(q<=0.) lp=vec3(0,-40.,0); else if(q<1.){ vec3 dn; vec3 c=place(rlP.xyz,vec3(0,1,0),p1,p2,uAct,seed,dn)*S*bw; vec3 dir=normalize(vec3(c.x,.25+.5*sin(rlP.w*91.),c.z)+vec3(sin(rlP.w*57.),0.,cos(rlP.w*57.))*.35); float a=(1.-e)*(2.5+2.*sin(rlP.w*133.)),ca=cos(a),sa=sin(a); vec3 r=lp-c; r.xz=vec2(ca*r.x+sa*r.z,ca*r.z-sa*r.x); r.xy=vec2(ca*r.x+sa*r.y,ca*r.y-sa*r.x); lp=c+r*(.35+.65*e)+dir*(1.-e)*3.4; } }
  #endif
  vec2 w=`); }
      const L = kind === 'land' ? {} : { uRlA: st.layer[kind], uRlB: B, uRlT: T, uRlS: st.solo, uRlP: st.part }; q = like(m, vs, m.fragmentShader, L); q.userData = m.userData; st.map.set(m, q); st.back.set(q, m); q.rlKind = kind; }
    o.material = q; });
  st.unpatch = () => { E.scene.traverse((o) => { if (o.isMesh && st.back.has(o.material)) o.material = st.back.get(o.material); }); for (const q of st.back.keys()) q.dispose(); };
  st.wireOn = (on) => { for (const q of st.back.keys()) q.wireframe = on; };
}

// ライティングの途中を、世界の上を走る波で一段ずつ足す
function patchLight(st) {
  const p = st.eng.p.light, m = p.mat; let f = m.fragmentShader;
  f = swap(f, 'uniform int uView;', `uniform int uView; uniform vec4 uRo,uRa,uRb,uRc; // uRo：波の中心(x,z)・時刻・線の濃さ、uRa：波の半径 材質/影/光/AO、uRb：霧の量・空の量・漆の透明層・描き残しの明るさ
  float rk(float r,float d){ return r>9e5?1.:smoothstep(r,r*.90-6.,d); }
  float gridl(vec2 q,float w){ vec2 a=abs(fract(q-.5)-.5)/fwidth(q); return clamp(w-min(a.x,a.y),0.,1.); }`);
  f = swap(f, 'if(water)me=0.; float coat=uru?tr:0.; if(uru) tr=0.;', `if(water)me=0.; float coat=uru?tr*uRb.z:0.; if(uru) tr=0.; float rD=distance(P.xz,uRo.xy),kM=rk(uRa.x,rD),kS=rk(uRa.y,rD),kL=rk(uRa.z,rD); vec3 raw=alb; alb=mix(vec3(.30),alb,kM); if(kM<.5){ me=0.; coat=0.; ro=.8; if(!leaf) tr=0.; } water=water&&kM>.5;`);
  f = swap(f, 'float cs=water?0.:crowdShade(P);', 'sh=mix(nl>0.||tr>0.?1.:0.,sh,kS); float cs=water?0.:crowdShade(P)*kS;');
  f = swap(f, '    c+=alb*e.w;', `    if(kL<1.){ float sun=max(uSunCol.y,4.); vec3 fl=alb*sun*(.10+.17*sat(N.y*.5+.5)+.10*sat(dot(N,V)))*mix(1.,.30+.70*sh,kS)*mix(.75+.25*ao,1.,kL); c=mix(fl,c,kL); }
    if(uRo.w>0.&&kM<1.){ float ct=clamp(1.3-abs(fract(P.y/10.-.5)-.5)/fwidth(P.y/10.),0.,1.)*smoothstep(3.,.5,fwidth(P.y/10.)*8.),g=gridl(P.xz/100.,1.2)*smoothstep(7000.,500.,dist); c+=vec3(.16,.62,.85)*(ct*1.0+g*.5)*uRo.w*(1.-kM)*max(uSunCol.y,4.)*.30; }
    c+=alb*e.w;`);
  f = swap(f, '  vec4 v=upVol(vUv,z);', `  if(d>=1.) c*=uRb.y; else { float D=distance(P.xz,uRo.xy); vec3 g=vec3(0); float s=max(uSunCol.y,4.)*.55; for(int i=0;i<4;i++){ float r=i==0?uRa.x:i==1?uRa.y:i==2?uRa.z:uRc.x; if(r>1.&&r<9e5){ float w=max(r*.012,.35),q=(D-r)/w; g+=(i==0?vec3(.35,.85,1.):i==1?vec3(.35,.45,1.):i==2?vec3(1.,.78,.36):vec3(.55,1.,.75))*(exp(-q*q)+(q<0.?exp(q*.22)*.16:0.)); } } c+=g*s*uRc.y; }
  vec4 v=upVol(vUv,z); v=vec4(v.rgb,v.a); v.rgb*=uRb.x; v.a=mix(1.,v.a,uRb.x); if(d>=1.) v.rgb*=uRb.y;`);
  st.Ro = { value: new THREE.Vector4(0, 0, 0, 0) }; st.Ra = { value: new THREE.Vector4(1e6, 1e6, 1e6, 1e6) }; st.Rb = { value: new THREE.Vector4(1, 1, 1, 1) }; st.Rc = { value: new THREE.Vector4(1e6, 1, 0, 0) };
  const q = like(m, m.vertexShader, f, { uRo: st.Ro, uRa: st.Ra, uRb: st.Rb, uRc: st.Rc }), mesh = p.scene.children[0]; mesh.material = q; st.lightBack = () => { mesh.material = m; q.dispose(); };
}

// ───────── 重ね方（画面へ出す最後の一枚） ─────────
const POS = 'uniform mat4 uInvVP; uniform vec3 uCam; vec3 wp(vec2 uv,float d){vec4 p=uInvVP*vec4(vec3(uv,d)*2.-1.,1.);return p.xyz/p.w;}\n';
const COMP_FS = POS + `uniform sampler2D tF,tD,tW,tWD; uniform vec2 uRes; uniform vec4 uC,uK,uL; uniform vec3 uS; uniform float uTm;
// uC：線の波 (x,z,半径,濃さ)、uK：(線の後ろの画の残し方, 白飛び, 暗さ, 灰の量)、uS：一人を囲む円 (x,z,効き)
float lz(float d){ return 1./max(1e-7,1.-d); }
void main(){ vec3 c=textureLod(tF,vUv,0.).rgb; float d=textureLod(tD,vUv,0.).r; vec3 P=wp(vUv,min(d,.999999)); bool sky=d>=1.;
  if(uK.w>0.){ float l=dot(c,vec3(.3,.6,.1)); c=mix(c,vec3(l)*vec3(.80,.92,1.05),uK.w); }
  if(uC.w>0.){ float D=sky?3e4*(1.-.9*clamp(vUv.y,0.,1.)):distance(P.xz,uC.xy),e=hash12(floor(vUv*uRes/3.))*.10-.05,k=smoothstep(uC.z,uC.z*.86-3.,D*(1.+e))*uC.w; vec3 bg=c*uK.x*vec3(.42,.62,.85)+vec3(.004,.010,.020); vec2 px=1./uRes; vec3 a=vec3(0); float hit=0.;
    float z0=lz(d); for(int i=0;i<5;i++){ vec2 o=i==0?vec2(0):i==1?vec2(1,0):i==2?vec2(-1,0):i==3?vec2(0,1):vec2(0,-1); float w=textureLod(tWD,vUv+o*px,0.).r; if(w<1.){ float zz=lz(textureLod(tD,vUv+o*px,0.).r); float v=lz(w)<zz*1.012+.02?1.:.10; vec4 t=textureLod(tW,vUv+o*px,0.); vec3 q=t.rgb; float m=max(q.r,max(q.g,q.b)); q=mix(vec3(.30,.75,1.),q/max(m,.05),.62); float g=v*(i==0?1.:.22); a+=q*g; hit+=g; } }
    float lu=0.; for(int i=0;i<8;i++){ float g=float(i)*.785; lu+=dot(textureLod(tF,vUv+vec2(cos(g),sin(g))*3./uRes,0.).rgb,vec3(.3,.6,.1)); } lu*=.125; vec3 w=bg+min(a,vec3(1.15))*(.10+1.15*lu)*(.70*exp(-max(D-60.,0.)/2600.)+.30); c=mix(c,w,k); float ed=(D*(1.+e)-uC.z)/max(uC.z*.02,.5); if(!sky) c+=vec3(.35,.80,1.)*exp(-ed*ed)*uC.w*.9; }
  if(uS.z>0.){ float r=distance(P.xz,uS.xy),m=sky?0.:smoothstep(3.6,2.1,r); vec2 q=vUv-vec2(.5,.45); vec3 bg=mix(vec3(.050,.058,.072),vec3(.010,.012,.017),clamp(length(q*vec2(1.5,1.))*1.5,0.,1.)); if(!sky){ float g=distance(P.xz,uS.xy); bg+=vec3(.10,.28,.36)*(1.-smoothstep(0.,1.6,abs(fract(g*.5)-.5)/max(fwidth(g*.5),1e-4)-.0))*exp(-g*.10)*.55; } c=mix(c,mix(bg,c,m),uS.z); }
  c=c*(1.-uK.z)+uK.y; o=vec4(c,1.); }`;
const SHADE_FS = POS + SHADOWGLSL + 'uniform vec3 uSunDir; uniform sampler2D tD,tN; uniform float uFrame; void main(){ float d=textureLod(tD,vUv,0.).r; if(d>=1.){o=vec4(1);return;} vec3 P=wp(vUv,d),N=normalize(textureLod(tN,vUv,0.).xyz); o=vec4(vec3(dot(N,uSunDir)>0.?shadowPCSS(P,N,uSunDir,ign(gl_FragCoord.xy,uFrame),8):0.),1.); }';
// 板に貼る絵。最後の一枚が完成画
const SLAB = [['深度', 'DEPTH 32F'], ['法線', 'NORMAL 16F'], ['色', '√ALBEDO 8bit'], ['動きベクトル', 'MOTION 16F'], ['AO', '1/2 RES'], ['影', 'CSM × 4 + PCSS'], ['霧・硝煙・雲', 'RAYMARCH'], ['完成画', 'FINAL']];
const SLAB_FS = `precision highp float; precision highp sampler2D; in vec2 u; out vec4 o; uniform sampler2D tT; uniform int uM; uniform float uA,uE,uHi; uniform vec2 uPx;
vec3 hue(float a){ return .5+.5*cos(6.2831*(a+vec3(0.,.33,.67))); }
void main(){ vec4 t=textureLod(tT,u,0.); vec3 c=t.rgb; if(uM==0){ float z=1./max(1e-7,1.-t.r),k=t.r>=1.?1.:clamp(log2(z)/12.,0.,1.); k=t.r>=1.?1.:1.-exp(-(1./max(1.-t.r,1e-6))*.0035*1.); c=mix(vec3(.98,.95,.80),vec3(.10,.05,.28),pow(k,.6)); c=mix(c,vec3(.85,.35,.30),smoothstep(.0,.35,k)*smoothstep(.8,.35,k)*.55); if(t.r>=1.) c=vec3(.02,.02,.05); }
  else if(uM==1) c=dot(c,c)<.01?vec3(.02,.02,.05):normalize(c)*.5+.5; else if(uM==2) c=dot(c,c)<1e-5?vec3(.02,.02,.05):pow(c*c,vec3(1./2.2))*1.08; else if(uM==3){ float m=length(t.xy); c=hue(atan(t.y,t.x)/6.2831)*clamp(pow(m*260.,.6),0.,1.)*.92+.04; } else if(uM==4) c=vec3(t.r); else if(uM==5) c=mix(vec3(.05,.07,.16),vec3(1.,.95,.82),t.r); else if(uM==6){ c=t.rgb*.16; c=c/(1.+c)*1.7; c=pow(c,vec3(1./2.2)); }
  vec2 e=min(u,1.-u)/uPx; float b=1.-smoothstep(0.,1.,min(e.x,e.y)); c=c*(1.+uHi*.10)+b*uE*vec3(.45,.85,1.)*(.5+uHi); o=vec4(c,uA); }`;

// 光る線。始点から終点へ弧を描き、頭から尾へ光が流れる
const RIB_VS = `precision highp float; in vec3 iA,iB; in vec4 iC; in vec3 iH; uniform vec2 uR; uniform float uG,uW,uTm; out vec4 rc; out vec2 ru; 
void main(){ float t=position.x,h=iH.x,g=clamp(uG*1.35-iH.y*.35,0.,1.); vec3 a=mix(iA,iB,t*g); a.y+=h*4.*(t*g)*(1.-t*g); vec3 b=mix(iA,iB,min(1.,t*g+.02)); b.y+=h*4.*min(1.,t*g+.02)*(1.-min(1.,t*g+.02)); vec4 p=projectionMatrix*viewMatrix*vec4(a,1.),q=projectionMatrix*viewMatrix*vec4(b,1.); if(p.w<.3||q.w<.3){ gl_Position=vec4(0,0,9,1); return; }
 vec2 d=normalize((q.xy/q.w-p.xy/p.w)*uR+1e-5); float w=uW*iH.z; p.xy+=vec2(-d.y,d.x)*position.y*w/uR*2.*p.w; gl_Position=p; gl_Position.z=0.; rc=iC; ru=vec2(t-uTm*.55-iH.y,position.y); }`;
const RIB_FS = 'precision highp float; in vec4 rc; in vec2 ru; out vec4 o; void main(){ float s=exp(-ru.y*ru.y*5.),k=exp(-ru.y*ru.y*60.),f=pow(fract(ru.x),6.); o=vec4((rc.rgb*(s*.55+f*s*.9)+vec3(1)*k*(.20+.8*f))*rc.a,1.); }';
function ribbons(max) {
  const n = 14, P = [], I = []; for (let i = 0; i <= n; i++) P.push(i / n, -1, 0, i / n, 1, 0); for (let i = 0; i < n; i++) { const a = i * 2; I.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
  const g = new THREE.InstancedBufferGeometry(); g.setIndex(I); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); const at = {}; for (const [k, s] of [['iA', 3], ['iB', 3], ['iC', 4], ['iH', 3]]) g.setAttribute(k, at[k] = new THREE.InstancedBufferAttribute(new Float32Array(max * s), s).setUsage(THREE.DynamicDrawUsage));
  const u = { uR: { value: new THREE.Vector2(1, 1) }, uG: { value: 1 }, uW: { value: 2 }, uTm: { value: 0 } }, m = new THREE.Mesh(g, new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: RIB_VS, fragmentShader: RIB_FS, uniforms: u, transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor })); m.frustumCulled = false; m.visible = false; let c = 0;
  return { m, u, begin() { c = 0; }, add(a, b, col, al, h = 0, ph = 0, w = 1) { if (c >= max) return; at.iA.array.set(a, c * 3); at.iB.array.set(b, c * 3); at.iC.array.set([col[0], col[1], col[2], al], c * 4); at.iH.array.set([h, ph, w], c * 3); c++; }, end() { g._maxInstanceCount = undefined; g.instanceCount = c; m.visible = c > 0; for (const k in at) at[k].needsUpdate = true; return c; } };
}

// ───────── 一人を部品に分ける ─────────
// 面のつながりから部品を拾い、体→布→甲冑→持ち物の順に番号を振る
function splitParts(geo) {
  if (geo.attributes.rlP) return geo.userData.rl; const ix = geo.index.array, p = geo.attributes.position, a0 = geo.attributes.a0, bn = geo.attributes.bn, n = p.count, f = new Uint32Array(n); for (let i = 0; i < n; i++) f[i] = i; const find = (a) => { while (f[a] !== a) { f[a] = f[f[a]]; a = f[a]; } return a; };
  for (let i = 0; i < ix.length; i += 3) { const a = find(ix[i]), b = find(ix[i + 1]); if (a !== b) f[b] = a; const c = find(ix[i + 2]), d = find(a); if (c !== d) f[c] = d; }
  // 重なる角（法線だけが違う）もつなぐ
  const key = new Map(); for (let i = 0; i < n; i++) { const k = `${p.getX(i).toFixed(4)},${p.getY(i).toFixed(4)},${p.getZ(i).toFixed(4)},${a0.getX(i)},${a0.getZ(i)}`, j = key.get(k); if (j === undefined) key.set(k, i); else { const a = find(i), b = find(j); if (a !== b) f[a] = b; } }
  const C = new Map(); for (let i = 0; i < n; i++) { const r = find(i); let c = C.get(r); if (!c) C.set(r, c = { n: 0, x: 0, y: 0, z: 0, i, kind: Math.round(a0.getZ(i)), arm: a0.getX(i) > .5, flag: a0.getY(i) > .5, bone: Math.round(bn.getX(i)), skin: 0 }); c.n++; c.x += p.getX(i); c.y += p.getY(i); c.z += p.getZ(i); }
  const L = [...C.values()]; for (const c of L) { c.x /= c.n; c.y /= c.n; c.z /= c.n; c.g = [1, 2, 4, 22, 23, 8, 9].includes(c.kind) && c.bone < 15 && !c.arm ? 0 : c.bone >= 15 || c.kind === 5 || c.flag ? 3 : c.kind === 3 && !c.arm ? 1 : 2; }
  const by = [0, 1, 2, 3].map((g) => L.filter((c) => c.g === g).sort((a, b) => g === 2 ? a.y - b.y : a.i - b.i)); by.forEach((l, g) => l.forEach((c, i) => { const u = l.length > 1 ? i / (l.length - 1) : 0; c.w = [0 + u * .35, 1 + u * .35, 2 + u * 1.25, 3.55 + u * .25][g]; }));
  const o = new Float32Array(n * 4); for (let i = 0; i < n; i++) { const c = C.get(find(i)); o.set([c.x, c.y, c.z, c.w], i * 4); } geo.setAttribute('rlP', new THREE.BufferAttribute(o, 4)); return geo.userData.rl = { parts: L.length, tris: ix.length / 3, by: by.map((l) => l.length) };
}
// 骨は、同じ頂点シェーダーに骨の形の部品を渡して、同じ姿勢で動かす
function boneMesh(st, hero) {
  const P = [], NN = [], BB = [], seg = [[0, 1], [1, 2], [2, [0, 1.70, 0]], [1, 3], [3, 4], [4, 5], [5, [.20, .66, .02]], [1, 6], [6, 7], [7, 8], [8, [-.20, .66, .02]], [0, 9], [9, 10], [10, 11], [11, [.095, .03, .16]], [0, 12], [12, 13], [13, 14], [14, [-.095, .03, .16]]], at = (q) => V(...(Array.isArray(q) ? q : REST[q])), tri = (a, b, c, bo) => { const n = V().subVectors(b, a).cross(V().subVectors(c, a)).normalize(); for (const v of [a, b, c]) { P.push(v.x, v.y, v.z); NN.push(n.x, n.y, n.z); BB.push(bo, bo, 0); } };
  for (const [i, j] of seg) { const a = at(i), b = at(j), d = b.clone().sub(a), L = d.length(); d.normalize(); const s = V(d.y, d.z, d.x).cross(d).normalize(), t = d.clone().cross(s), r = Math.min(.034, L * .16), m = a.clone().addScaledVector(d, L * .18), q = [0, 1, 2, 3].map((k) => m.clone().addScaledVector(s, Math.cos(k * Math.PI / 2) * r).addScaledVector(t, Math.sin(k * Math.PI / 2) * r)); for (let k = 0; k < 4; k++) { tri(a, q[(k + 1) % 4], q[k], i); tri(b, q[k], q[(k + 1) % 4], i); }
    const o = new THREE.IcosahedronGeometry(.026, 1).attributes.position; for (let k = 0; k < o.count; k += 3) tri(...[0, 1, 2].map((e) => V(o.getX(k + e), o.getY(k + e), o.getZ(k + e)).add(a)), i); }
  const g = new THREE.InstancedBufferGeometry(), n = P.length / 3; g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(NN, 3)); g.setAttribute('bn', new THREE.Float32BufferAttribute(BB, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(n * 3).fill(1), 3)); g.setAttribute('a0', new THREE.Float32BufferAttribute(new Float32Array(n * 4), 4)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(n * 2), 2)); g.setAttribute('rlP', new THREE.Float32BufferAttribute(new Float32Array(n * 4).fill(-9), 4)); g.setAttribute('iid', new THREE.InstancedBufferAttribute(new Float32Array([0]), 1)); g.instanceCount = 1;
  const src = st.map.get(hero) ?? hero, m = like(src, src.vertexShader, GLSL + GOUT + 'in vec3 vn; uniform float uBo; void main(){ gbuf(vec3(.25,.85,1.),normalize(vn),.6,0.,0.,uBo); }', { uBo: st.bo = { value: 6 } }); m.userData = {}; const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.visible = false; o.userData.reel = 1; o.userData.shMax = -1; return o;
}

// ───────── 本体 ─────────
const LAYERS = ['地形', '材質', '草', '木', '兵', '影', '光', '霧', '雲', '仕上げ'];
const css = `body.reel>*:not(#view):not(#reelCv):not(#reelSkip):not(script):not(style){visibility:hidden!important} #reelCv{position:fixed;inset:0;width:100vw;height:100vh;z-index:9998;pointer-events:none} #reelSkip{position:fixed;right:22px;top:18px;z-index:9999;font:14px ${SANS};color:#e8eef2;background:rgba(8,12,16,.42);border:1px solid rgba(220,235,245,.35);border-radius:4px;padding:7px 16px;cursor:pointer;letter-spacing:.08em} #reelSkip:hover{background:rgba(40,60,76,.7)}`;

function open(kit, opt) {
  const g = kit.g, eng = g.eng, st = { kit, g, eng, r: eng.r, cam: g.camera, tg: g.controls.target, t: opt.from ?? 0, ev: {}, opt, big: 0 };
  const { play, controls, troops, camera } = g; st.keep = { playing: play.playing, speed: play.speed, auto: play.autoCam, simT: play.gameT, pos: camera.position.clone(), tg: controls.target.clone(), fov: camera.fov, on: controls.enabled, fx: eng.fx.visible, splat: eng.splat.visible, late: eng.late.visible, bare: troops.bare, max: troops.agents.max, blur: eng.blur, view: eng.view, snd: 0, thinW: troops.smoke.thin.w, far: 1, still: troops.agents.still, expBias: eng.expBias };
  const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k) ? [o[k]] : null; st.hook = [[controls, 'update', own(controls, 'update')], [eng.p.final, 'run', own(eng.p.final, 'run')], [eng, 'render', own(eng, 'render')]];
  const snd = window.__snd; if (snd?.prelude) { st.hook.push([snd, 'prelude', own(snd, 'prelude')]); st.pre0 = snd.prelude; snd.prelude = () => {}; } // 冒頭の曲を流し、題字で一打入れて締める
  st.css = document.createElement('style'); st.css.textContent = css; st.cv = document.createElement('canvas'); st.cv.id = 'reelCv'; st.skip = document.createElement('button'); st.skip.id = 'reelSkip'; st.skip.type = 'button'; st.skip.textContent = 'とばす'; st.skip.onclick = () => stop('skip'); st.key = (e) => { if (e.code === 'Escape' || e.code === 'Enter') { e.preventDefault(); e.stopImmediatePropagation(); stop('skip'); } }; addEventListener('keydown', st.key, true);
  document.head.append(st.css); document.body.append(st.cv, st.skip); document.body.classList.add('reel'); return st;
}

async function prepare(st) {
  const { g, eng, r, cam } = st, { play, troops, controls } = g; play.autoCam = false; controls.enabled = false; eng.view = 0; if (cam.fov !== 40) { cam.fov = 40; cam.updateProjectionMatrix(); }
  const SM = window.__sim, C0 = [-2640, -190]; play.speed = 1; cam.position.set(C0[0] + 30, g.heightAt(C0[0], C0[1]) + 14, C0[1] + 10); st.tg.set(C0[0], g.heightAt(...C0) + 2, C0[1]); cam.lookAt(st.tg);
  await window.__seek(SIM_T, false); play.autoCam = false; play.speed = 1; play.playing = true; st.SIM = SM();
  // 注視する場所：両軍が触れている隊のうち、いちばん混み合っている所
  const on = st.SIM.cohorts.filter((c) => c.n && c.phase === 'contact'); let best = null; for (const c of on) { let w = 0, e = 0; for (const d of on) { const q = Math.hypot(c.x - d.x, c.z - d.z); if (q < 60) { const v = (1 - q / 60) * d.n; st.SIM.byId[d.company.unit.id]?.side === 'W' ? w += v : e += v; } } let s = Math.min(w, e); const tr = g.world.treeObstacles.filter((t) => Math.hypot(t.x - c.x, t.z - c.z) < 45).length; s -= tr * 14; if (!best || s > best.s) best = { s, c, tr }; } st.F = [best.c.x, best.c.z]; st.G = g.heightAt(...st.F); st.info = { F: st.F.map(Math.round), trees: best.tr };
  patchMaterials(st); patchLight(st); st.adopt(); const HM = []; eng.scene.traverse((o) => { if (o.isMesh && o.material.defines?.HERO !== undefined) HM.push(o); }); st.hero = HM[0]; st.parts = splitParts(st.hero.geometry); st.bones = boneMesh(st, st.map.size && [...st.map.keys()].find((m) => m.defines?.HERO !== undefined)); eng.scene.add(st.bones);
  const b = eng.b; st.fin = rt(b.w, b.h, { type: THREE.UnsignedByteType }); st.wgb = eng.makeGB(b.w, b.h); st.shd = rt(b.w / 2, b.h / 2, { type: THREE.UnsignedByteType }); const T = () => ({ value: null });
  st.comp = new Pass(COMP_FS, { tF: T(), tD: T(), tW: T(), tWD: T(), uC: { value: new THREE.Vector4() }, uK: { value: new THREE.Vector4(1, 0, 0, 0) }, uL: { value: new THREE.Vector4() }, uS: { value: new V3() }, uTm: { value: 0 } }); st.shade = new Pass(SHADE_FS, { tD: T(), tN: T() });
  st.ov = new THREE.Scene(); st.rib = ribbons(4200); st.ov.add(st.rib.m); st.rib2 = ribbons(5200); st.ov.add(st.rib2.m);
  st.sl = { s: new THREE.Scene(), c: new THREE.PerspectiveCamera(30, 16 / 9, .05, 50), m: [] }; for (let i = 0; i < 8; i++) { const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide, vertexShader: 'out vec2 u; void main(){ u=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: SLAB_FS, uniforms: { tT: T(), uM: { value: i }, uA: { value: 1 }, uE: { value: 1 }, uHi: { value: 0 }, uPx: { value: new THREE.Vector2(.002, .003) } } })); m.renderOrder = i; m.frustumCulled = false; st.sl.s.add(m); st.sl.m.push(m); }
  const P0 = Pass.prototype.run, FN = eng.p.final; FN.run = (q, target) => { if (target || R !== st || !st.live) return P0.call(FN, q, target); P0.call(FN, q, st.fin); compose(st, dt0); }; let dt0 = 0; eng.render = (dt, gd, still) => Engine.prototype.render.call(eng, dt, gd, still); controls.update = () => { st.last = performance.now(); if (R !== st || !st.live) return false; st.adopt(); step(st); return true; };
  // 先に翻訳する。線の番号づけも、ここで一度描いて済ませる
  const keepT = r.getRenderTarget(); st.solo.value.x = -1; st.bones.visible = true; r.setRenderTarget(eng.b.gb); await r.compileAsync(eng.scene, cam).catch(() => {}); r.setRenderTarget(eng.b.hdr); await r.compileAsync(eng.p.light.scene, cam).catch(() => {}); r.setRenderTarget(null); for (const s of [st.comp.scene, st.shade.scene, st.sl.s, st.ov]) await r.compileAsync(s, cam).catch(() => {}); st.bones.visible = false; r.setRenderTarget(keepT);
  st.wireOn(true); r.setRenderTarget(st.wgb); r.render(eng.scene, cam); st.wireOn(false); r.setRenderTarget(keepT);
  { const q = ['toyohisa', 'shimazu', 'otani', 'ukita_rear'].map((id) => st.SIM.byId[id]).find((u) => u?.cohorts?.some((c) => c.n)), cs = q?.cohorts.filter((c) => c.n && c.phase !== 'contact') ?? []; const w = cs.map((c) => [c.x, c.z]); st.calm = w.length ? w.sort((a, b) => b[0] - a[0])[Math.floor(w.length * .25)] : st.F; st.pre = 45; }
  g.troops.bare = { x: 0, z: 0, r: 1e5 }; // 倒れた兵は、この映像では映さない
  st.live = true; st.ready = true;
}

// 出来事を一度だけ
const az5 = (u, y) => y - .75 + 1.45 * io(u / 8.8) + (u < 6.3 ? mix(1.15, 1.9, sm(4.5, 6.3, u)) : mix(1.9, -1.9, io((u - 6.3) / 2.7)));
const opt0 = (st) => st.opt.from ?? 0;
const once = (st, k, f) => { if (st.t >= S[k] && !st.ev[k]) { st.ev[k] = true; f?.(); } };
const keys = (x, K) => { if (x <= K[0][0]) return K[0][1]; for (let i = 1; i < K.length; i++) if (x < K[i][0]) return mix(K[i - 1][1], K[i][1], sm(K[i - 1][0], K[i][0], x)); return K.at(-1)[1]; };
const env = (st, h) => { const D = U.uSunDir.value, az = (95 + (h - 7) / 10 * 160) * Math.PI / 180, el = Math.max(3, 42 - Math.abs(h - 11.8) * 7.5) * Math.PI / 180; D.set(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el)); const am = 1 - sm(7.5, 10.5, h), pm = sm(12.8, 16.6, h), mist = 1 - sm(7.9, 9.4, h), dens = h < 7.93 ? .00024 : h < 9 ? .00024 - .0001 * (h - 7.93) / 1.07 : .00014; U.uFogP.value.set(dens / .00014 * (.000019 + .000032 * am + .000026 * pm) + mist * .00004, mist * .0085, 19 + mist * 6, 420 + pm * 200); U.uCloud.value.set(.47 + .10 * am + .05 * pm, .55, h * 60, 0); st.eng.haze = 1 + am * .9 + pm * 1.3; st.eng.p.final.u.uWarm.value = .35 + .4 * am + .8 * pm; };

function pickFace(st, at = st.F, calm = false) { // 前が開けていて、立ち止まっている西軍の足軽
  const A = st.g.troops.agents.all(), side = (a) => st.SIM.byId[a.G?.g.company.unit.id]?.side; let best = null; for (const a of A) { if (![0, 5].includes(a.type) || a.ex < .9 || a.st === 'dead' || a.type !== 0) continue; const f = [Math.sin(a.yaw), Math.cos(a.yaw)]; let s = (a.sv ?? 0) * 3 + (a.st === 'support' || a.st === 'form' ? 0 : 3) + (side(a) === 'W' ? 0 : 2.5) + Math.hypot(a.x - at[0], a.z - at[1]) * .05 + (calm ? 0 : a.st === 'meas' ? -2 : 0) + Math.abs(f[0] - .8) * 2.5; for (const b of A) if (b !== a) { const dx = b.x - a.x, dz = b.z - a.z, u = dx * f[0] + dz * f[1], v = Math.abs(dx * f[1] - dz * f[0]); if (u > .2 && u < 9 && v < 1.0 + u * .28) s += (calm ? 5 : 1) * (1 - u / 10); } if (!best || s < best.s) best = { s, a }; } return best?.a; }

function step(st) {
  const { g, eng, cam, tg, kit } = st, H = g.heightAt, dt = Math.min(.1, window.__dt ?? ((st.now = performance.now()) - (st.prev ?? st.now)) / 1000); st.prev = st.now; st.t += dt; const t = st.t, play = g.play, SC = g.troops.agents.S?.() ?? 1.6, F = st.F, G = st.G, L = st.layer, big = 1e6; st.dt = dt;
  if (t >= S.end) { stop('end'); return; }
  if (st.pre0 && !st.hit) { try { if (t < S.title) st.pre0(true); else { st.hit = 1; st.pre0(false, true); } } catch { st.hit = 1; } }
  // 毎コマ、まず素の状態に戻してから場面の値を入れる
  eng.expBias = st.keep.expBias; let hour = 9.6, fov = 40, fog = 1, sky = 1, frozen = false; for (const k in L) L[k].value.set(F[0], F[1], big, 1); st.solo.value.x = -1; st.part.value.x = 9; st.Ro.value.set(F[0], F[1], t, 0); st.Ra.value.set(big, big, big, big); st.Rb.value.set(1, 1, 1, 1); st.Rc.value.set(big, 1, 0, 0); const cu = st.comp.u; cu.uC.value.set(F[0], F[1], 0, 0); cu.uK.value.set(1, 0, 0, 0); cu.uS.value.set(0, 0, 0); st.bones.visible = false; st.mode = 'comp'; eng.fx.visible = true; eng.splat.visible = true; eng.late.visible = true; st.rib.m.visible = st.rib2.m.visible = false; g.troops.smoke.thin.w = 0; eng.p.light.u.uAOon.value = 1;
  if (st.pre > 0) { st.pre--; st.t = opt0(st); const c = st.calm; cam.position.set(c[0] + 14, H(c[0] + 14, c[1]) + 6, c[1] + 4); tg.set(c[0], H(...c) + 2, c[1]); cam.lookAt(tg); play.playing = true; play.speed = 2.16; return; }
  const P = (x, y, z) => cam.position.set(x, Math.max(y, H(x, z) + .35), z), Q = (x, y, z) => tg.set(x, y, z);
  // ── 1 顔から17万人へ
  const face = (t) => {
    if (!st.man) { st.man = pickFace(st, st.calm, true); if (st.man) { const m = st.man; st.m0 = { x: m.x, z: m.z, yaw: m.yaw }; g.troops.agents.hold({ x: m.x, z: m.z, r: 34 }); } else st.m0 = { x: F[0], z: F[1], yaw: 1.5 }; }
    const m = st.m0, a = st.man, k = 1 - Math.exp(-dt * 5); if (a && t < S.pull + 1) { m.x += (a.x - m.x) * k; m.z += (a.z - m.z) * k; m.yaw += Math.atan2(Math.sin(a.yaw - m.yaw), Math.cos(a.yaw - m.yaw)) * k * .6; }
    const y0 = H(m.x, m.z), e = cl((t - S.pull) / (S.basin - S.pull)), q = e * e * (3 - 2 * e) * .35 + io(e) * .65, d = xp((1.02 - .10 * sm(0, S.pull, t)) * SC / 1.6, 4700, q), az1 = 1.95, az = m.yaw + .30 - .10 * t / 3 * (1 - e) + Math.atan2(Math.sin(az1 - m.yaw - .3), Math.cos(az1 - m.yaw - .3)) * sm(.12, .9, e) + .05 * Math.max(0, t - S.basin) * .25, el = mix(.02, .52, sm(.05, .72, e)), hy = y0 + mix(1.56 * SC, 0, sm(.1, .4, e)), w = sm(.45, .95, e), cx = mix(m.x, -900, w), cz = mix(m.z, 60, w);
    P(cx + Math.sin(az) * Math.cos(el) * d, hy + Math.sin(el) * d, cz + Math.cos(az) * Math.cos(el) * d); Q(cx, hy, cz); fov = mix(30, 44, sm(0, .6, e)); st.rad = Math.max(1, d * Math.tan(fov * Math.PI / 360) * cam.aspect * mix(.5, 2.05, e)); st.cc = [cx, cz];
  };
  if (t < S.stop) face(t); else if (!st.a2) { face(S.stop); st.a2 = { p: cam.position.clone(), q: tg.clone(), f: fov }; }
  // ── 2 時を止めて、線へ
  if (t > S.basin && t < S.solo) once(st, 'basin', () => g.troops.agents.hold({ x: F[0], z: F[1], r: 60 }));
  if (t >= S.stop) { once(st, 'stop', () => { st.clk = [st.g.troops.U.uTime?.value, U.uTime.value]; }); frozen = t < S.build + 13.6 || (t >= S.solo && t < S.solo + 8.6) || (t >= S.mind && t < S.mind + 4.6); }
  if (t >= S.stop && t < S.fall) { const a = st.a2, k = io((t - S.stop - .55) / 2.7), az = 1.95 - .55 * k + .035 * (t - S.stop), d = xp(a.p.distanceTo(a.q), 21, k), el = mix(Math.asin((a.p.y - a.q.y) / a.p.distanceTo(a.q)), .235, k), c = V(mix(a.q.x, F[0], sm(0, .7, k)), mix(a.q.y, G + 2.5, sm(0, .7, k)), mix(a.q.z, F[1], sm(0, .7, k))); if (t >= S.stop) { P(c.x + Math.sin(az) * Math.cos(el) * d, c.y + Math.sin(el) * d, c.z + Math.cos(az) * Math.cos(el) * d); Q(c.x, c.y, c.z); fov = mix(a.f, 42, k); } }
  if (t >= S.wire && t < S.slabs) { const k = (t - S.wire) / 3.0, back = sm(S.slabs - 1.1, S.slabs - .1, t); cu.uC.value.set(F[0], F[1], xp(1.5, 9000, cl(k)), t < S.slabs - 1.1 ? 1 : 1 - back); cu.uK.value.x = .10 + .9 * back; }
  // ── 3 一枚の画を、層に分ける
  if (t >= S.slabs && t < S.fall) st.mode = 'slabs';
  // ── 4 何も無い所から組み上げる
  if (t >= S.fall && t < S.solo) {
    const u = t - S.build, a = (t - S.fall) / (S.solo - S.fall), az = 1.95 - .55 + .035 * (S.fall - S.stop) + 1.55 * a, end = sm(10.6, 14.4, u), d = Math.exp(keys(u, [[-1.3, Math.log(21)], [.2, Math.log(170)], [1.2, Math.log(120)], [2.5, Math.log(20)], [4.3, Math.log(24)], [5.6, Math.log(34)], [7.4, Math.log(150)], [10, Math.log(185)], [14.4, Math.log(110)]])), el = keys(u, [[-1.3, .235], [.2, .46], [1.2, .36], [2.5, .15], [4.3, .13], [5.6, .20], [7.4, .40], [10, .40], [14.4, .135]]), look = mix(2.5, 26, end);
    P(F[0] + Math.sin(az) * Math.cos(el) * d, G + 2 + Math.sin(el) * d, F[1] + Math.cos(az) * Math.cos(el) * d); Q(F[0] - Math.sin(az) * 60 * end, G + look, F[1] - Math.cos(az) * 60 * end); fov = mix(42, 52, end);
    cu.uK.value.z = keys(u, [[-1.3, 0], [-.5, .66], [1.0, .66], [2.1, 0]]); eng.late.visible = u > 9.2 || u < -1; if (u < 0) { const f = cl((t - S.fall) / 1.15), rr = xp(9000, .5, f); for (const k in L) L[k].value.set(F[0], F[1], f > .97 ? -1 : rr, 30); st.Ra.value.set(rr, rr, rr, 0); st.Rc.value.set(big, .6, 0, 0); st.Rb.value.set(1 - f, 1 - f, 1, 1); st.Ro.value.w = f; fog = 1; eng.fx.visible = f < .3; eng.splat.visible = f < .4; eng.p.light.u.uAOon.value = 1 - f; U.uCloud.value.x; st.cl = 1 - f; }
    else { const w = (s, d = 1.35) => u < s ? -1 : u > s + d ? big : xp(4, 9000, (u - s) / d); // [材質 1.0][草 2.4][木 3.5][兵 4.9][影 6.4][光 7.7][霧 9.2][雲 10.6][仕上げ 12.3]
      st.Ra.value.set(w(1.0), w(6.4), w(7.7), 0); L.grass.value.set(F[0], F[1], w(2.4, 1.0), 22); L.tree.value.set(F[0], F[1], w(3.5, 1.5), 90); L.thing.value.set(F[0], F[1], w(3.5, 1.5), 60); L.men.value.set(F[0], F[1], w(4.9, 1.6), 46); st.Rc.value.set(w(4.9, 1.6), .55, 0, 0); st.Ro.value.w = 1; st.Rb.value.set(sm(9.2, 10.4, u), sm(7.6, 8.6, u), 1, 1); st.cl = sm(10.6, 12.2, u); eng.fx.visible = u > 9.2; eng.splat.visible = u > 9.2; eng.p.light.u.uAOon.value = sm(6.2, 7, u); cu.uK.value.w = .34 * (1 - sm(12.2, 12.9, u)); if (u > 12.2 && u < 13) cu.uK.value.y = .16 * Math.exp(-(u - 12.25) * 7); }
  }
  // ── 5 一人を着せる
  if (t >= S.solo && t < S.mind) {
    once(st, 'solo', () => { st.fighter = pickFace(st); const a = st.fighter; if (a) st.f0 = { x: a.x, z: a.z, yaw: a.yaw, id: a.id }; eng.fresh = 1; }); const f = st.f0 ?? { x: F[0], z: F[1], yaw: 0, id: -2 }, u = t - S.solo, back = sm(9.1, 10.4, u); if (st.fighter && u > 8.6) { f.x += (st.fighter.x - f.x) * Math.min(1, dt * 6); f.z += (st.fighter.z - f.z) * Math.min(1, dt * 6); }
    const y = H(f.x, f.z), az = f.yaw - .75 + 1.45 * io(u / 8.8) + .12 * Math.sin(u * .5), near = sm(4.6, 6.6, u) * (1 - sm(8.4, 10.2, u)), d = mix(mix(7.6, 3.5, near), 9.5, back), hy = y + mix(1.02, 1.32, near) * SC; P(f.x + Math.sin(az) * d, hy + mix(.45, .25, near) + .9 * back, f.z + Math.cos(az) * d); Q(f.x, hy, f.z); fov = 32;
    st.solo.value.x = u < 9.1 ? f.id : -1; st.part.value.x = u < 1.5 ? .0 : u < 2.3 ? (u - 1.5) * .9 : u < 3.1 ? .72 + (u - 2.3) * .95 : u < 6.3 ? 1.5 + (u - 3.1) * .72 : 3.8 + (u - 6.3) * 2; const vis = u < 9.1; for (const k in L) if (k !== 'men') L[k].value.set(f.x, f.z, vis ? -1 : xp(2, 6000, (u - 9.1) / 1.3), 6); if (!vis) L.men.value.set(f.x, f.z, xp(2.2, 6000, (u - 9.1) / 1.3), 3); if (u > 10.4) for (const k in L) L[k].value.z = big;
    st.bones.visible = u < 5.2; if (st.bones.visible) { const at = st.bones.geometry.attributes.iid; at.array[0] = f.id; at.needsUpdate = true; st.bo.value = 1.5 * sm(.1, .7, u) * (1 - sm(3.6, 5.2, u)) + .01; }
    cu.uS.value.set(f.x, f.z, 1 - sm(9.1, 10.3, u)); eng.fx.visible = eng.splat.visible = eng.late.visible = !vis; eng.expBias *= mix(1.55, 1, sm(9.1, 10.3, u)); if (vis) { st.Rb.value.set(0, 1, sm(6.6, 7.1, u), 1); hour = 9.6; st.spin = u; }
  } else st.spin = undefined;
  // ── 6 戦場の上に、つながりを浮かべる
  if (t >= S.mind && t < S.sun) { const u = t - S.mind, k = io((u - 3.6) / 3.6), f = st.f0 ?? { x: F[0], z: F[1], yaw: 1 }, az = f.yaw + .7 + .10 * u + .5 * k, d = xp(24, 1500, k), el = mix(.42, .60, k), w = sm(.2, 1, k); const cx = mix(f.x, -2600, w), cz = mix(f.z, -420, w), y = mix(H(f.x, f.z) + 2, G, w); P(cx + Math.sin(az) * Math.cos(el) * d, y + Math.sin(el) * d, cz + Math.cos(az) * Math.cos(el) * d); Q(cx, y, cz); fov = 44; const g0 = sm(0, .8, u) * (1 - sm(8.1, 9, u)); cu.uK.value.z = .34 * g0; cu.uK.value.w = .55 * g0; links(st, u, k); }
  // ── 7 日を動かす
  if (t >= S.sun) { const u = t - S.sun, k = cl(u / 7.6), e = k * k * (3 - 2 * k); hour = mix(7.35, 16.45, e); once(st, 'sun', () => { eng.fresh = 1; }); const a = u / (S.end - S.sun), az = mix(1.18, 1.02, a), d = mix(330, 235, out(a * 1.1)), h = mix(74, 27, io(a * 1.15)); P(F[0] + Math.sin(az) * d, G + h, F[1] + Math.cos(az) * d); Q(F[0] - Math.sin(az) * 420, G + mix(26, 46, a), F[1] - Math.cos(az) * 420); fov = 40; }
  // 時間・日・霧
  if (st.frozen !== frozen) { st.frozen = frozen; play.playing = !frozen; } play.speed = 2.16; kit.rate?.(2.16); if (frozen && st.clk) { if (g.troops.U.uTime) { if (st.hold === undefined) st.hold = g.troops.U.uTime.value; g.troops.U.uTime.value = st.hold; } } else st.hold = undefined;
  st.hourNow = hour; env(st, hour); if (st.spin !== undefined) { const f = st.f0, sp = st.spin, a = az5(sp, f.yaw), e = mix(.62, .42, sm(6, 6.8, sp)); U.uSunDir.value.set(Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)); } if (t >= S.fall && t < S.solo && st.cl !== undefined) { const c = U.uCloud.value; c.x *= mix(.35, 1, st.cl); if (st.cl <= 0) c.x = 0; c.y *= st.cl; }
  if (t >= S.build && t < S.solo) { const f = U.uFogP.value, q = 1 - sm(12.2, 14.5, t - S.build); f.y = .0060 * q; f.x += .00003 * q; }
  if (Math.abs(cam.fov - fov) > 1e-3) { cam.fov = fov; cam.updateProjectionMatrix(); } const w = Math.min(1, t * 2), j = .0035 * Math.min(1, cam.position.distanceTo(tg) / 6); cam.position.y += Math.sin(t * 1.7) * j * w; cam.lookAt(tg); cam.updateMatrixWorld();
}

const UW = [.45, .75, 1.25], UE = [1.25, .62, .25];
function links(st, u, k) {
  const { g } = st, A = g.troops.agents.all(), H = g.heightAt, SC = g.troops.agents.S?.() ?? 1.6, rb = st.rib, r2 = st.rib2, side = (a) => st.SIM.byId[a.G?.g.company.unit.id]?.side; let n = 0; rb.begin(); const f1 = 1 - sm(.55, .85, k);
  if (f1 > 0) for (const a of A) { if (a.ex < .5 || a.st === 'dead') continue; const b = a.mate ?? a.tg; if (!b || b.ex < .5) continue; n++; const d = Math.hypot(a.x - b.x, a.z - b.z); rb.add([a.x, H(a.x, a.z) + 1.45 * SC, a.z], [b.x, H(b.x, b.z) + 1.25 * SC, b.z], side(a) === 'W' ? UW : UE, .85 * f1, .25 + d * .10, (a.id % 97) / 97, a.mate ? 1.7 : 1); } rb.end(); st.linkN = n; rb.u.uG.value = out((u - .2) / 1.6); rb.u.uW.value = 2.6 * st.eng.b.h / 720;
  // 部隊：輪の大きさは兵数、明るい弧の長さは士気
  r2.begin(); const f2 = sm(.35, .85, k); st.units = []; if (f2 > 0) for (const q of st.SIM.units) { const cs = q.cohorts?.filter((c) => c.n); if (!cs?.length || q.n < 150) continue; let x = 0, z = 0, m = 0; for (const c of cs) { x += c.x * c.n; z += c.z * c.n; m += c.n; } x /= m; z /= m; const y = H(x, z) + 5, R0 = 7 + Math.sqrt(q.n) * 1.05, col = q.side === 'W' ? UW : UE, N = 40; st.units.push({ q, x, y, z, R0 }); for (let i = 0; i < N; i++) { const a = i / N * 6.2832, b = (i + 1) / N * 6.2832, lit = i / N < q.morale; r2.add([x + Math.sin(a) * R0, y, z + Math.cos(a) * R0], [x + Math.sin(b) * R0, y, z + Math.cos(b) * R0], col, (lit ? .85 : .12) * f2, 0, i / N, lit ? 1.5 : .8); } for (const c of cs) if (c.phase === 'contact') r2.add([c.x, H(c.x, c.z) + 2, c.z], [c.x, H(c.x, c.z) + 2 + 26 * f2 * Math.min(1, c.n / 40), c.z], col, .55 * f2, 0, 0, 1); } r2.end(); r2.u.uG.value = 1; r2.u.uW.value = 2.4 * st.eng.b.h / 720;
}

function compose(st) {
  const { r, eng, cam, t } = st, b = eng.b, cu = st.comp.u, D = b.gb.depthTexture; cam.updateProjectionMatrix(); if (st.fin.width !== b.w || st.fin.height !== b.h) { st.fin.setSize(b.w, b.h); st.wgb.dispose(); st.wgb = eng.makeGB(b.w, b.h); st.shd.setSize(b.w >> 1, b.h >> 1); }
  if (cu.uC.value.w > 0) { const vp = U.uVP.value.clone(); r.setRenderTarget(st.wgb); r.clear(); st.wireOn(true); eng.scene.traverse((o) => { if (o.isMesh && o.visible && (!st.back.has(o.material) || o.material.rlKind === 'grass')) { o.userData.rlH = 1; o.visible = false; } }); r.render(eng.scene, cam); eng.scene.traverse((o) => { if (o.userData.rlH) { delete o.userData.rlH; o.visible = true; } }); st.wireOn(false); U.uVP.value.copy(vp); }
  if (st.mode === 'slabs') slabs(st); else { cu.tF.value = st.fin.texture; cu.tD.value = D; cu.tW.value = st.wgb.texture[0]; cu.tWD.value = st.wgb.depthTexture; st.comp.run(r, null); if (st.rib.m.visible || st.rib2.m.visible) { for (const q of [st.rib, st.rib2]) { q.u.uR.value.set(b.w, b.h); q.u.uTm.value = t; } r.autoClear = false; r.setRenderTarget(null); r.render(st.ov, cam); r.autoClear = true; } }
  if (!st.quiet) paint(st);
}

function slabs(st) {
  const { r, eng, t } = st, b = eng.b, u = t - S.slabs, T = S.fall - S.slabs, asp = b.w / b.h, c = st.sl.c, gb = b.gb; st.shade.u.tD.value = gb.depthTexture; st.shade.u.tN.value = gb.texture[1]; st.shade.run(r, st.shd);
  const tex = [gb.depthTexture, gb.texture[1], gb.texture[0], gb.texture[2], b.ao.texture, st.shd.texture, b.vol.texture, st.fin.texture], sp = io(u / 1.7), grid = io((u - 5.6) / 1.3), home = io((u - 9.1) / 1.25), D = .5 / Math.tan(15 * Math.PI / 180); c.aspect = asp; c.position.set(0, 0, D); c.lookAt(0, 0, 0); c.updateProjectionMatrix(); c.updateMatrixWorld();
  const yaw = (.98 + .10 * Math.sin(u * .5) - .05 * u) * sp, q0 = new THREE.Quaternion().setFromEuler(new THREE.Euler(.20 * sp, yaw, 0)), I = new THREE.Quaternion(), gap = .335, hi = (u - 1.7) / 3.7 * 8; st.lab = [];
  st.sl.m.forEach((m, i) => { const w = m.material.uniforms, sc = mix(1, .50, sp), h = Math.max(0, 1 - Math.abs(hi - i - .5) * 1.25) * (1 - grid), p = V(0, 0, (i - 3.5) * gap * sp).applyQuaternion(q0).multiplyScalar(sc); p.y += h * .09 + .035 * sp; p.x += .03 * sp; const gx = ((i % 4) - 1.5) * .2485 * asp, gy = (i < 4 ? .5 : -.5) * .30, hk = i === 7 ? home : 0, pg = V(mix(gx, 0, hk), mix(gy, 0, hk), i === 7 ? .001 : 0), gs = mix(.236, 1, hk), k = cl(grid * 1.3 - (i % 4) * .08); p.lerp(pg, k); m.position.copy(p); m.quaternion.copy(q0).slerp(I, k); const s = mix(sc * (1 + h * .05), gs, k); m.scale.set(asp * s, s, 1); w.tT.value = tex[i]; w.uA.value = i === 7 ? 1 : cl(sp * 6) * (1 - .0 * h) * (1 - sm(.2, .8, home)); w.uE.value = i === 7 ? sp * (1 - home) : 1; w.uHi.value = h; w.uPx.value.set(2 / (b.w * s), 2 / (b.h * s)); m.renderOrder = i === 7 && home > 0 ? 99 : i; m.updateMatrixWorld();
    const at = V(-.5, -.5, 0).applyMatrix4(m.matrixWorld).project(c), at2 = V(-.5, .5, 0).applyMatrix4(m.matrixWorld).project(c); st.lab.push({ x: at.x * .5 + .5, y: .5 - at.y * .5, x2: at2.x * .5 + .5, y2: .5 - at2.y * .5, i, h, k, a: sm(.75, 1, sp) * (1 - sm(0, .3, home)) }); });
  r.setClearColor(0x05080c, 1); r.setRenderTarget(null); r.clear(); r.render(st.sl.s, c); r.setClearColor(0, 0);
}

// ───────── 文字と小さな図 ─────────
// 大きな一行：[始まり, 終わり, 文]。数はその場の値
const LINES = [
  [.5, 2.9, () => '一人の、息づかい。'], [S.stop + .15, S.wire - .1, () => '時を、止める。'], [S.wire + .5, S.slabs - .5, () => '見えていたものは、すべて三角形。'], [S.slabs + 1.0, S.slabs + 8.9, () => '一枚の画の、中身。'],
  [S.fall + .2, S.build + .9, () => '何も無い土地から、組み上げる。'], [S.build + 12.4, S.solo - .3, () => 'そして、時が動き出す。'], [S.solo + .5, S.solo + 6.3, () => '一人ずつ、着せていく。'], [S.solo + 6.7, S.solo + 9.0, () => '漆の、艶。'], [S.mind + .5, S.mind + 3.8, () => '誰もが、相手を選んでいる。'], [S.mind + 5.2, S.sun - .4, () => '一日の趨勢まで、計算する。'], [S.sun + .7, S.title - .9, () => '朝から、夕暮れへ。'] ];
const fmt = (n) => Math.round(n).toLocaleString('ja-JP');
function spaced(c, s, x, y, sp, al = 'left') { const w = [...s].map((k) => c.measureText(k).width + sp), W = w.reduce((a, b) => a + b, -sp); let X = al === 'center' ? x - W / 2 : al === 'right' ? x - W : x; [...s].forEach((k, i) => { c.fillText(k, X, y); X += w[i]; }); return W; }
function paint(st) {
  const cv = st.cv, dpr = Math.min(2, devicePixelRatio || 1), W = innerWidth, H = innerHeight, t = st.t, c = st.cx ??= cv.getContext('2d'); if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); } c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, W, H); const u = Math.min(H, W * .62) / 100, ink = '#f4f7f8', A = (a) => { c.globalAlpha = cl(a); }, sh = (b = 1.4) => { c.shadowColor = 'rgba(0,0,0,.75)'; c.shadowBlur = u * b; }, font = (w, s, f = FONT) => { c.font = `${w} ${s * u}px ${f}`; };
  c.textBaseline = 'alphabetic'; c.fillStyle = ink; sh();
  // 上下の帯
  A(1); c.shadowBlur = 0; c.fillStyle = '#000'; const bar = H * .045 * sm(0, .5, t); c.fillRect(0, 0, W, bar); c.fillRect(0, H - bar, W, bar); if (t < .7) { A(1 - t / .7); c.fillRect(0, 0, W, H); } c.fillStyle = ink; sh();
  const X = W * .055, Y = H * .865;
  for (const [a, b, f] of LINES) if (t > a && t < b) { const s = f(), k = sm(a, a + .45, t) * (1 - sm(b - .35, b, t)); A(k); font(600, 5.0); const ww = spaced(c, s, X + (1 - out((t - a) / .7)) * u * 2.2, Y, u * .35); A(k * .8); c.fillRect(X, Y + u * 1.9, ww * out((t - a) / .9), Math.max(1, u * .14)); }
  const number = (n, unit, x, y, k, size = 13, al = 'left') => { A(k); font(600, size); const s = fmt(n), w = c.measureText(s).width, x0 = al === 'right' ? x - w - u * 1.4 - unit.length * u * 3.1 : x; c.fillText(s, x0, y); font(500, 2.9, SANS); c.fillText(unit, x0 + w + u * 1.4, y - u * .2); };
  // 1 画面の中の兵を数える
  if (t > S.pull + .3 && t < S.stop + .05) { const k = sm(S.pull + .3, S.pull + 1, t) * (1 - sm(S.stop - .3, S.stop, t)), r0 = st.rad ?? 1, [x0, z0] = st.cc ?? [0, 0]; let n = 0; for (const q of st.SIM.cohorts) if (q.n) { const d = Math.hypot(q.x - x0, q.z - z0), s = 7; n += q.n * (d + s < r0 ? 1 : d > r0 + s ? 0 : cl((r0 - d + s) / (2 * s))); } if (r0 < 9) n = Math.min(n, r0 * r0 * .3); st.seen = Math.max(1, st.seen ?? 1, n); const all = t > S.basin - .4; number(st.seen, all ? '人　この盆地に' : '人', X, Y, k); if (!all) { A(k * .75); font(400, 2.2, SANS); c.fillText(`注視点から半径 ${fmt(r0)} m の中に`, X, Y + u * 4.2); } }
  // 3 板の名前
  if (st.mode === 'slabs' && st.lab) for (const q of st.lab) { const [a, b] = SLAB[q.i], y = mix(q.y * H - u * .9, q.y * H + u * 3.2, q.k), x = q.x * W + u * .9 * (1 - q.k); A(q.a * mix(.35 + .65 * q.h, 1, q.k)); font(600, 2.5 + q.h * .8, SANS); c.fillText(a, x, y); const w = c.measureText(a).width; A(q.a * .75 * Math.max(q.k, q.h)); font(400, 1.7, SANS); c.fillText(b, x + w + u * 1.2, y); }
  // 4 積み上げの列
  if (t > S.build && t < S.solo) { const s = [0, 1, 2.4, 3.5, 4.9, 6.4, 7.7, 9.2, 10.6, 12.2], v = t - S.build, k = sm(0, .4, v) * (1 - sm(14.6, 15.4, v)), x = W * .945, y0 = H * .20; { c.shadowBlur = 0; A(k * .5); const gr = c.createLinearGradient(W * .80, 0, W, 0); gr.addColorStop(0, 'rgba(3,6,10,0)'); gr.addColorStop(1, 'rgba(3,6,10,1)'); c.fillStyle = gr; c.fillRect(W * .8, bar, W * .2, H - bar * 2); sh(); } s.forEach((q, i) => { const on = sm(q, q + .35, v), cur = v >= q && (i === 9 || v < s[i + 1]); A(k * (.16 + .84 * on)); c.fillStyle = cur ? '#ffd98a' : ink; font(cur ? 700 : 500, cur ? 3.5 : 2.7, SANS); c.textAlign = 'right'; const y = y0 + i * u * 6.0; c.fillText(LAYERS[i], x - u * 1.8, y); c.textAlign = 'left'; c.fillRect(x - u * .6, y - u * 2.3 + u * 2.6 * (1 - on), u * .32, u * 2.6 * on); }); c.fillStyle = ink; }
  // 5 部品の数
  if (t > S.solo + 2.9 && t < S.solo + 8.8 && st.parts) { const v = t - S.solo, p = st.part.value.x, P = st.parts, done = cl((v - 1.5) / 5.1), n = Math.round((P.by[1] + P.by[2] + P.by[3]) * done), k = sm(2.9, 3.4, v) * (1 - sm(8.3, 8.8, v)); number(n, '個の部品', W * .945, H * .24, k, 10, 'right'); A(k * .8); font(400, 2.3, SANS); c.textAlign = 'right'; c.fillText(`一人で ${fmt(P.tris)} 三角形`, W * .945, H * .24 + u * 4.4); c.textAlign = 'left'; void p; }
  // 6 つながり
  if (t > S.mind + .4 && t < S.sun) { const v = t - S.mind; if (v < 4.6) { number(st.linkN ?? 0, '本の、狙い', W * .945, H * .24, sm(.4, .9, v) * (1 - sm(4.1, 4.6, v)), 10, 'right'); }
    if (st.units?.length) { const f = sm(5.6, 6.6, v) * (1 - sm(8.3, 8.9, v)), pr = V(0, 0, 0), put = []; for (const q of [...st.units].sort((a, b) => b.q.n - a.q.n)) { pr.set(q.x, q.y, q.z).project(st.cam); if (pr.z > 1 || Math.abs(pr.x) > .92 || Math.abs(pr.y) > .84) continue; const x = (pr.x * .5 + .5) * W, y = (.5 - pr.y * .5) * H; if (put.some(([a, b]) => Math.abs(a - x) < u * 13 && Math.abs(b - y) < u * 6)) continue; put.push([x, y]); A(f); c.textAlign = 'center'; c.fillStyle = q.q.side === 'W' ? '#bcd6ff' : '#ffd2a6'; font(700, 2.3, SANS); c.fillText(q.q.name, x, y - u * .6); font(500, 1.85, SANS); c.fillStyle = ink; c.fillText(`${fmt(q.q.n)}人　士気 ${Math.round(q.q.morale * 100)}`, x, y + u * 1.8); c.textAlign = 'left'; } } c.fillStyle = ink; }
  // 7 時計
  if (t > S.sun + .3 && t < S.title - .2) { const h = st.hourNow ?? 9.6, k = sm(S.sun + .3, S.sun + .8, t) * (1 - sm(S.title - .8, S.title - .2, t)); A(k); font(600, 9); c.textAlign = 'right'; c.fillText(`${Math.floor(h)}:${String(Math.floor(h % 1 * 60)).padStart(2, '0')}`, W * .945, H * .23); c.textAlign = 'left'; }
  if (t > S.title) { const v = t - S.title, k = sm(0, .8, v) * (1 - sm(4.6, 5.3, v)); c.shadowBlur = 0; A(k * .42); const gr = c.createLinearGradient(0, H * .3, 0, H * .72); gr.addColorStop(0, 'rgba(4,7,12,0)'); gr.addColorStop(.5, 'rgba(4,7,12,1)'); gr.addColorStop(1, 'rgba(4,7,12,0)'); c.fillStyle = gr; c.fillRect(0, H * .3, W, H * .42); c.fillStyle = ink; sh(2.4); font(600, 7.4); A(k); spaced(c, 'この一枚の、すべてを見せる。', W / 2, H * .52, u * (.5 + .10 * v), 'center'); A(k * sm(.9, 1.6, v) * .9); font(500, 2.6, SANS); spaced(c, '関ヶ原 1600 極　CG技術解説', W / 2, H * .605, u * .5, 'center'); if (v > 4.6) { A(sm(4.7, 5.4, v) * .6); c.shadowBlur = 0; c.fillStyle = '#000'; c.fillRect(0, 0, W, H); } }
  c.globalAlpha = 1; c.shadowBlur = 0;
}

// ───────── 始める・やめる ─────────
function stop(why = 'skip') {
  const st = R; if (!st) return; R = null; const { g, eng, cam, keep } = st; st.live = false; cancelAnimationFrame(st.raf); removeEventListener('keydown', st.key, true);
  for (const [o, k, v] of st.hook) { if (v) o[k] = v[0]; else delete o[k]; } st.unpatch?.(); st.lightBack?.(); if (st.hero) st.hero.geometry.deleteAttribute('rlP'); if (st.bones) { eng.scene.remove(st.bones); st.bones.geometry.dispose(); st.bones.material.dispose(); }
  for (const t of [st.fin, st.shd]) t?.dispose(); if (st.wgb) { st.wgb.depthTexture.dispose(); st.wgb.dispose(); } for (const p of [st.comp, st.shade]) p?.mat.dispose(); for (const q of [st.rib, st.rib2]) if (q) { q.m.geometry.dispose(); q.m.material.dispose(); } st.sl?.m.forEach((m) => { m.geometry.dispose(); m.material.dispose(); });
  g.troops.agents.hold(null); eng.fx.visible = keep.fx; eng.splat.visible = keep.splat; eng.late.visible = keep.late; g.troops.bare = keep.bare; eng.p.light.u.uAOon.value = 1; g.troops.smoke.thin.w = keep.thinW; eng.view = keep.view; eng.expBias = keep.expBias; g.play.speed = keep.speed; g.play.autoCam = keep.auto; g.play.playing = keep.playing; g.controls.enabled = keep.on; cam.fov = keep.fov; cam.updateProjectionMatrix(); cam.position.copy(keep.pos); g.controls.target.copy(keep.tg); cam.lookAt(keep.tg); eng.fresh = 1; st.css.remove(); st.cv.remove(); st.skip.remove(); document.body.classList.remove('reel');
  st.pre0?.(false, false); const fin = () => st.done?.(why); if (st.opt.restoreTime === false || st.kit.K) fin(); else window.__seek(keep.simT, false).then(() => { g.play.speed = keep.speed; g.play.autoCam = keep.auto; g.play.playing = keep.playing; cam.position.copy(keep.pos); g.controls.target.copy(keep.tg); eng.fresh = 1; g.troops.fresh = 1; }).finally(fin);
}
/** 終わるか、飛ばされるまで待つ。opt.restoreTime=false なら、終わった後に合戦の時刻を戻さない（すぐ次の章へ飛ぶ時） */
async function play(kit, opt = {}) {
  opt.from ??= +(new URLSearchParams(location.search).get('reel') ?? 0) || 0; // 確認用：?reel=秒 で途中から
  if (R) stop('skip'); const st = R = open(kit, opt), p = new Promise((r) => { st.done = r; });
  try { await prepare(st); } catch (e) { console.error('reel', e); stop('error'); } return p;
}
export default { id: 'reel', title: 'ブレークダウン・リール', sec: S.end, S, play, stop: () => stop('skip'), get running() { return !!R; }, get state() { return R; }, setup() {} };
