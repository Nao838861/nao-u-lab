// 巻2 ジオメトリの生成 ── 甲冑・手・旗を、生成関数そのものを呼んで分解して見せる。
// 画に出る部品はすべて本編と同じ関数（hero.js / yoroi.js / lords.js / bodies.js / heads.js）の戻り値。描画も本編の兵のフラグメントシェーダーをそのまま使う。
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { edgeTable, triTable } from 'three/addons/objects/MarchingCubes.js';
import { P, loft, footman, cloth } from '../bodies.js';
import { footmanH, saihai } from '../hero.js';
import { loadHeads } from '../heads.js';
import { WHO, lordKit, traits } from '../lords.js';
import { yoroi } from '../yoroi.js';
import { weld } from '../weld.js';

const { sin, cos, PI, min, max, abs, hypot, floor, round, sqrt } = Math, TAU = PI * 2;
const mix = (a, b, t) => a + (b - a) * t, sat = (x) => max(0, min(1, x)), st = (a, b, x) => { x = sat((x - a) / (b - a)); return x * x * (3 - 2 * x); };
const OR = '#ff9a3c', CY = '#5ad6ff', GR = '#9aa0a8', LODC = ['#ff5a4e', '#58d26a', '#5b8cff', '#ffd24a'];
const fmt = (n) => Math.round(n).toLocaleString('en-US');

/* ───────── 展示台：生成した形を、本編の兵の絵の具で世界に置く ───────── */
const DECL = `
in vec4 pt; in vec4 bc; uniform vec4 uX,uXP; uniform vec3 uXC,uXD; uniform float uGap; out vec3 vbc; out vec3 vx;
vec3 expl(vec3 p,vec4 X,out float a){ a=clamp((X.y-pt.w*(1.-X.z))/max(X.z,1e-4),0.,1.); a=a*a*(3.-2.*a); return p+(pt.xyz-uXC)*uXD*X.x*(1.-a); }
`;
const EXPL = `{ float a; if(uGap>0.) p=mix(p,bc.xyz,uGap); p=expl(p,uX,a); vbc=vec3(bc.w==0.,bc.w==1.,bc.w==2.); vx=vec3(a,uX.w>.5?a:1.,pt.w); if(uX.w>.5&&a<=.001) return; }`;
const VSX = `in vec3 color; in vec4 a0; in vec3 bn; ${DECL}
uniform vec3 uPos,uPiv,uArm,uLace,uLace2,uSl,uCo,uFc,uCc; uniform mat3 uRot; uniform float uScl,uTy,uDens,uCid,uAmp,uTime; uniform vec3 uCam;
flat out float vfu; out vec3 vc,vn,vl,vwp; out vec2 vu; flat out vec4 vk; flat out vec3 vfc,vcc,vm;
void main(){ gl_Position=vec4(0,0,-9,1); vCur=vPrv=vec4(1); vfu=0.; vc=vn=vl=vwp=vbc=vx=vec3(0); vu=vec2(0); vk=vec4(0); vfc=vcc=vm=vec3(0);
  vec3 p=position,n=normal; int kind=int(a0.z+.5); if(kind==2||kind==22||kind==23) return;
  ${EXPL}
  if(kind==3&&a0.y>.5&&uAmp>0.){ bool big=uTy>5.5; float fx=uv.x,g=.55+.45*sin(uTime*.6),sz=(big?1.6:.62)*uAmp,t=uTime*(big?3.6:5.6)+8.,w1=sin(t+uv.x*4.5+uv.y*(big?7.:2.6)),w2=sin(t*1.7+uv.x*8.-uv.y*4.),A=(big?(.35+.65*(1.-uv.y)):1.)*fx*g; p.z+=(w1*.20+w2*.07)*A*sz; p.x+=fx*fx*.07*sz*g; n=normalize(n+vec3(cos(t+uv.x*4.5+uv.y*3.)*.62*fx*g*uAmp,-.25*cos(t+uv.y*5.)*fx*uAmp,0.)*sign(n.z+1e-4)); }
  vec3 W=uPos+uRot*(p-uPiv)*uScl,PW=W; { float a; vec3 q=expl(position,uXP,a); if(uGap<=0.&&!(kind==3&&a0.y>.5)) PW=uPos+uRot*(q-uPiv)*uScl; }
  vc=color; if(a0.x>.5) vc*=uArm; else if(kind==27) vc=uCo; else if(kind==32||kind==36) vc=uSl; else if(kind==35) vc*=uLace; else if(kind==37) vc*=uLace2; else if(kind==6) vc=uFc*.92; else if(kind==7) vc=uCc; else if(kind==3&&a0.y<.5&&color.r<.1) vc*=vec3(.95,.92,.80);
  bool lord=uTy>6.5&&uTy<7.5; vfc=lord?(kind==33?uLace2:uLace):uFc; vcc=lord?vec3(kind==33?.5:kind==34?0.:uDens,0.,0.):uCc;
  vn=uRot*n; vl=position; vu=uv; vk=vec4(a0.y,a0.w,uCid,1.); vm=vec3(.37,uTy,step(.5,a0.x)); vwp=W-uCam; emit(W,PW); }`;
const FSD = `in vec3 vbc; in vec3 vx; uniform vec4 uWire,uCut,uOnly,uFS; uniform float uHot,uShareF;
void main(){ if(vx.y<=0.) discard; if(uCut.w<90.&&dot(vl,uCut.xyz)>uCut.w) discard; `;
const FSE = `float em=0.; { float sel=uOnly.w>.5?step(uOnly.x,vk.y)*step(vk.y,uOnly.y):1.;
    if(uShareF>.5){ float s=vx.z; vec3 k=s<1.5?vec3(.95,.36,.06):s<2.5?vec3(.55,.42,.30):mix(vec3(.10,.30,.38),vec3(.10,.62,.85),clamp((s-3.)/4.,0.,1.)); c=mix(c,k,uShareF-.5>.0?.92:0.); ro=.7; me=0.; cls=0.; }
    if(uWire.x>0.){ vec3 d=fwidth(vbc),e=smoothstep(d*.5,d*1.5,vbc); float dn=max(d.x,max(d.y,d.z)),wi=mix(1.-min(e.x,min(e.y,e.z)),.45,smoothstep(.30,.75,dn)),up=smoothstep(uWire.y+.03,uWire.y-.03,vl.y)*uWire.x*sel,ed=smoothstep(.05,.0,abs(vl.y-uWire.y))*uWire.x;
      c=mix(c,vec3(.012,.018,.026),up*uWire.z); me*=1.-up; tr*=1.-up; if(up>.5){ cls=0.; ro=.8; } c=mix(c,vec3(.09,.62,.85),wi*up); em=max(em,wi*up*.22); em=max(em,ed*.5); c=mix(c,vec3(1.,.45,.10),ed*.8); }
    if(uOnly.w>.5&&uOnly.z>0.) c=mix(vec3(dot(c,vec3(.3,.6,.1)))*.35,c,max(sel,1.-uOnly.z));
    float h=uHot*(1.-smoothstep(.55,1.,vx.x))*step(.001,vx.x); c=mix(c,vec3(1.,.48,.12),h*.55); em=max(em,h*.25);
    if(uCut.w<90.&&(!gl_FrontFacing||(uWire.w>0.&&uCut.w-dot(vl,uCut.xyz)<uWire.w*.12))){ float q=uWire.w>0.?smoothstep(uWire.w*.35,uWire.w,uCut.w-dot(vl,uCut.xyz)):0.; c=mix(vec3(1.,.42,.08),c*.55+vec3(.030,.014,.006),q); me=0.; ro=.9; cls=0.; em=.18*(1.-q); n=normalize(vn)*sign(dot(vn,-vwp)+1e-6); } }
  gbuf(c,n,min(ro,.99)+2.*cls,me,tr,em); }`;
const rep = (s, a, b) => { if (!s.includes(a)) throw new Error('v02: 置き換え元が見つからない ' + a.slice(0, 60)); return s.replace(a, b); };
let K = null, matH = null, HD = null, H = null; const alive = new Set();
const heroMat = () => { if (matH) return matH; K.g.eng.scene.traverse((o) => { if (!matH && o.material?.defines?.HERO) matH = o.material; }); return matH; };
const fsx = () => { let f = heroMat().fragmentShader; f = rep(f, 'void main(){ float cls=0.;', FSD + 'float cls=0.;'); f = rep(f, 'gbuf(c,n,min(ro,.99)+2.*cls,me,tr,0.); }', FSE);
  f = rep(f, 'c=mix(vfc,vcc,m);', 'c=mix(vfc,vcc,m*uFS.x);'); f = rep(f, 'c=mix(c,vcc,s);', 'c=mix(c,vcc,s*uFS.y);'); f = rep(f, 'c*=.86+.24*w; float hem', 'c*=mix(1.,.86+.24*w,uFS.z); float hem'); f = rep(f, 'c*=.75+.25*hem;', 'c*=mix(1.,.75+.25*hem,uFS.z);'); f = rep(f, 'if(uFilm.z>0.){', 'if(uFilm.z>0.&&(vk.x<.5||uFS.w>.5)){'); return f; };
const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), V4 = (...a) => new THREE.Vector4(...a), C3 = (h) => { const c = new THREE.Color(h); return V3(c.r, c.g, c.b); };
const myU = () => ({ uX: { value: V4(0, 1, .12, 0) }, uXP: { value: V4(0, 1, .12, 0) }, uXC: { value: V3(0, 1.1, 0) }, uXD: { value: V3(1.2, .9, 1.2) }, uGap: { value: 0 }, uWire: { value: V4(0, 9, .9, 0) }, uCut: { value: V4(0, 0, 1, 99) }, uOnly: { value: V4(0, 0, 0, 0) }, uFS: { value: V4(1, 1, 1, 1) }, uHot: { value: 0 }, uShareF: { value: 0 } });
const rotM = (y, p = 0, r = 0) => new THREE.Matrix3().setFromMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(p, y, r, 'YXZ')));
/** 形を世界に置く。o = { pos:[東西,南北] 基準から, y 地面からの高さ, yaw, scl, piv, lord 人の番号, arm, fc, cc, cid, type } */
class Ex {
  constructor(g, o = {}) {
    const m0 = heroMat(), pre = m0.vertexShader.split('in vec3 color; in vec4 a0;')[0], t = o.lord && traits(o.lord), v = (i) => V3(t[i], t[i + 1], t[i + 2]);
    this.o = o; this.g = g; this.u = { ...m0.uniforms, ...myU(), uPos: { value: V3() }, uPiv: { value: V3(...(o.piv ?? [0, 0, 0])) }, uRot: { value: rotM(o.yaw ?? 0, o.pitch ?? 0, o.roll ?? 0) }, uScl: { value: o.scl ?? 3.2 }, uTy: { value: o.type ?? (t ? 7 : 1) }, uDens: { value: t ? t[3] : .5 }, uArm: { value: t ? v(4) : C3(o.arm ?? '#2b2624') }, uLace: { value: t ? v(0) : V3() }, uLace2: { value: t ? v(12) : V3() }, uSl: { value: t ? v(8) : V3() }, uCo: { value: t ? v(16) : V3() }, uFc: { value: C3(o.fc ?? '#e8e2d0') }, uCc: { value: C3(o.cc ?? '#111') }, uCid: { value: o.cid ?? 0 }, uAmp: { value: o.amp ?? 0 } };
    const mk = (vs, fs, d, side) => new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, side, uniforms: this.u, defines: d, vertexShader: vs, fragmentShader: fs }), vs = pre + VSX, s0 = m0.userData.shadow;
    const m = mk(vs, fsx(), { ...m0.defines }, THREE.DoubleSide); m.userData.shadow = mk(vs, s0.fragmentShader, { ...s0.defines }, THREE.DoubleSide); m.userData.shadow.userData = {};
    this.m = new THREE.Mesh(g, m); this.m.frustumCulled = false; this.m.userData.shMax = o.noShadow ? -1 : 1; this.place(o.pos ?? [0, 0], o.y ?? 0); K.g.eng.scene.add(this.m); alive.add(this); }
  place([x, z], y = 0) { const X = M[0] + x, Z = M[1] + z; this.u.uPos.value.set(X, M[2] + y, Z); return this; }
  rot(y, p = 0, r = 0) { this.u.uRot.value.copy(rotM(y, p, r)); }
  at(x, y, z) { const q = V3(x, y, z).sub(this.u.uPiv.value).applyMatrix3(this.u.uRot.value).multiplyScalar(this.u.uScl.value).add(this.u.uPos.value); return q; }
  x(e, s = 1, w = .12, hide = 0) { this.u.uXP.value.copy(this.u.uX.value); this.u.uX.value.set(e, s, w, hide); }
  wire(k, y = 9, dark = .9) { this.u.uWire.value.set(k, y, dark, this.u.uWire.value.w); }
  cut(x, y, z, d, rim = 0) { this.u.uCut.value.set(x, y, z, d); this.u.uWire.value.w = rim; } uncut() { this.u.uCut.value.w = 99; }
  geo(g) { this.m.geometry = g; }
  vis(b) { this.m.visible = b; }
  free(keep) { K.g.eng.scene.remove(this.m); alive.delete(this); if (!keep) this.m.geometry.dispose(); this.m.material.dispose(); this.m.material.userData.shadow.dispose(); } }
const clear = () => { for (const e of [...alive]) e.free(); };
let M = [60, -560, 0]; // 展示台の基準（世界座標 x, z, 地面の高さ）

/** つながった面ごとに部品とみなし、中心と組み立ての順番を頂点へ書く。o.rank(部品) で順番、o.ctr(部品) で中心を変えられる。wire なら辺を描けるよう、番号を外す */
function tag(g, o = {}) {
  const p = g.attributes.position, A = g.attributes.a0, Bn = g.attributes.bn, n = p.count, I = g.index?.array, m = I ? I.length : n, par = new Int32Array(n), key = new Map(); for (let i = 0; i < n; i++) par[i] = i;
  const find = (i) => { while (par[i] !== i) i = par[i] = par[par[i]]; return i; }, uni = (a, b) => { a = find(a); b = find(b); if (a < b) par[b] = a; else par[a] = b; };
  for (let i = 0; i < n; i++) { const k = (round(p.getX(i) * 2e4) + 131072) * 68719476736 + (round(p.getY(i) * 2e4) + 131072) * 262144 + round(p.getZ(i) * 2e4) + 131072, j = key.get(k); if (j === undefined) key.set(k, i); else uni(i, j); }
  for (let t = 0; t < m; t += 3) { const a = I ? I[t] : t; uni(a, I ? I[t + 1] : t + 1); uni(a, I ? I[t + 2] : t + 2); }
  const C = new Map(); for (let i = 0; i < n; i++) { const r = find(i); let c = C.get(r); if (!c) C.set(r, c = { r, lo: [9, 9, 9], hi: [-9, -9, -9], gl: A.getW(i), k: A.getZ(i), arm: A.getX(i), b0: Bn.getX(i), b1: Bn.getY(i), n: 0 }); c.n++; for (let d = 0; d < 3; d++) { const v = p.array[i * 3 + d]; if (v < c.lo[d]) c.lo[d] = v; if (v > c.hi[d]) c.hi[d] = v; } }
  const L = [...C.values()]; for (const c of L) { c.c = c.lo.map((a, d) => (a + c.hi[d]) / 2); c.s = c.lo.map((a, d) => c.hi[d] - a); c.rank = o.rank ? o.rank(c) : 0; const q = o.ctr?.(c); if (q) c.c = q; }
  L.sort((a, b) => a.rank - b.rank || a.r - b.r); L.forEach((c, i) => { c.o = L.length > 1 ? i / (L.length - 1) : 0; });
  const pt = new Float32Array(n * 4); for (let i = 0; i < n; i++) { const c = C.get(find(i)); pt[i * 4] = c.c[0]; pt[i * 4 + 1] = c.c[1]; pt[i * 4 + 2] = c.c[2]; pt[i * 4 + 3] = c.o; }
  const q = new THREE.BufferGeometry(); for (const k of ['position', 'normal', 'uv', 'color', 'a0', 'bn']) if (g.attributes[k]) q.setAttribute(k, g.attributes[k]); q.setAttribute('pt', new THREE.BufferAttribute(pt, 4)); if (g.index) q.setIndex(g.index);
  q.userData = { parts: L, tris: m / 3, verts: n }; return o.wire ? unindex(q) : q; }
/** 三角形ごとに頂点を分け、角の番号と重心を持たせる（ワイヤーと、三角形をばらす表示用） */
function unindex(g) { const q = g.index ? g.toNonIndexed() : g, p = q.attributes.position, n = p.count, b = new Float32Array(n * 4); for (let i = 0; i < n; i += 3) { const c = [0, 1, 2].map((d) => (p.array[i * 3 + d] + p.array[i * 3 + 3 + d] + p.array[i * 3 + 6 + d]) / 3); for (let j = 0; j < 3; j++) b.set([...c, j], (i + j) * 4); } q.setAttribute('bc', new THREE.BufferAttribute(b, 4)); q.userData = { ...g.userData }; return q; }
/** 条件に合う三角形だけを残す */
function pick(g, f) { const I = g.index ? g.index.array : null, m = I ? I.length : g.attributes.position.count, k = []; for (let t = 0; t < m; t += 3) { const a = I ? I[t] : t, b = I ? I[t + 1] : t + 1, c = I ? I[t + 2] : t + 2; if (f(a, g)) k.push(a, b, c); } const q = new THREE.BufferGeometry(); for (const n in g.attributes) q.setAttribute(n, g.attributes[n]); q.setIndex(k); return compact(q); }
function compact(g) { const I = g.index.array, mp = new Int32Array(g.attributes.position.count).fill(-1), L = [], J = new Uint32Array(I.length); for (let i = 0; i < I.length; i++) { const v = I[i]; if (mp[v] < 0) { mp[v] = L.length; L.push(v); } J[i] = mp[v]; } const q = new THREE.BufferGeometry(); for (const n in g.attributes) { const a = g.attributes[n], s = a.itemSize, o = new a.array.constructor(L.length * s); L.forEach((v, i) => { for (let j = 0; j < s; j++) o[i * s + j] = a.array[v * s + j]; }); q.setAttribute(n, new THREE.BufferAttribute(o, s)); } q.setIndex(new THREE.BufferAttribute(J, 1)); return q; }
const xyzOf = (g, i) => [g.attributes.position.getX(i), g.attributes.position.getY(i), g.attributes.position.getZ(i)];
// lords.js の道具と同じ働きの最小版。yoroi() をここから直接呼び、部品を一つずつ受け取るため
const TOOL = (() => { const tmp = new THREE.Color();
  const add = (ps, g, color, b, o = {}) => { if (o.sx) g.scale(...o.sx); if (o.rx) g.rotateX(o.rx); if (o.rz) g.rotateZ(o.rz); if (o.ry) g.rotateY(o.ry); if (o.at) g.translate(...o.at); const p = g.attributes.position, n = p.count; if (!g.index) g.setIndex([...Array(n).keys()]); tmp.set(color); const c = new Float32Array(n * 3), k = new Float32Array(n * 4), w = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const q = o.col ? o.col(p.getX(i), p.getY(i), p.getZ(i), i) : [tmp.r, tmp.g, tmp.b]; c.set(q, i * 3); k.set([o.arm ?? 0, 0, o.t ?? 0, o.gl ?? 0], i * 4); const r = typeof b === 'function' ? b(p.getX(i), p.getY(i), p.getZ(i)) : [b, b, 0]; w.set(r, i * 3); }
    g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.setAttribute('a0', new THREE.BufferAttribute(k, 4)); g.setAttribute('bn', new THREE.BufferAttribute(w, 3)); if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2)); if (!g.attributes.normal) g.computeVertexNormals(); ps.push(g); return g; };
  const sheet = (nu, nv, f, uvf) => { const p = [], t = [], ix = []; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { p.push(...f(i / nu, j / nv)); t.push(...(uvf ? uvf(i / nu, j / nv) : [i / nu, j / nv])); } for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + 1, c = a + nu + 1; ix.push(a, c, b, b, c, c + 1); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(t, 2)); g.setIndex(ix); g.computeVertexNormals(); return g; };
  const tube = (pts, r, s = 7, n = 26, close = false) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => V3(...p)), close), n, r, s, close), ball = (r, a = 12, b = 9) => new THREE.SphereGeometry(r, a, b), tassel = (ps, [x, y, z], c, L, b) => add(ps, sheet(26, 5, (u, v) => { const a = u * TAU, r = mix(.0055, .0105, v ** .7) * (1 + .16 * sin(a * 9)); return [x + sin(a) * r, y - .008 - L * v, z + cos(a) * r]; }), c, b, { gl: .82 });
  return { add, sheet, tube, ball, tassel }; })();
const clean = (g) => { for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv', 'color', 'a0', 'bn'].includes(k)) g.deleteAttribute(k); if (!g.index) g.setIndex([...Array(g.attributes.position.count).keys()]); return g; };
const join = (L) => mergeGeometries(L.map(clean));
const needH = async () => { H ??= await (HD ??= loadHeads()); return H; };

/* ───────── 武将の部品の並べ替え：実際の着用順に近い 佩楯 → 籠手 → 胴 → 草摺 → 袖 → 兜 ───────── */
const RANK = ['頭・襟・下に着る物', '佩楯', '籠手', '胴', '草摺', '袖', '兜'];
const lordRank = (c) => { const { gl, b0, b1, s, c: q } = c, head = b0 === 2 || b1 === 2; if (head) { if (q[1] < 1.46 && !(gl > .60 && gl < .70)) return 0; if (gl < .60 || (gl > .70 && gl < .90)) return 0; return 6; }
  if (gl < 1.05) return 0; if (b0 >= 9 && b0 <= 14) return 1; if (b1 >= 9 && b1 <= 14) return 4; if ([4, 5, 7, 8].includes(b0) || (gl > 1.15 && gl < 1.25)) return 2; if (b0 === 3 || b0 === 6 || b1 === 3 || b1 === 6) return gl > 1.35 && gl < 1.45 && s[2] < .15 ? 2 : 5; if (b0 === 0 && q[1] < .95 && gl < 1.15) return 4; return 3; };
const lordCtr = (c) => c.rank === 0 && c.c[1] > 1.36 ? [0, 1.58, 0] : null;

/* ───────── 手：tools/head/make_hand.py を JS に写したもの。骨 → 関節の角度 → 距離関数 → marching cubes ───────── */
const CC = [.075, 0], FING = { index: [[.0835, -.0285], .0255, [.041, .0245, .0215], [.0104, .0092, .0084, .0068]], middle: [[.0870, -.0300], .0045, [.0445, .0280, .0225], [.0106, .0095, .0086, .0070]], ring: [[.0835, -.0285], -.0160, [.0415, .0265, .0225], [.0100, .0089, .0081, .0066]], pinky: [[.0760, -.0255], -.0345, [.0325, .0190, .0195], [.0090, .0079, .0071, .0059]] };
const SPREAD = { index: -.002, middle: 0, ring: .0015, pinky: .004 };
function curl(m, ls, rs, R) { let a = [...m], th = -10; const ang = [], lim = [96, 108, 72]; for (let i = 0; i < 3; i++) { const l = ls[i], r = (rs[i] + rs[i + 1]) / 2; let best = th; for (let d = i ? 0 : -12; d < lim[i]; d += .5) { const t = (th + d) * PI / 180, b = [a[0] + l * cos(t), a[1] + l * sin(t)]; let q = 9; for (let k = 0; k <= 8; k++) q = min(q, hypot(mix(a[0], b[0], k / 8) - CC[0], mix(a[1], b[1], k / 8) - CC[1])); best = th + d; if (q <= R + r - .0006) break; } ang.push(best - th); th = best; const t = th * PI / 180; a = [a[0] + l * cos(t), a[1] + l * sin(t)]; } return ang; }
const ANG = {}; const angOf = (R) => ANG[R] ??= Object.fromEntries(Object.entries(FING).map(([n, [m, , ls, rs]]) => [n, curl(m, ls, rs, R)]));
/** 関節を c（0=伸ばした手、1=根元が触れた、2=次の節、3=全部）まで曲げた骨 */
function bones(R, c = 3) { const A = angOf(R), J = {}; for (const n in FING) { const [m, lat, ls] = FING[n]; let a = [...m], th = -10; const q = [[...a, lat]]; ls.forEach((l, i) => { const k = sat(c - i), e = k * k * (3 - 2 * k); th += mix(i ? 4 : -4, A[n][i], e); const t = th * PI / 180; a = [a[0] + l * cos(t), a[1] + l * sin(t)]; q.push([...a, lat + SPREAD[n] * (i + 1) / 3]); }); J[n] = q; }
  const k = R + .0095, o = 1 - st(1.6, 3, c), T = [[.016, -.006, .021], [.047, .0035, .0425], [.0690, k * .86, .0455], [.0905, k + .0045, .0300]], F = [[.016, -.006, .021], [.043, .004, .052], [.066, .012, .076], [.082, .016, .098]]; return { J, T: T.map((p, i) => p.map((v, d) => mix(v, F[i][d], o))), R }; }
const smin = (a, b, k) => { if (k < 1e-6) return min(a, b); const h = sat(.5 + .5 * (b - a) / k); return b * (1 - h) + a * h - k * h * (1 - h); };
function cone(x, y, z, c) { const dx = x - c[0], dy = y - c[1], dz = z - c[2], t = sat((dx * c[3] + dy * c[4] + dz * c[5]) * c[6]), ex = dx - t * c[3], ey = dy - t * c[4], ez = dz - t * c[5]; return sqrt(ex * ex + ey * ey + ez * ez) - (c[7] + c[8] * t); }
const CN = (a, b, ra, rb) => { const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]]; return [a[0], a[1], a[2], d[0], d[1], d[2], 1 / max(1e-12, d[0] ** 2 + d[1] ** 2 + d[2] ** 2), ra, rb - ra]; }, SP = (p, r) => CN(p, [p[0], p[1], p[2] + 1e-6], r, r);
const ell = (x, y, z, c, r) => { const a = (x - c[0]) / r[0], b = (y - c[1]) / r[1], d = (z - c[2]) / r[2], k0 = sqrt(a * a + b * b + d * d), k1 = hypot(a / r[0], b / r[1], d / r[2]); return k0 * (k0 - 1) / max(k1, 1e-9); };
/** 手の距離関数。o.k なめらかな min の幅の倍率、o.flesh 母指球・腱などの肉付け、o.palm 掌 */
function field({ J, T, R }, o = {}) { const kk = o.k ?? 1, flesh = o.flesh ?? 1, palm = o.palm ?? 1, FI = [], PA = [], TE = [], tr = [.0150, .0118, .0102, .0078];
  for (const n in J) { const q = J[n], rs = FING[n][3], L = [], add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]]; for (let i = 0; i < 3; i++) L.push([CN(q[i], q[i + 1], rs[i], rs[i + 1]), .0028]);
    if (flesh) { L.push([SP(q[3].map((v, d) => v * .62 + q[2][d] * .38), rs[3] * 1.16), .003], [SP(q[1], rs[1] * .99), .003]); for (const i of [0, 1]) { const m = q[i].map((v, d) => (v + q[i + 1][d]) / 2), c = [CC[0] - m[0], CC[1] - m[1]], l = hypot(...c) + 1e-9, k = i ? .0012 : .0016, m2 = [m[0] + c[0] / l * k, m[1] + c[1] / l * k, m[2]], ax = q[i + 1].map((v, d) => (v - q[i][d]) * .22), r = (rs[i] + rs[i + 1]) / 2; L.push([CN(m2.map((v, d) => v - ax[d]), m2.map((v, d) => v + ax[d]), r * 1.05, r * 1.02), .005]); } }
    FI.push(L); const l = q[0][2]; PA.push(CN([.004, -.004, l * .5], add(q[0], [-.004, .0015, 0]), .0150, n === 'pinky' ? .0112 : .0128)); TE.push([CN([.012, -.0155, l * .45], add(q[0], [-.006, -.0088, 0]), .0016, .0024), .006], [SP(add(q[0], [.001, -.0035, 0]), rs[0] * .98), .007]); }
  const TH = [0, 1, 2].map((i) => [CN(T[i], T[i + 1], tr[i], tr[i + 1]), .004]); TH.push([SP(T[3].map((v, d) => v * .6 + T[2][d] * .4 + (d === 1 ? -.0012 : 0)), tr[3] * 1.22), .004]);
  const uni = (L, x, y, z) => { let s = 9; for (let i = 0; i < L.length; i++) { const d = cone(x, y, z, L[i][0]); s = i ? smin(s, d, L[i][1] * kk) : d; } return s; };
  return (x, y, z) => { let fg = 9; for (let i = 0; i < 4; i++) { const s = uni(FI[i], x, y, z); fg = i ? smin(fg, s, .0011 * kk) : s; } let pal = 9; for (let i = 0; i < 4; i++) { const d = cone(x, y, z, PA[i]); pal = i ? smin(pal, d, .012 * kk) : d; }
    if (flesh) { pal = smin(pal, ell(x, y, z, [.044, .0035, .0265], [.033, .0135, .0165]), .012 * kk); pal = smin(pal, ell(x, y, z, [.043, .0015, -.0265], [.034, .0120, .0125]), .012 * kk); }
    { const t = sat(-x / .062), a = .0195 - .0015 * t, b = .0275 - .002 * t; let w = (sqrt((y / a) ** 2 + (z / b) ** 2) - 1) * a; w = max(w, x - .012, -.062 - x); pal = smin(pal, w, .016 * kk); } if (flesh) for (const [c, k] of TE) pal = smin(pal, cone(x, y, z, c), k * kk); pal = max(pal, -(hypot(x - CC[0], y - CC[1]) - (R - .0006)));
    const o2 = smin(pal, fg, .0045 * kk), s = uni(TH, x, y, z), g = sat((x - .040) / .018); return smin(o2, s, .010 * kk) * (1 - g) + smin(o2, s, .0010 * kk) * g; }; }
const ED = [[0, 1], [1, 2], [2, 3], [3, 0], [4, 5], [5, 6], [6, 7], [7, 4], [0, 4], [1, 5], [2, 6], [3, 7]], CO = [[0, 0, 0], [1, 0, 0], [1, 1, 0], [0, 1, 0], [0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]];
/** 距離 0 の面を marching cubes で取り出し、proj 回だけ勾配の向きに面へ寄せる */
function surface(f, { h = .0055, proj = 1, hiX = .130 } = {}) { const lo = [-.064, -.052, -.056], hi = [hiX, .058, .112], N = lo.map((a, d) => Math.ceil((hi[d] - a) / h) + 1), G = new Float32Array(N[0] * N[1] * N[2]), id = (i, j, k) => i + N[0] * (j + N[1] * k), S = 3; let ev = 0;
  // 粗い格子で面の近くだけを選んでから、細かい格子を計算する
  G.fill(1); const far = h * S * 1.75; for (let k = 0; k < N[2]; k += S) for (let j = 0; j < N[1]; j += S) for (let i = 0; i < N[0]; i += S) { const v = f(lo[0] + h * (i + 1), lo[1] + h * (j + 1), lo[2] + h * (k + 1)); ev++; if (v > far) continue; for (let c = k; c < min(N[2], k + S); c++) for (let b = j; b < min(N[1], j + S); b++) for (let a = i; a < min(N[0], i + S); a++) { G[id(a, b, c)] = v < -far ? -1 : f(lo[0] + h * a, lo[1] + h * b, lo[2] + h * c); ev++; } }
  const V = [], IX = [], memo = new Map(), e = 2e-4; for (let k = 0; k < N[2] - 1; k++) for (let j = 0; j < N[1] - 1; j++) for (let i = 0; i < N[0] - 1; i++) { let cs = 0; const v = CO.map(([a, b, c]) => G[id(i + a, j + b, k + c)]); for (let q = 0; q < 8; q++) if (v[q] < 0) cs |= 1 << q; if (!edgeTable[cs]) continue; const E = []; for (let q = 0; triTable[cs * 16 + q] >= 0; q++) { const ed = triTable[cs * 16 + q]; if (E[ed] === undefined) { const [a, b] = ED[ed], A = CO[a], B = CO[b], ia = id(i + A[0], j + A[1], k + A[2]), ib = id(i + B[0], j + B[1], k + B[2]), key = min(ia, ib) * 4 + (A[0] !== B[0] ? 0 : A[1] !== B[1] ? 1 : 2); let w = memo.get(key); if (w === undefined) { const t = v[a] / (v[a] - v[b]); w = V.length / 3; V.push(lo[0] + h * (i + mix(A[0], B[0], t)), lo[1] + h * (j + mix(A[1], B[1], t)), lo[2] + h * (k + mix(A[2], B[2], t))); memo.set(key, w); } E[ed] = w; } IX.push(E[ed]); } }
  const n = V.length / 3, pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3), a0 = new Float32Array(n * 4); for (let i = 0; i < n; i++) { let x = V[i * 3], y = V[i * 3 + 1], z = V[i * 3 + 2], gx = 0, gy = 0, gz = 1; for (let r = 0; r <= proj; r++) { const d = f(x, y, z); gx = (f(x + e, y, z) - d) / e; gy = (f(x, y + e, z) - d) / e; gz = (f(x, y, z + e) - d) / e; ev += 4; if (r < proj) { const q = d / max(.2, gx * gx + gy * gy + gz * gz); x -= gx * q; y -= gy * q; z -= gz * q; } } const l = hypot(gx, gy, gz) || 1; gx /= l; gy /= l; gz /= l; const ao = sat(f(x + gx * .007, y + gy * .007, z + gz * .007) / .007) * .55 + sat(f(x + gx * .016, y + gy * .016, z + gz * .016) / .016) * .45, s = (.34 + .66 * ao) * .8, pm = sat(gy * 1.4 - .2); ev += 2;
    pos.set([.200 - y, .79 - x, z], i * 3); nor.set([-gy, -gx, gz], i * 3); col.set([.318 * s * (1 + .12 * pm), .188 * s * (1 + .1 * pm), .122 * s * (1 + .1 * pm)], i * 3); a0.set([0, 0, 1, .25], i * 4); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('a0', new THREE.BufferAttribute(a0, 4)); const T = new Uint32Array(IX); /* 面の向きをそろえる */ for (let t = 0; t < T.length; t += 3) { const [a, b, c] = [T[t], T[t + 1], T[t + 2]], p = (i, d) => pos[i * 3 + d], ux = p(b, 0) - p(a, 0), uy = p(b, 1) - p(a, 1), uz = p(b, 2) - p(a, 2), wx = p(c, 0) - p(a, 0), wy = p(c, 1) - p(a, 1), wz = p(c, 2) - p(a, 2); if ((uy * wz - uz * wy) * nor[a * 3] + (uz * wx - ux * wz) * nor[a * 3 + 1] + (ux * wy - uy * wx) * nor[a * 3 + 2] < 0) { T[t + 1] = c; T[t + 2] = b; } } g.setIndex(new THREE.BufferAttribute(T, 1)); const q = unindex(g); q.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(q.attributes.position.count * 2), 2)); q.userData = { verts: n, tris: IX.length / 3, evals: ev }; return q; }
const HANDP = [.200, .715, 0], h2w = (e, p) => e.at(.200 - p[1], .79 - p[0], p[2]);
const rodGeo = (R, L = .30, c = '#5a1e16') => unindex(clean(P(new THREE.CylinderGeometry(R, R, L, 28), c, 0, 0, 0, 0, { rx: PI / 2, gl: .5 })).translate(.200, .715, 0));
const rodDir = (R, u, L = .30, c = '#4c2a14') => { const g = P(new THREE.CylinderGeometry(R, R, L, 28), c, 0, 0, 0, 0, { gl: .5 }), l = hypot(...u), d = V3(-u[1] / l, -u[0] / l, u[2] / l); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V3(0, 1, 0), d)); return unindex(clean(g).translate(.200, .715, 0)); };

/* ───────── 画面へ描く札・線 ───────── */
const F = (s, b) => `${b ? 700 : 500} ${s}px "Noto Sans JP","Yu Gothic UI",sans-serif`;
function tagBox(g, s, x, y, { c = OR, size = 15, sub } = {}) { g.font = F(size, 1); const w = max(g.measureText(s).width, sub ? (g.font = F(size * .8), g.measureText(sub).width) : 0) + 20, h = sub ? size * 2.45 : size * 1.75; x = max(6, min(g.w - w - 6, x)); g.fillStyle = 'rgba(8,11,15,.80)'; g.fillRect(x, y - h / 2, w, h); g.fillStyle = c; g.fillRect(x, y - h / 2, 3, h); g.font = F(size, 1); g.fillStyle = '#f4f1ea'; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText(s, x + 11, sub ? y - h * .20 : y); if (sub) { g.font = F(size * .8); g.fillStyle = '#c3c8cf'; g.fillText(sub, x + 11, y + h * .24); } return [x, y, w, h]; }
function call(g, p, s, dx, dy, o = {}) { const q = K.project(p.x, p.y, p.z); if (!q || q.on === false) return; const c = o.c ?? OR, a = o.a ?? 1; if (a <= 0) return; g.save(); g.globalAlpha *= a; g.strokeStyle = c; g.lineWidth = 2; g.beginPath(); g.arc(q.x, q.y, 5, 0, TAU); g.stroke(); const X = q.x + dx, Y = q.y + dy; g.beginPath(); g.moveTo(q.x + dx * .06, q.y + dy * .06); g.lineTo(X, Y); g.stroke(); g.font = F(o.size ?? 15, 1); const w = g.measureText(s).width + 20; tagBox(g, s, dx < 0 ? X - w : X, Y, o); g.restore(); }
const line = (g, a, b, c, w = 2, dash) => { const p = K.project(a.x, a.y, a.z), q = K.project(b.x, b.y, b.z); if (p?.on === false || q?.on === false) return; g.strokeStyle = c; g.lineWidth = w; g.setLineDash(dash ?? []); g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(q.x, q.y); g.stroke(); g.setLineDash([]); };
const dot = (g, a, r, c) => { const p = K.project(a.x, a.y, a.z); if (p?.on === false) return; g.fillStyle = c; g.beginPath(); g.arc(p.x, p.y, r, 0, TAU); g.fill(); };
const pane = (g, x, y, w, h, t) => { g.fillStyle = 'rgba(8,11,15,.86)'; g.fillRect(x, y, w, h); g.strokeStyle = 'rgba(255,255,255,.22)'; g.lineWidth = 1; g.strokeRect(x + .5, y + .5, w - 1, h - 1); if (t) { g.font = F(13, 1); g.fillStyle = '#dfe4ea'; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText(t, x + 12, y + 16); } };

/* ───────── 章ごとの舞台 ───────── */
// 展示の場所：木が無く（半径42m）、平らで、他の部隊から100m以上離れ、北側に西軍の陣が見える所を、地図の全域から計算で探した結果
const S = 3.2, SA = 6.4, ca = (x, y, z) => [x * SA, y * SA, z * SA], X = {}, MEADOW = [-2430, -870], c = (x, y, z) => [x * S, y * S, z * S], A = (f) => (kit, k, now) => { try { f(k, now ?? performance.now() / 1000); } catch (e) { if (!X.err) { X.err = 1; console.error('v02 anim', e); } } };
/** 画面の 13〜72%（字幕と題に重ならない帯）に、高さ y0〜y1 の物がちょうど収まるカメラを返す。yaw 右回りの度、o = { fov, sx 画面の右へ寄せる量 -1〜1, x, z 注視点, el 見下ろしの度 } */
const fr = (y0, y1, yaw = 0, o = {}) => { const fov = o.fov ?? 32, T = Math.tan(fov * PI / 360), d = (y1 - y0) / (1.18 * T), a = yaw * PI / 180, e = (o.el ?? 3) * PI / 180, cy = y1 - .74 * T * d, s = -(o.sx ?? 0) * d * T * 1.78, x = (o.x ?? 0) + s * cos(a), z = (o.z ?? 0) - s * sin(a); return { cam: [x + sin(a) * cos(e) * d, max(.3, cy + sin(e) * d), z + cos(a) * cos(e) * d], look: [x, cy, z], fov, up0: 1 }; };
const f1 = (y0, y1, yaw, o = {}) => fr(y0 * S, y1 * S, yaw, { ...o, x: (o.x ?? 0) * S, z: (o.z ?? 0) * S }), DY = .80, fa = (y0, y1, yaw, o = {}) => fr((y0 - DY) * SA, (y1 - DY) * SA, yaw, { fov: 30, ...o, x: (o.x ?? 0) * SA, z: (o.z ?? 0) * SA });
const seqTo = (g, r, w) => { const L = g.userData.parts.filter((p) => p.rank <= r); return L.length ? L[L.length - 1].o * (1 - w) + w + .002 : 0; };
/** 威糸の詰まり具合を変えた胴だけを作る。[札, 威糸, …] の順で部品が返る */
const cuirass = (id, dens, dou) => { const w = { ...WHO[id], la: [WHO[id].la[0], dens], dou: dou ?? 'ito' }, ps = []; yoroi(ps, w, TOOL); return ps; };
// 前の版の描き方：一枚の帯に、威糸の模様をシェーダーで描く（hero.js の lame と同じ断面と uv）
const PROF = [[0, 0], [.10, .0035], [.86, .0045], [.97, .0040], [1, .0012], [.97, -.002]];
const lameOld = (y, rx, rz, a0, a1, n = 64) => TOOL.sheet(n, 5, (u, v) => { const [q, e] = PROF[round(v * 5)], a = mix(a0, a1, u), r = e + .003 * q; return [sin(a) * (rx + r), y - .083 * q, .004 + cos(a) * (rz + r)]; }, (u, v) => [u * round((rx + rz) / 2 * abs(a1 - a0) / .0105), PROF[round(v * 5)][0]]);
const frontOnly = (g, y0, y1, a = 1.25) => pick(g, (i, q) => { const [x, y, z] = xyzOf(q, i); return y > y0 && y < y1 && abs(Math.atan2(x, z)) < a; });
const parts = (g) => g.userData.parts.length;

const chapters = [
/* ═════ 2-1 ═════ */
{ id: '2-1', title: 'モデルファイルを持たない', question: '兵士の体と鎧の3Dモデルは、どこに入っているのか。', answer: '入っていない。起動のたびに、JavaScript の関数が組み立てる。ファイルにあるのは頭と手だけ。',
  scene: { t: 7.75, at: MEADOW, ...f1(-.05, 1.95, 32), play: true, rate: 1 },
  beats: [
    { lead: 'この足軽の設計図は、どのファイルにも無い', text: '寄りの足軽1人分。具足も武具も .glb や .fbx ではなく、起動時に JavaScript の関数が返した BufferGeometry。テクスチャも貼っていない。', sec: 7, ...f1(.30, 1.95, -10), ease: 'inout',
      anim: A((k, t) => { X.foot.x(0, 1, .1, 0); X.foot.rot(.25 + .5 * k); X.foot.wire(0); }) },
    { lead: '関数を呼ぶたびに、部品が一つ生まれる', text: '脚→腕→胴→笠→武具と、生成関数を呼んだ順に部品を戻している。画面の数は、いま生成した形から、つながった面の数を数えた値。', sec: 15, ...f1(-.05, 1.95, 22, { sx: .12 }), ease: 'inout',
      big: [() => fmt(X.foot ? X.shown : 0), '個の部品（表示中）'], anim: A((k) => { const e = st(0, .92, k) * 1.0; X.foot.x(1.5, k * 1.09, .06, 1); X.foot.u.uHot.value = 1; X.foot.rot(.75 - 1.1 * k); X.shown = X.foot.g.userData.parts.filter((p) => p.o * .94 < k * 1.09).length; void e; }) },
    { lead: '使う道具は三つ。輪をつなぐ、面を曲げる、線に沿わせる', text: '左から loft（楕円断面の輪の列を縫う。鞘・銃床）、sheet（(u,v)→xyz の関数を格子で評価。札・袴）、tube（Catmull-Rom 曲線に円を沿わせる。紐・覆輪）。', sec: 13, ...fr(2.1, 5.4, 4), ease: 'inout',
      anim: A((k) => { X.foot.vis(false); X.tri.forEach((e, i) => { const s = sat((k - .03 - i * .15) / .17), n = e.m.geometry.attributes.position.count; e.vis(s > 0); e.m.geometry.setDrawRange(0, floor(n * s / 3) * 3); e.wire(1, 9, .86); e.rot(.5 + k * 1.6 + i); }); }), leave: () => { X.foot?.vis(true); X.tri?.forEach((e) => e.vis(false)); },
      dr: (g, k) => X.tri?.forEach((e, i) => { call(g, e.u.uPos.value.clone().add(V3(0, [-.08, -.22, -1.0][i], 0)), ['loft(輪の列)', 'sheet((u,v) → xyz)', 'tube(曲線, 半径)'][i], -44, 40, { c: CY, a: st(.05 + i * .15, .12 + i * .15, k) }); }) },
    { lead: '骨組みを透かすと、面の細かさの配り方が見える', text: '三角形は、縁の丸みと鋲のような小物に多く、平らな板には少ない。UV は模様の座標として使い、テクスチャの展開図は作らない。', sec: 9, ...f1(.45, 1.95, 24, { sx: .16 }), ease: 'out', big: [() => fmt(X.foot ? X.foot.g.userData.tris : 0), '三角形（寄りの足軽1人）'],
      anim: A((k) => { X.foot.x(0, 1, .1, 0); X.foot.u.uHot.value = 0; X.foot.wire(1, mix(-.1, 3.1, st(0, .75, k)), .9); X.foot.rot(-.35 + .6 * k); }) },
    { lead: '遠い兵には、粗い版を同じ関数から作る', text: '引数の LOD を上げると、輪の分割数が減り、小物の呼び出しが丸ごと消える。左から寄り専用、LOD 0〜3。色は全巻共通で 0＝赤、1＝緑、2＝青、3＝黄。', sec: 12, ...f1(-.05, 2.30, 8, { x: 1.6 }), ease: 'inout',
      anim: A((k) => { X.foot.wire(0); X.foot.rot(.35); X.lod.forEach((e, i) => { const s = st(.05 + i * .13, .22 + i * .13, k); e.vis(s > .01); e.u.uScl.value = S * s; e.rot(.35); e.wire(st(.55, .75, k), 9, .7); }); }), leave: () => X.lod?.forEach((e) => e.vis(false)),
      dr: (g, k) => { if (!X.lod) return; call(g, X.foot.at(0, 1.83, 0), '寄り専用', -46, -34, { c: '#fff', sub: fmt(X.foot.g.userData.tris) + ' 三角形' }); X.lod.forEach((e, i) => call(g, e.at(0, 1.83, 0), 'LOD ' + i, -46, -34, { c: LODC[i], a: st(.15 + i * .13, .25 + i * .13, k), sub: fmt(e.g.userData.tris) + ' 三角形' })); } },
    { lead: '例外は、頭と手の1.33MB。人の形だけは型から始める', text: '頭は MakeHuman の CC0 素体を変形して焼いた head.bin 921,896 バイト、手は自作の hands.bin 411,744 バイト。ここだけ色を残した。手の作り方は 2-6 で見せる。', sec: 10, ...f1(.62, 1.95, 16, { sx: .20 }), ease: 'out', big: ['1.33 MB', '頭と手のデータ'],
      anim: A((k) => { X.foot.rot(.3 - .5 * k); X.foot.u.uOnly.value.set(.20, .30, st(0, .25, k) * (1 - st(.85, 1, k)), 1); }), leave: () => { X.foot?.u.uOnly.value.set(0, 0, 0, 0); } },
  ],
  numbers: [['生成コード', 'bodies.js 98 行、hero.js 123 行、yoroi.js 92 行、lords.js 213 行', '元の版の行数（1行が長い）'], ['頭と手のデータ', '921,896 + 411,744 バイト', 'site/data/head.bin, hands.bin'], ['兵種 × LOD', '10 種 × 4 段 ＋ 寄り専用', 'troops.js TYPES, LODS'], ['1頂点の属性', 'position, normal, uv, color, a0(4), bn(3)', 'bodies.js P()']],
  code: { file: 'bodies.js', title: 'loft：楕円断面の輪の列を縫う', text: `export function loft(R, s = 8, cap = true) {   // R = [x, y, z, 横半径, 前後半径] の列
  const N = R.length, ctr = R.map((r) => V3(r[0], r[1], r[2])), ring = R.map((r, i) => {
    const t = ctr[min(N-1, i+1)].clone().sub(ctr[max(0, i-1)]).normalize(), …   // 接線は前後の中心差分
    sd.crossVectors(up, t).normalize();
    return Array.from({ length: s }, (_, k) => { const a = k / s * 6.28318;
      return ctr[i].clone().addScaledVector(sd, cos(a) * r[3]).addScaledVector(up, sin(a) * r[4]); }); });` },
  refs: [{ title: 'MakeHuman（基本人体と変形データ）', who: 'MakeHuman Community', where: 'CC0 1.0', url: 'http://www.makehumancommunity.org/', same: '頭の素体の出どころ', diff: '一つの頭に絞り、変形6種と頂点色を焼いて量子化した', ok: false }],
  limits: '巻2の展示は、兵と同じシェーダーに、武将の寄りで使う補助光を足して撮っている。形を直すたびにコードを編集するので、彫刻のような有機的な形には向かない。頭と手だけデータを持つのはそのため。生成は起動時の CPU 時間に乗る。一方で、寸法を引数にできるので、個体差・LOD・人ごとの違いを同じ関数で作れる。',
},
/* ═════ 2-2a ═════ */
{ id: '2-2a', title: '甲冑 1：札と威糸', question: '糸で綴じた鎧は、どうすれば寄っても「板に描いた絵」に見えないのか。', answer: '威糸を一本ずつ半円断面の形にする。輪郭と影が本物になり、細かい撚りだけをシェーダーに任せる。',
  scene: { t: 7.75, at: MEADOW, ...fa(1.00, 1.46, 38), play: true, rate: 1 },
  beats: [
    { lead: '糸の一本ずつに、影が落ちている', text: '武将の胴。黒い札を絹の組紐で上下に綴じ合わせる「威し」を、曲面の上に組んだ。画像は一枚も使っていない。', sec: 6, ...fa(1.07, 1.37, 26), ease: 'inout', anim: A((k) => { show2a(1); X.new.uncut(); X.new.x(0, 1, .1, 0); X.new.rot(.20 - .35 * k); }) },
    { lead: '前の版は、板に縞を描いただけだった', text: '左が前の版。1段を1枚の帯にし、uv から威糸の縞をシェーダーで描く。右が今の版。同じ威糸の色と密度、同じ光。斜めから見ると、輪郭と影の有無で差が出る。', sec: 12, ...fa(.88, 1.45, 0), ease: 'inout', anim: A((k) => { show2a(2); const y = .95 * sin(k * TAU); X.old.rot(y); X.pair.rot(y); }),
      dr: (g) => { if (!X.old) return; call(g, X.old.at(0, 1.17, .15), '前：模様で描く', -120, 90, { c: GR, sub: fmt(X.old.g.userData.tris) + ' 三角形' }); call(g, X.pair.at(0, 1.17, .15), '今：形にする', 60, 90, { sub: fmt(X.pair.g.userData.tris) + ' 三角形' }); } },
    { lead: '札の一段は、曲がった方眼紙だと考える', text: '位置を返す関数 S(u, q, e) を一つ渡す。u は横、q は縦、e は面からの浮き。札の断面は7点の表 PF で、裾に厚みを見せて折り返す。胴・袖・草摺・佩楯・錣は S だけが違う。', sec: 12, ...fa(1.20, 1.36, 8, { el: 8, z: .1 }), ease: 'out',
      anim: A((k) => { show2a(3); X.plate.rot(.15 - .2 * k); X.plate.wire(1, 9, mix(.2, .85, st(0, .3, k))); }),
      dr: (g, k) => { const e = X.plate; if (!e) return; const s = S0; const a = st(.08, .2, k), P0 = e.at(...s(.46, 0, .012)); g.save(); g.globalAlpha = a; for (let i = 0; i < 12; i++) line(g, e.at(...s(.46 + i * .008, 0, .012)), e.at(...s(.468 + i * .008, 0, .012)), CY, 4); call(g, e.at(...s(.556, 0, .012)), 'u：横（札の枚数）', 40, -50, { c: CY }); g.globalAlpha = st(.25, .37, k); if (k > .25) { line(g, P0, e.at(...s(.46, 1, .012)), OR, 4); call(g, e.at(...s(.46, 1, .012)), 'q：縦（0 上端 〜 1 裾）', -40, 60); } g.globalAlpha = st(.42, .54, k); if (k > .42) { line(g, P0, e.at(...s(.46, 0, .055)), '#fff', 4); call(g, e.at(...s(.46, 0, .055)), 'e：面からの浮き', -50, -60, { c: '#fff' }); } g.restore(); } },
    { lead: '威糸を、一本ずつ通していく', text: '毛引威は札1枚に縦の紐を1本、その下に斜めの紐を1本。幅・太さ・浮きと傾きを、番号から作る乱数で少しずつ変え、機械的な繰り返しを避ける。', sec: 13, ...fa(1.06, 1.42, 10, { sx: .12, z: .1 }), ease: 'inout', big: [() => fmt(X.new ? X.cordsShown : 0), '本の紐（表示中の胴）'],
      anim: A((k) => { show2a(4); const s = k * 1.05; X.new.x(1.1, s, .10, 1); X.new.u.uHot.value = 1; X.new.rot(-.05 + .1 * k); X.cordsShown = X.new.g.userData.parts.filter((p) => p.gl < 1.15 && p.o * .9 < s).length; }), leave: () => { if (X.new) { X.new.x(0, 1, .1, 0); X.new.u.uHot.value = 0; } } },
    { lead: '断面は半円。わずか5点で丸く見せる', text: '縦に切った断面。橙が切り口の内側。紐は幅方向5頂点（K=4）の半円で、札から浮かせて中ほどを膨らませる。根元の頂点色を暗く焼き、隙間の遮蔽を補う。', sec: 11, ...fa(1.165, 1.36, 62, { x: -.02, z: .15, el: 2 }), ease: 'out', anim: A((k) => { show2a(4); X.new.x(0, 1, .1, 0); X.new.rot(0); X.new.cut(1, 0, 0, mix(.10, -.02, st(0, .4, k)), .012); X.new.wire(st(.5, .7, k), 9, .55); }), leave: () => { X.new?.uncut(); X.new?.wire(0); },
      dr: (g, k) => { if (X.new && k > .55) call(g, X.new.at(-.022, 1.285, .158), '半円の帯：5頂点 × 6段', 70, -70, { a: st(.55, .65, k), sub: '厚み 3.0〜3.6 mm' }); } },
    { lead: '詰まり具合の数字一つで、流儀が変わる', text: 'dens が .5 以上なら毛引（全面に詰める）、未満なら素懸（二本組を間を空けて並べ、×で留める）。間隔は 75mm から 45mm へ連続に変わる。人ごとの表 WHO がこの値を持つ。', sec: 13, ...fa(.90, 1.45, -16, { sx: .12 }), ease: 'inout', knobs: ['v02dens'],
      anim: A((k) => { show2a(6); if (!X.knobbed) densTo([.05, .20, .40, .90][min(3, floor(k * 4.4))]); X.dens.forEach((e) => e.rot(-.25 + .5 * k)); }), dr: (g) => { if (X.dens) call(g, X.dens[X.di].at(.06, 1.20, .15), 'dens = ' + [.05, .20, .40, .90][X.di].toFixed(2), 90, 40, { sub: X.di > 2 ? '毛引威' : '素懸威' }); }, leave: () => { X.knobbed = 0; } },
  ],
  numbers: [['札1枚の幅', '9.8 mm（PIT）', 'yoroi.js'], ['紐の断面', '4 分割・5 頂点の半円', 'yoroi.js cordSet K'], ['紐の根元の色', '.30 〜 1 倍（頂点色に焼く遮蔽）', 'yoroi.js cordSet col'], ['毛引の紐', '1枚に縦1本＋斜め1本。縦は6段、斜めは4段の輪', 'yoroi.js row'], ['素懸の間隔', 'mix(.075, .045, dens×2) m', 'yoroi.js row'], ['部品の三角形（1人）', '石田 43,744→209,460／島津 73,171→325,143', 'docs/yoroi_to_te.md の実測（前→今）']],
  code: { file: 'yoroi.js', title: '毛引威：札1枚に縦の紐と斜めの紐', text: `for (let i = 0; i < n; i++) { const r = rnd(id0 + i), u = (i + .5 + (r - .5) * .16) / n, h = rnd(id0 + i + .5);
  C.push({ u: u - .22 / n, du: .48 + .16 * (h - .5), q0: q(-.10), q1: q(.50),
           w: PIT * (1.02 + .08 * r), th: .0030 + .0006 * h, up: .0016 + .0012 * r, n: 5, len: 5.2, id: id0 + i });
  C.push({ u: u - .50 / n, du: 1.05, q0: q(.635), q1: q(.80),
           w: PIT * .92, th: .0030, up: .0010 + .0008 * h, n: 3, len: 2.1, id: id0 + i + 150 }); }` },
  limits: '組み立ては1人 11〜32ms から 64〜114ms に増えた（計測中は他の作業も動いていた）。台詞の前に作って隠しているが、弱点として残る。中距離ではこの形を使わず、粗い版に替える。撚り・錆・埃は形ではなくシェーダー（巻3）。',
},
/* ═════ 2-2b ═════ */
{ id: '2-2b', title: '甲冑 2：一領を組む', question: '一人の武将の甲冑は、いくつの部品でできているのか。', answer: '数千。部品ごとに骨の重みを持たせてあるので、分解しても、組んでも、そのまま動く。',
  scene: { t: 7.75, at: [-2605.5, -1304.7], cam: [6.2, 4.1, 4.4], look: [0, 3.5, 0], fov: 30, play: true, rate: 1 },
  beats: [
    { lead: '石田三成。戦場で、いま動いている姿', text: '息をし、馬に揺られている本編の武将そのもの。これから、この場で甲冑だけを分解する。', sec: 5, cam: [5.0, 3.9, 3.8], look: [0, 3.5, 0], ease: 'inout', anim: A(() => live().set(0, 1, .1)) },
    { lead: '甲冑が、部品に戻る', text: '各部品を、中心から外へ向けて頂点シェーダーでずらす。ずらした後に骨の変形を掛けるので、浮いた部品も騎乗の姿勢と息の揺れに付いて動く。', sec: 13, cam: [8.6, 4.9, 7.4], look: [0, 4.25, 0], ease: 'inout', focus: (kit) => ({ at: kit.at3(-2605.5, -1304.7, 4.0), r: 2.75, dim: .5 }), big: [() => X.lv?.k ? fmt(parts(X.lv.g)) : '—', '個の部品'], anim: A((k) => live().set(1.35 * st(.04, .55, k), 0, .1)),
      dr: (g, k) => { if (k > .62) keyText(g, '三角形 ' + (X.lv?.g ? fmt(X.lv.g.userData.tris) : ''), st(.62, .7, k)); } },
    { lead: '佩楯、籠手、胴。体に近い物から着せる', text: '佩楯は腿の骨、籠手は上腕と前腕の骨に重みを付ける。籠手は布の筒に鎖、上に 9 本の篠と肘金。胴は6段で、石田は上2段が素懸威、下が鋲留の桶側。', sec: 14, cam: [8.0, 4.8, 7.4], look: [0, 4.15, 0], ease: 'inout', focus: (kit) => ({ at: kit.at3(-2605.5, -1304.7, 4.0), r: 2.75, dim: .5 }), anim: A((k) => live().dress(1.35, 0, 3, k)), dr: (g, k) => rankText(g, 0, 3, k) },
    { lead: '草摺、袖、兜。隙間を残したまま重ねる', text: '草摺は7枚×5段で、骨盤と両腿に重みを分け、腰の動きに半分だけ付いて揺れる。袖は6段の札を肩へ緒で結ぶ。', sec: 13, cam: [6.2, 4.6, 6.6], look: [0, 4.0, 0], ease: 'inout', focus: (kit) => ({ at: kit.at3(-2605.5, -1304.7, 4.0), r: 2.75, dim: .5 }), anim: A((k) => live().dress(1.35, 4, 6, k)), dr: (g, k) => rankText(g, 4, 6, k) },
    { lead: '下から骨組みを流すと、糸の密度が見える', text: '光る線が三角形の辺。面のほとんどは威糸と鎖の土台が使う。寄りにいる数人だけがこの版で、離れると中距離用の粗い版へディザで替わる。', sec: 9, cam: [3.4, 3.8, 3.9], look: [0, 3.45, 0], ease: 'inout', anim: A((k) => { live().set(0, 1, .1); live().wire(1, mix(.3, 2.1, st(0, .6, k)) + (k > .72 ? 0 : 0), .85 * (1 - st(.78, .98, k)), 1 - st(.78, .98, k)); }), leave: () => X.lv?.wire(0) },
    { lead: '着せ終わる。そのまま戦いへ戻る', text: '同じ関数に、別の人の表を渡せば別の甲冑になる。胴の型・威糸の色と密度・兜・前立・羽織・持ち物が、人ごとの1行で決まる。', sec: 7, cam: [8.4, 4.6, 7.6], look: [0, 3.3, 0], ease: 'inout', anim: A(() => live().set(0, 1, .1)) },
  ],
  numbers: [['石田三成の寄り用の部品', '209,460 三角形', 'docs/yoroi_to_te.md の実測'], ['共用の体と馬', '129,040 三角形', '同上（6人とも同じ形）'], ['胴', '6 段。糸・胸板下が鋲留・桶側・仏胴の型', 'yoroi.js kind'], ['袖・草摺・佩楯', '6 段／7 枚×5 段／5 段', 'yoroi.js'], ['籠手', '鎖の筒 44×60、筏 6、篠 9、肘金、手甲', 'yoroi.js'], ['寄りの形を持っておく人数', '5 人（使わない順に捨てる）', 'troops.js KEEP']],
  code: { file: 'yoroi.js', title: '袖も草摺も、同じ「弧」に札の段を置くだけ', text: `const arc = (rx, rz, cx, cz, a0, a1, y, h, fl) => (u, q, e) => {
  const a = mix(a0, a1, u), r = e + fl * q; return [cx + sin(a) * (rx + r), y - h * q, cz + cos(a) * (rz + r)]; };
…
for (let i = 0; i < k; i++) R1(arc(r0, r0 - .004, s * (.158 + i * .0045), 0, out - wd, out + wd, y0 - i * .046, .058, .007),
                               2 * wd * r0, b[0], { vis: .21, last: i === k - 1 });` },
  limits: '板どうしの物理的な当たり判定は無い。大きく腕を上げると袖と胴がめり込むことがある。分解表示は解説用で、部品の区切りは「つながった面」を数えたもの（鋲1個、紐1本も1部品）。実際の着用順とは細部が違う。',
},
/* ═════ 2-2c ═════ */
{ id: '2-2c', title: '甲冑 3：兜・鋲・錣・金具', question: '武将ごとに違う兜を、どうやって何種類も作り分けるのか。', answer: '鉢は断面の表と筋の数だけで変える。前立と脇立は部品の関数を、人ごとの表から選んで付ける。',
  scene: { t: 7.75, at: MEADOW, ...fr(.6, 4.8, -16, { fov: 30 }), play: true, rate: 1 },
  beats: [
    { lead: '五つの兜。すべて同じ一つの関数から', text: '左から石田、島津、福島、井伊、黒田。鉢・眉庇・錣・吹返・前立・脇立・頂の金具を、WHO 表の h の欄だけで切り替える。', sec: 9, ...fr(.45, 4.8, 8, { fov: 30, sx: -.02 }), ease: 'inout', anim: A((k) => { helm(-1); X.h5.forEach((e, i) => { e.rot(.45 * sin(k * 3 + i)); e.x(0, 1, .1, 0); }); }) },
    { lead: '断面の線を一周回し、筋を盛り上げる', text: '鉢は断面の点列 SHAPE を Catmull-Rom で補間し、軸のまわりに回す。角度を筋の数 N で割った余りで、筋の所だけ半径を増やす。石田は N=48、高さ 3.2mm。', sec: 12, ...fr(2.25, 3.50, 14, { fov: 30, sx: .16, el: 10 }), ease: 'out', anim: A((k) => { helm(0); const e = X.h1; e.rot(.3 + k * 1.2); e.wire(1 - st(.75, .95, k), 9, .85); const n = X.bowlN; e.m.geometry.setDrawRange(0, floor(n * st(0, .7, k) / 3) * 3); }), leave: () => X.h1?.m.geometry.setDrawRange(0, Infinity),
      dr: (g, k) => { if (!X.h1 || k < .05) return; const pw = min(270, g.w * .24), x0 = g.w * .06, y0 = g.h * .30; pane(g, x0, y0, pw, pw * .82, '断面（r, y） → 一周'); g.strokeStyle = CY; g.lineWidth = 3; g.beginPath(); for (let i = 0; i <= 40; i++) { const e = i / 40 * 1.6, r = sin(e) * .127, y = .004 + cos(e) * .127, u = x0 + pw * .16 + r / .14 * pw * .62, v = y0 + pw * .72 - y / .14 * pw * .55; i ? g.lineTo(u, v) : g.moveTo(u, v); } g.stroke(); g.strokeStyle = 'rgba(255,255,255,.4)'; g.setLineDash([4, 4]); g.beginPath(); g.moveTo(x0 + pw * .16, y0 + 30); g.lineTo(x0 + pw * .16, y0 + pw * .76); g.stroke(); g.setLineDash([]); } },
    { lead: '鋲も、一つずつ半球を打つ', text: '福島の兜は 12 枚の板を継いだ形。板の継ぎ目に段差を付け、1枚に4個ずつ、半径 2.8mm の球を鉢の面に沿って置く。法線マップではないので、輪郭にも影にも出る。', sec: 10, ...fr(1.95, 3.60, 18, { fov: 30, sx: .12, el: 14 }), ease: 'out', big: [() => String(X.rv ?? ''), '個の鋲（12枚 × 4）'], anim: A((k) => { helm(1); const e = X.h2; e.x(1.5, mix(e.base, 1.01, st(.04, .62, k)), .10, 1); e.u.uHot.value = 1 - st(.62, .75, k); e.rot(-.5 + .9 * k); }) },
    { lead: '錣は五段。切ると、重なりが見える', text: '首を守る錣は、胴と同じ row() に、裾へ開く S(u,q,e) を渡しただけ。橙は切り口の内側。上の段の裾が下の段の頭を隠すので、見えない所の紐は作らない（vis=.25）。', sec: 11, ...fr(1.45, 3.45, 74, { fov: 30, el: 1 }), ease: 'out', anim: A((k) => { helm(2); X.h3.rot(0); X.h3.cut(1, 0, 0, mix(.12, 0, st(.04, .4, k)), .016); }), leave: () => X.h3?.uncut(),
      dr: (g, k) => { if (X.h3 && k > .5) for (const i of [0, 4]) call(g, X.h3.at(0, 1.546 - i * .029, -.155 - i * .017), i ? '5段目' : '1段目', 60, i ? 46 : -46, { a: st(.5, .6, k) }); } },
    { lead: '前立は、金具の関数を足すだけ', text: '島津の鍬形と龍。鍬形は幅の変わる曲線の帯を表裏2枚、龍は loft の胴に円錐の背びれ。覆輪は縁の曲線に tube を沿わせる。金の質感は巻3。', sec: 11, ...fr(1.55, 4.75, 20, { fov: 30 }), ease: 'out', anim: A((k) => { helm(3); const e = X.h4; e.x(1.6, mix(e.base, 1.01, st(.04, .60, k)), .10, 1); e.u.uHot.value = 1 - st(.60, .74, k); e.rot(.5 - .6 * k); }) },
    { lead: '表の一行が、一人の武将になる', text: '兜の形は8種（鉢の断面表6・頭巾・大黒頭巾）と、はちまき。これに前立7種・脇立4種を組み合わせる。どれも新しいデータを足さずに増やせる。', sec: 7, ...fr(.35, 4.9, -5, { fov: 30, sx: -.03 }), ease: 'inout', anim: A((k) => { helm(-1); X.h5.forEach((e, i) => e.rot(.4 * sin(k * 2 + i))); }) },
  ],
  numbers: [['鉢の断面表', 'suji・plate・zunari・tokan・box・ichi', 'lords.js SHAPE'], ['筋の高さ', '3.2 mm（筋兜）、2.0 mm（板の段差）', 'lords.js amp'], ['鉢の分割', 'N×6 × 26（寄り）', 'lords.js nu, nv'], ['鋲', '半径 2.8 mm、7×5 分割の球', 'lords.js plate'], ['錣', '5 段、1段 40 mm', 'yoroi.js shikoro']],
  code: { file: 'lords.js', title: '筋の数で割った余りで、半径を盛る', text: `if (N) { const t = ((a / TAU * N) % 1 + 1) % 1, q = min(t, 1 - t);
  r += (r > .02 ? 1 : r / .02) * amp * (k === 'suji' ? exp(-((q / .13) ** 2))      // 筋兜：細い山
                                                     : t < .10 ? 1 : (1 - t) * .8); }  // 板の重ね：段差` },
  limits: '肖像の特徴を寄せた想像の姿で、現存する甲冑の写しではない。鍬形の裏表は2枚の面で、縁の厚みは作っていない。',
},
/* ═════ 2-2d ═════ */
{ id: '2-2d', title: '甲冑 4：足軽の具足', question: '何万人もいる足軽の具足は、武将と何を変えているのか。', answer: '小札と威糸の紐をやめ、漆の板と鋲と吊り糸にする。実物も量産品なので、形の理屈と軽さが両立する。',
  scene: { t: 7.75, at: MEADOW, ...f1(.30, 1.95, 30), play: true, rate: 1 },
  beats: [
    { lead: '鉄砲足軽。飾りの無い、量産の鎧', text: '実物の写真に寄せて作り直した版。日に焼けて艶の引いた漆、泥、擦れて出た下地は、1枚の粒テクスチャを人ごとの番号でずらしてシェーダーで付ける。', sec: 6, ...f1(.50, 1.92, 14), ease: 'inout', anim: A((k) => { X.foot.x(0, 1, .1, 0); X.foot.rot(.2 + .3 * k); }) },
    { lead: '桶側胴：板五枚を、鋲で留める', text: '横長の板を5段重ね、1段に16個の鋲を打つ。札に分けないので、武将の胴と比べて分割は少ない。胸板と肩上は別の板で、腰へ向けて絞る。', sec: 11, ...f1(.80, 1.42, 16), ease: 'out', anim: A((k) => { grp('dou', k); X.foot.rot(.1 - .4 * k); }), dr: (g, k) => { if (!X.foot || k < .5) return; call(g, X.foot.at(.055, 1.15, .155), '横矧板 5 段', 110, -60, { a: st(.5, .6, k) }); call(g, X.foot.at(-.05, 1.23, .155), '鋲：半径 4 mm の半球', -90, -80, { a: st(.6, .7, k) }); } },
    { lead: '籠手：小さな板と、丸い肘金', text: '肩から肘は小さな板を筏のように並べ、肘は半球の肘金、前腕は細い鉄の篠。袖は付けず、布の袖を見せる。右肘を上げる構えに合わせ、骨の重みは布の筒と共有する。', sec: 10, ...f1(.76, 1.42, 52, { x: .12 }), ease: 'out', anim: A((k) => { grp('kote', k); X.foot.rot(.25 * sin(k * 3)); }), dr: (g, k) => { if (!X.foot || k < .55) return; const a = st(.55, .65, k); call(g, X.foot.at(.27, 1.24, .02), '筏：3 列 × 4 段', 70, -60, { a }); call(g, X.foot.at(.262, 1.05, -.018), '肘金', 90, 0, { a }); call(g, X.foot.at(.25, .90, 0), '篠 5 本', 70, 50, { a }); } },
    { lead: '草摺：板は糸だけで、腰からぶら下がる', text: '六枚・四段。胴の裾との間を空け、「揺るぎの糸」で吊る。骨盤と腿へ最大6割の重みを分けるので、歩くと板が腿に押されて揺れる。', sec: 11, ...f1(.50, 1.02, 14), ease: 'out', anim: A((k) => { grp('kusa', k); X.foot.rot(.55 * sin(k * 3.6)); }), dr: (g, k) => { if (!X.foot || k < .55) return; const a = st(.55, .65, k); call(g, X.foot.at(.09, .885, .135), '揺るぎの糸', 90, -50, { a, c: CY }); call(g, X.foot.at(.09, .72, .175), '草摺 6 枚 × 4 段', 90, 50, { a }); } },
    { lead: '腰と肩に、撃つための道具一式', text: '弾入れの胴乱、口薬入れ、肩から掛けた早合（1発分の筒）が9本、左腕に巻いた火縄。鉄砲足軽の寄りの版だけに付く。', sec: 11, ...f1(.66, 1.30, -14), ease: 'out', anim: A((k) => { grp('kit', k); X.foot.rot(.15 - .3 * k); }), dr: (g, k) => { if (!X.foot || !X.hasKit || k < .55) return; const a = st(.55, .65, k); call(g, X.foot.at(-.150, .872, .18), '胴乱', -80, 40, { a }); call(g, X.foot.at(-.052, .76, .20), '口薬入れ', -40, 80, { a }); call(g, X.foot.at(.0, 1.17, .16), '早合 9 本', 100, -60, { a }); call(g, X.foot.at(.262, .925, .03), '火縄', 80, 20, { a }); } },
    { lead: '同じ形でも、一人ずつ違って見せる', text: '形は全員共通で、背丈・厚み・具足の色・汚れ・頬の髭の有無を、兵の番号から作る乱数で変える。寄り専用の版は同時に最大60人。', sec: 8, ...f1(-.05, 2.30, 24, { x: .7, z: -1, el: 5 }), ease: 'inout', anim: A((k) => { X.foot.x(0, 1, .1, 0); X.foot.u.uHot.value = 0; X.crew.forEach((e, i) => { const s = st(i * .05, i * .05 + .2, k); e.vis(s > .01); e.u.uScl.value = S * s * (.96 + .08 * ((i * 37) % 10) / 10); }); }), leave: () => X.crew?.forEach((e) => e.vis(false)) },
  ],
  numbers: [['胴', '5 段 × 鋲 16、56 分割', 'hero.js torsoH'], ['草摺', '6 枚 × 4 段、10 分割', 'hero.js torsoH'], ['草摺の重み', '骨盤と腿に最大 .60', '同上 bw'], ['籠手', '筏 3×4、肘金 1、篠 5', 'hero.js footKote / armH'], ['寄り専用の人数', '最大 60 人分（騎馬は 2.6 人分）', 'troops.js T.hMax']],
  code: { file: 'hero.js', title: '桶側胴の一段と鋲', text: `for (let i = 0; i < 5; i++) { const y = 1.330 - i * .084, w = .164 + .032 * st(.90, 1.24, y), d = .124 + .030 * st(.90, 1.2, y);
  ps.push(P(lame({ rx: w, rz: d, cz: .004, a0: -PI, a1: PI, y, h: .094, fl: .005, n: 56 }), W1, 0, 0, 0, spine, { arm: 1, gl: .5, keepUV: true }));
  for (let j = 0; j < 16; j++) { const a = (j + .5) / 16 * 2 * PI;
    ps.push(P(new THREE.SphereGeometry(.0040, 6, 3, 0, 2 * PI, 0, PI / 2), '#4a443b', sin(a) * (w + .0055), y - .016, …)); } }` },
  limits: '元の版（a8b3d4f659）の足軽は6段の胴と4段の袖だった。この章はそれを実物の写真に寄せて作り直した今の版。形の違いは兵種と士分・足軽の別だけで、同じ兵種は全員が同じ形。',
},
/* ═════ 2-3 ═════ */
{ id: '2-3', title: '髪と髭のストランドカード', question: '髪と髭の毛羽立ちを、アルファテクスチャ無しでどう出すか。', answer: '先の細い帯を千本単位で、頭の表面から計算して生やす。髪はその下に「毛並みの地」を敷いて隙間を埋める。',
  scene: { t: 7.75, at: MEADOW, ...fr(1.50, 3.80, 32, { fov: 26 }), play: true, rate: 1 },
  beats: [
    { lead: '眉も髭も、一本ずつ生えている', text: '小西行長の頭。素体の顔に、老い・肉付き・骨ばりなどの変形を混ぜて別人にし、その表面に毛を生やす。顔の造形は別に作り直しているため、ここでは毛だけを扱う。', sec: 6, ...fr(1.50, 3.80, 16, { fov: 26 }), ease: 'inout', anim: A((k) => { hairs(0, 1); X.hd.rot(.5 - .4 * k); X.hs.rot(.5 - .4 * k); }) },
    { lead: '毛を全部抜くと、下に「地」がある', text: '髪は、頭の半径を方位×仰角 200×140 の表に焼き、そこから数 mm 浮かせた面を下地に敷く。生え際も式で決める。肌の側にも生え際と髭の剃り跡を頂点色で焼く。', sec: 10, ...fr(1.50, 3.80, 40, { fov: 26 }), ease: 'inout', anim: A((k) => { hairs(0, 1 - st(.08, .45, k)); X.hd.rot(.2 + .3 * k); X.hs.rot(.2 + .3 * k); }) },
    { lead: '頭の表面から、一本ずつ生やしていく', text: '根元と先を頭の表面に投影し、間を少し持ち上げて曲げる。眉は眉山へ、口髭は端へ、顎髭は下へと、場所ごとの向きの式と乱数で並べる。', sec: 13, ...fr(1.50, 3.80, 14, { fov: 26, sx: .12 }), ease: 'inout', big: [() => fmt(X.hs ? X.hShown : 0), '本の毛束（表示中）'], anim: A((k) => { hairs(1, k * 1.05); X.hd.rot(.25 - .4 * k); X.hs.rot(.25 - .4 * k); }) },
    { lead: '一本は、先が細い帯。透明度は使わない', text: '1点に左右2頂点の帯で、幅は w(1−.85t²)。先を尖らせることで、アルファブレンドもソートも要らない。幅は髭で 0.48〜0.58mm、髪で 1.5mm。', sec: 11, ...fr(1.90, 2.62, 10, { fov: 26, sx: .14, z: .5 }), ease: 'out', anim: A((k) => { hairs(0, 1); X.hd.rot(0); X.hs.rot(0); X.hs.wire(st(.1, .3, k) * (1 - st(.88, 1, k)), 9, .5); }), leave: () => X.hs?.wire(0),
      dr: (g, k) => { const w = min(300, g.w * .27), x = g.w * .06, y = g.h * .34, h = w * .62, a = st(.2, .35, k); if (a <= 0) return; g.save(); g.globalAlpha = a; pane(g, x, y, w, h, '一本の帯：幅 = w(1−.85t²)'); const s = st(.25, .7, k); g.fillStyle = 'rgba(90,214,255,.25)'; g.strokeStyle = CY; g.lineWidth = 1.5; const pt = (t, e) => [x + w * .1 + t * w * .8, y + h * .62 - sin(t * 2.2) * h * .22 + e * h * .10 * (1 - .85 * t * t)]; const n = 5; for (let i = 0; i < n * s; i++) { const t0 = i / n, t1 = min((i + 1) / n, s); g.beginPath(); g.moveTo(...pt(t0, -1)); g.lineTo(...pt(t1, -1)); g.lineTo(...pt(t1, 1)); g.lineTo(...pt(t0, 1)); g.closePath(); g.fill(); g.stroke(); g.beginPath(); g.moveTo(...pt(t0, 1)); g.lineTo(...pt(t1, -1)); g.stroke(); } g.restore(); } },
    { lead: '太くすると、髭は一枚の板になった', text: '最初は毛を太くして本数を抑えたが、板に見えた。細くして本数を増やす方が効いた。法線は帯の向きではなく頭の中心から外向きにし、毛の束として陰を付ける。', sec: 8, ...fr(1.50, 3.80, 18, { fov: 26 }), ease: 'inout', anim: A((k) => { hairs(0, 1); X.hd.rot(-.3 + .7 * k); X.hs.rot(-.3 + .7 * k); }) },
  ],
  numbers: [['頭の半径の表', '200 × 140（方位 × 仰角）', 'lords.js NA, NE'], ['眉', '片側 560 本 × 太さ（上限 1.5 倍）', 'lords.js hairs'], ['口髭', '片側 520 × min(1.5, .35 + 濃さ) 本', 'lords.js hairs'], ['頬まで生えた髭', '3,200 本 × 濃さ', 'lords.js hairs（full）'], ['梳いた髪の毛筋', '1,500 回試し、生え際の外は捨てる', 'lords.js hairdo']],
  code: { file: 'lords.js', title: '帯の向きは、毛の流れと頭の外向きの外積', text: `// (dx,dy,dz) 毛の流れ、(ox,oy,oz) 頭の中心から外向き
let sx = dy * oz - dz * oy, sy = dz * ox - dx * oz, sz = dx * oy - dy * ox;
const l = hypot(sx, sy, sz) || 1, h = w * (1 - .85 * (i / (n - 1)) ** 2) / 2 / l;
… for (const s of [-1, 1]) { p.set([q[0] + sx * s, q[1] + sy * s, q[2] + sz * s], k * 3);
                             nn.set([ox / o, oy / o + .25, oz / o], k * 3); … }` },
  limits: '毛は動かない（頭に固定）。1画素より細い距離では TAA に頼り、離れると粗い塊に替える。毛どうしの透過や多重散乱は計算しない。馬のたてがみは別の方式で、板に毛を描いて抜く。',
},
/* ═════ 2-4 ═════ */
{ id: '2-4', title: '頂点の溶接と番号付け', question: '兵の頂点計算は、どれだけ無駄に繰り返されているのか。', answer: '三角形ごとに頂点を持つと、同じ点を何度も計算する。全属性がビット単位で同じ頂点を一つにまとめ、番号で引く。形は1ビットも変わらない。',
  scene: { t: 7.75, at: MEADOW, ...f1(-.05, 1.95, 32), play: true, rate: 1 },
  beats: [
    { lead: '隙間なく見えるこの兵も', text: '生成関数は部品を toNonIndexed() で合わせるので、作った直後の頂点は三角形ごとにばらばら。群衆に使う LOD 0 の槍足軽。', sec: 5, ...f1(-.05, 1.95, 22), ease: 'inout', anim: A((k) => weldEx(0, 0, k)) },
    { lead: '実は、三角形が全部ばらばら', text: '各三角形を重心へ縮めた表示。隣の三角形と辺を共有していても、角の頂点は別に3つずつ持っている。骨の変形は頂点シェーダーなので、この数だけ計算が走る。', sec: 10, ...f1(.45, 1.95, 16, { sx: .12 }), ease: 'inout', big: [() => X.w ? fmt(X.w.before) : '', '頂点（まとめる前）'], anim: A((k) => weldEx(st(.05, .5, k) * .38, 0, k)) },
    { lead: '値がまったく同じ頂点を、一つにまとめる', text: '位置・法線・色・骨の重みなど全属性の 32bit をそのまま FNV 系のハッシュに掛け、開番地の表で同じ物を探す。許容誤差は無い。まとめた後は番号バッファで引く。', sec: 11, ...f1(.55, 1.95, 10, { sx: .12 }), ease: 'inout', big: [() => X.w ? fmt(X.w.after) : '', '頂点（まとめた後）'], anim: A((k) => weldEx(.38 * (1 - st(.05, .55, k)), 0, k)) },
    { lead: '橙は、まとめられなかった頂点', text: '水色が濃いほど多くの三角形で共有。箱の角のように法線が違う点は、位置が同じでも別の頂点のまま残る。ここを無理に溶かすと、角が丸く光ってしまう。', sec: 11, ...f1(.35, 1.85, -18, { sx: .10 }), ease: 'inout', anim: A((k) => weldEx(0, 1, k)) , leave: () => { if (X.w) X.w.e.u.uShareF.value = 0; },
      dr: (g, k) => { const x = g.w * .06, y = g.h * .40; g.save(); g.globalAlpha = st(.05, .15, k); pane(g, x, y, 214, 96, '1頂点を共有する三角形の数'); [['#f2742a', '1（共有なし）'], ['#b08a68', '2'], ['#38c0e8', '3 以上']].forEach(([q, s], i) => { g.fillStyle = q; g.fillRect(x + 14, y + 32 + i * 20, 14, 12); g.font = F(13); g.fillStyle = '#e8ebef'; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText(s, x + 38, y + 38 + i * 20); }); g.restore(); } },
    { lead: '全部の兵種・全部の LOD で効く', text: '同じ処理を LOD 0〜3 に掛けた結果。棒の長さは頂点数で、薄い色が前、濃い色が後。この場で weld() を呼んで数えている。', sec: 10, ...f1(.05, 1.95, 20, { sx: .22 }), ease: 'inout', anim: A((k) => weldEx(0, 0, k)), dr: (g, k) => { if (!X.w) return; const w = min(430, g.w * .40), x = g.w * .06, y = g.h * .28, h = 218; pane(g, x, y, w, h, '頂点数（槍足軽）　前 → 後'); const mx = X.w.lod[0][0]; X.w.lod.forEach(([a, b], i) => { const s = st(.1 + i * .1, .3 + i * .1, k), s2 = st(.35 + i * .1, .6 + i * .1, k), Y = y + 40 + i * 43, W = w - 90; g.fillStyle = LODC[i] + '55'; g.fillRect(x + 66, Y, W * a / mx * s, 22); g.fillStyle = LODC[i]; g.fillRect(x + 66, Y, W * mix(a, b, s2) / mx * s, 22); g.font = F(13, 1); g.fillStyle = '#eef1f4'; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText('LOD ' + i, x + 12, Y + 11); g.font = F(12); g.fillStyle = '#c8ced6'; g.fillText(`${fmt(a)} → ${fmt(b)}（${Math.round(b / a * 100)}%）`, x + 66, Y + 32); }); } },
  ],
  numbers: [['まとめる条件', '全属性の 32bit が一致', 'weld.js'], ['ハッシュ表の大きさ', '頂点数×2 以上の2の冪', 'weld.js M'], ['番号の型', '65,536 未満なら Uint16', 'weld.js'], ['寄り専用の版', 'mergeVertices(1e-5)', 'hero.js finishH']],
  code: { file: 'weld.js', title: '全属性のビットをハッシュし、開番地で探す', text: `for (let i = 0; i < n; i++) {
  let h = 2166136261; for (let k = 0; k < bits.length; k++) for (let j = 0, s = size[k], b = bits[k]; j < s; j++)
    h = Math.imul(h ^ b[i * s + j], 16777619) ^ (h >>> 13);
  h = (h ^ (h >>> 15)) & (M - 1);
  for (;;) { const q = tab[h]; if (q < 0) { tab[h] = from.length; ix[i] = from.length; from.push(i); break; } … h = (h + 1) & (M - 1); } }` },
  limits: '三角形の並びは生成順のままで、頂点キャッシュに合わせた並べ替え（Forsyth や Tipsify など）はしていない。影4段と本描画と前フレームの姿勢で頂点計算が何度も走るため、減らした効果はその回数分だけ効く。',
},
/* ═════ 2-5a ═════ */
{ id: '2-5a', title: '旗 1：家紋を描く', question: '四十を超える旗印を、画像ファイル無しでどう用意するか。', answer: '起動時に canvas へ円・弧・ベジェ曲線で描き、一枚のアトラスにする。色は持たず、白黒の「抜き型」だけを作る。',
  scene: { t: 7.75, at: MEADOW, ...fr(1.1, 5.5, -16, { fov: 34 }), play: true, rate: 1 },
  beats: [
    { lead: '旗印は、どれも画像ではない', text: '左から石田、島津、徳川、細川、井伊の幟。紋はすべて起動時に JavaScript が描いた。', sec: 6, ...fr(1.1, 5.5, 8, { fov: 34 }), ease: 'inout', anim: A(() => flags(1)) },
    { lead: '葵の紋を、コンパスと曲線で描く', text: '輪は arc、葉はベジェ曲線のハートを 120°ずつ回して3枚。葉脈は destination-out で「消して」描く。紋の半径は 96px、マスは 256×384px。', sec: 15, ...fr(.9, 5.5, 2, { fov: 34, sx: .36 }), ease: 'inout', anim: A(() => flags(1)), dr: (g, k) => drawAoi(g, k) },
    { lead: '一枚の大きな紙に、全員分を並べる', text: 'これが実際に GPU へ送っているアトラス。8列、1マス 256×384px。白が紋、黒が地で、色の情報は無い。1枚なので、何万本の旗でもテクスチャの切り替えが起きない。', sec: 12, ...fr(.9, 5.5, 2, { fov: 34, sx: .37 }), ease: 'inout', anim: A(() => flags(1)), dr: (g, k) => drawAtlas(g, k, 0) },
    { lead: 'アトラスの一マスが、一本の旗になる', text: '兵のデータには家の番号だけがある。番号から列と行を求め、旗の uv をそのマスへ縮めて引く。地色・紋の色は家ごとの表 tClan から来る。', sec: 13, ...fr(.9, 5.5, -3, { fov: 34, sx: .37 }), ease: 'inout', anim: A(() => flags(1)), dr: (g, k) => drawAtlas(g, k, 1) },
    { lead: '戦場の旗は、すべてこの一枚から', text: 'フォントで描く文字（大一大万大吉、兒、本）だけは、見る人の環境の明朝体に左右される。', sec: 7, at: [-2578.9, -787.2], cam: [24, 8, 20], look: [-4, 4.2, -2], fov: 34, ease: 'cut', anim: A(() => flags(1)) },
  ],
  numbers: [['1マス', '256 × 384 px、8 列', 'troops.js AT, TW, THH'], ['紋の半径', '96 px（三つ餅だけ 92）', 'troops.js crestAtlas'], ['異方性フィルター', '8', 'troops.js t.anisotropy'], ['葵の葉脈', '1葉 5 本、線幅 r×.035', 'troops.js aoi']],
  code: { file: 'troops.js', title: '葵：輪、ハート3枚、葉脈を抜く', text: `aoi: (r) => { ring(0, 0, r * .93, r * .1); petal(3, r, () => { heart(r * .84); });
  cut(() => { x.lineWidth = r * .035;                         // cut = globalCompositeOperation 'destination-out'
    petal(3, r, () => { for (const k of [-.5, -.25, 0, .25, .5]) { x.beginPath(); x.moveTo(0, -r * .18);
      x.quadraticCurveTo(k * r * .6, -r * .5, k * r * .75, -r * .78); x.stroke(); } }); }); }` },
  limits: 'CanvasTexture の8bitをそのまま使う。SDF ではないので、旗に触れるほど寄ると縁がぼける。意匠は識別のための簡略で、色も史実の旗色ではない（井伊の赤備えなど一部を除く）。',
},
/* ═════ 2-5b ═════ */
{ id: '2-5b', title: '旗 2：染めて、なびかせる', question: '白黒の抜き型から、どうやって風にはためく布になるのか。', answer: '画素ごとに地色と紋の色を混ぜ、織り目・縁・汚れを掛ける。揺れは頂点シェーダーの正弦波2本で、竿の側を固定する。',
  scene: { t: 7.75, at: MEADOW, ...fr(1.2, 5.5, 14, { fov: 34 }), play: true, rate: 1 },
  beats: [
    { lead: '石田の幟。近くで見ると、布になっている', text: '無地の板に見えないのは、色むら・縫い目・透ける光・揺れを別々に足しているから。布の頂点は 8×19 しかない。', sec: 5, ...fr(1.2, 5.5, 5, { fov: 34 }), ease: 'inout', anim: A(() => nob(4, 1)) },
    { lead: 'まず一色の布。次に、紋の所だけ色を替える', text: 'アトラスの値 m をそのまま混ぜる率に使い、c = mix(地色, 紋の色, m)。色を抜き型から分けたので、同じ紋を別の色の旗へ使い回せる。', sec: 11, ...fr(1.2, 5.5, -6, { fov: 34 }), ease: 'inout', anim: A((k) => nob(st(.35, .6, k), 1, 0, 0)), dr: (g, k) => stage(g, k > .35 ? 1 : 0) },
    { lead: '帯を足し、織り目と縁の縫い目を足す', text: '幟には下に2本の横帯を式で引く。織り目は 0.86〜1.10 倍のむら、縁は 3% の幅で 0.75 倍まで暗くし、折り返しに見せる。光を通す量 tr=.72 も渡し、逆光で透ける。', sec: 12, ...fr(1.2, 4.2, 10, { fov: 34 }), ease: 'out', anim: A((k) => nob(1, 1, st(.1, .3, k), st(.5, .7, k))), dr: (g, k) => stage(g, k > .5 ? 3 : 2) },
    { lead: '揺れは、二本の波だけで作る', text: '旗の横位置 uv.x をそのまま振幅に掛ける。竿の側は 0 で動かず、端ほど大きい。長い波（.20）と短い波（.07）を違う速さで重ね、周期の繰り返しを目立たせない。', sec: 14, ...fr(1.2, 5.5, 26, { fov: 34 }), ease: 'inout', knobs: ['v02amp'], anim: A((k) => { nob(4, X.ampK ?? (k < .3 ? st(0, .3, k) * 2 : mix(2, 1, st(.7, 1, k)))); X.nob.wire(1, 9, .72); }), leave: () => X.nob?.wire(0),
      dr: (g, k) => { if (!X.nob) return; call(g, X.nob.at(-.03, 3.2, 0), 'uv.x = 0：竿に固定', -90, 66, { c: CY }); call(g, edgeAt(3.2), 'uv.x = 1：いちばん揺れる', 60, -70); const w = min(300, g.w * .27), x = g.w * .06, y = g.h * .22, h = 112; pane(g, x, y, w, h, 'z のずれ（布の端、時間）'); g.strokeStyle = OR; g.lineWidth = 2; g.beginPath(); const T = performance.now() / 1000, am = X.nob.u.uAmp.value; for (let i = 0; i <= 90; i++) { const t = (T - (90 - i) * .035) * 3.6 + 8, v = (sin(t + 4.5) * .20 + sin(t * 1.7 + 8) * .07) * am; const px = x + 12 + (w - 24) * i / 90, py = y + 70 - v * 58; i ? g.lineTo(px, py) : g.moveTo(px, py); } g.stroke(); } },
    { lead: '遠ざかるほど、立てる旗を増やす', text: '近景では指物が顔や手元を隠すので、背負うのは兵の13%だけ。90m から増やし 340m で 72% にする。遠くの軍勢の色は、旗で見せるため。騎馬と士分は別の率。', sec: 9, at: [-2578.9, -787.2], cam: [56, 24, 104], look: [-6, 4, -6], fov: 34, ease: 'inout', anim: A(() => nob(4, 1)), dr: (g, k) => { const w = min(320, g.w * .28), x = g.w * .06, y = g.h * .40, h = 150; pane(g, x, y, w, h, '旗を立てる率（足軽）'); const X0 = x + 40, Y0 = y + h - 28, W = w - 60, Hh = h - 66; g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 1; g.beginPath(); g.moveTo(X0, Y0 - Hh); g.lineTo(X0, Y0); g.lineTo(X0 + W, Y0); g.stroke(); g.strokeStyle = OR; g.lineWidth = 3; g.beginPath(); const e = st(0, .7, k); for (let i = 0; i <= 80 * e; i++) { const d = i / 80 * 450, v = mix(.13, .72, st(90, 340, d)); const px = X0 + W * i / 80, py = Y0 - Hh * v / .8; i ? g.lineTo(px, py) : g.moveTo(px, py); } g.stroke(); g.font = F(11); g.fillStyle = '#c8ced6'; { const p = K.g.camera.position, d = min(450, hypot(p.x + 2578.9, p.z + 787.2)), v = mix(.13, .72, st(90, 340, d)), a = X0 + W * d / 450, b = Y0 - Hh * v / .8; g.fillStyle = '#fff'; g.beginPath(); g.arc(a, b, 5, 0, TAU); g.fill(); g.font = F(12, 1); g.textAlign = 'left'; g.fillText('いま ' + Math.round(d) + ' m', a + 8, b + 14); g.font = F(11); g.fillStyle = '#c8ced6'; } g.textAlign = 'center'; g.fillText('90m', X0 + W * .2, Y0 + 13); g.fillText('340m', X0 + W * 340 / 450, Y0 + 13); g.textAlign = 'right'; g.fillText('13%', X0 - 5, Y0 - Hh * .13 / .8); g.fillText('72%', X0 - 5, Y0 - Hh * .72 / .8); } },
  ],
  numbers: [['旗の分割', '指物 6×9、幟 7×18（LOD 0）', 'bodies.js sashi, weapon'], ['揺れの振幅', '(.20, .07) × 幟 1.6／馬印 2.4／指物 .62', 'troops.js TROOP_VS'], ['揺れの速さ', '幟 3.6、指物 5.6 rad/s、副波は 1.7 倍', 'troops.js TROOP_VS'], ['旗を立てる率', '足軽 .13→.72、騎馬 .80→1、士分 .85→1（90〜340m）', 'troops.js TROOP_VS（1.4 は全員の意）'], ['透過', 'tr = .72、roughness .9', 'troops.js TROOP_FS']],
  code: { file: 'troops.js（TROOP_VS）', title: '旗の頂点を揺らす', text: `if(kind==3&&a0.y>.5){ bool big=type>=6; float fx=uv.x, g=.55+.45*sin(uTime*.6+t0.x*.1+p0.x*.02),
    sz=type==6?1.6:type>=7?2.4:.62, t=uTime*(big?3.6:5.6)+seed*50.,
    w1=sin(t+uv.x*4.5+uv.y*(big?7.:2.6)), w2=sin(t*1.7+uv.x*8.-uv.y*4.),
    A=(big?(.35+.65*(1.-uv.y)):1.)*fx*g;
  p.z+=(w1*.20+w2*.07)*A*sz-fx*min(p1.z,3.)*.10*sz;   // 走る速さ p1.z で後ろへ流れる
  p.x+=fx*fx*.07*sz*g; … }` },
  limits: '布の計算はしていない（質点ばねも衝突も無し）。旗どうし、旗と兵はすり抜ける。面積も保存しないので、振幅を上げると布が伸びて見える。風の向きにも応じない。法線は波の微分の近似。',
},
/* ═════ 2-6a ═════ */
{ id: '2-6a', title: '手 1：触れるまで曲げる', question: '槍を握る手は、なぜ柄にめり込みやすいのか。どう防ぐか。', answer: '形を作ってから持たせるから。逆に、柄を先に置き、指の節が柄に触れる角度まで順に曲げて、手の方を合わせる。',
  scene: { t: 7.75, at: MEADOW, ...fr(1.25, 3.3, 34), play: true, rate: 1 },
  beats: [
    { lead: '柄に、指が一本ずつ触れている', text: '本編で槍・刀・弓を握っている手（hands.bin の A、3,075 頂点）を大きくした物。隙間もめり込みも無いように、柄の太さから逆に作った。', sec: 6, ...fr(1.25, 3.3, -14), ease: 'inout', anim: A((k) => { hand('final'); X.hf.forEach((e) => e.rot(HY + .8 * k - .4, HP)); }) },
    { lead: '骨は、節の長さと太さの表だけ', text: '指1本につき、付け根の位置、3つの節の長さ、4点の太さ。中指なら 44.5・28.0・22.5mm。柄は半径 15mm の円として、掌のすぐ前に置く。', sec: 10, ...fr(1.0, 3.1, 4, { sx: .06 }), ease: 'out', anim: A((k) => { hand('live'); closeTo(0); turn(.30 - .24 * k); X.rl.cut(0, 0, 1, .0045); }), dr: (g, k) => skel(g, k, 0) },
    { lead: '根元の関節を曲げる。節が柄に触れた角度で止める', text: '0.5度ずつ増やし、節の線分と柄の軸との距離が「柄の半径＋指の太さ−0.6mm」になった所で止める。0.6mm は肉が押されて沈む分。上限は 96度。', sec: 12, ...fr(1.0, 3.1, 5, { sx: .10 }), ease: 'inout', anim: A((k) => { hand('live'); closeTo(sat((k - .1) / .6)); X.rl.cut(0, 0, 1, .0045); turn(.10 + .08 * k); }), dr: (g, k) => skel(g, k, 1) },
    { lead: '次の節、最後の節も、触れるまで', text: '根元を決めてから先を解くので、逆運動学の反復は要らない。4本の指は長さも付け根も違うため、角度は全部違う値になる。この手は、いまあなたのブラウザが作っている。', sec: 14, ...fr(1.55, 3.0, 4, { sx: .12 }), ease: 'inout', big: [() => X.ms ? X.ms.toFixed(0) + ' ms' : '—', '手を1つ作り直す時間（この PC）'], anim: A((k) => { hand('live'); closeTo(1 + 2 * sat((k - .04) / .72)); X.rl.cut(0, 0, 1, .0045); turn(.18 + .10 * k); }), dr: (g, k) => skel(g, k, 2) },
    { lead: '細い物を渡せば、もっと深く握る', text: '柄の半径を 15mm から 9.8mm へ変えて解き直した手。手綱と采配に使う。形を縮めるのではなく、角度が変わる。', sec: 11, ...fr(1.15, 3.3, 0), ease: 'inout', anim: A((k) => { hand('two'); const y = HY + .2 + .5 * sin(k * 4); X.h2.forEach((e) => e.rot(y, HP)); }), dr: (g) => { if (!X.h2) return; call(g, h2w(X.h2[0], [.085, -.02, -.05]), '半径 15 mm', -60, 90, { sub: angText(.0150) }); call(g, h2w(X.h2[2], [.085, -.02, -.05]), '半径 9.8 mm', 60, 90, { sub: angText(.0098) }); } },
    { lead: '戦場では、この手が采配と手綱を握る', text: '石田三成の両手。右の采配も左の手綱も、半径 9.8mm で解いた手。形は腕の骨の先に固定され、指は動かない。', sec: 8, at: [-2605.5, -1304.7], cam: [.92, 3.22, 1.83], look: [-.25, 2.90, .51], ease: 'cut', anim: A(() => hand('none')) },
  ],
  numbers: [['柄の半径', '15.0 mm／細い物 9.8 mm', 'tools/head/make_hand.py SET'], ['曲げる刻みと上限', '0.5 度。96／108／72 度', 'make_hand.py curl'], ['沈み込み', '0.6 mm', 'make_hand.py curl（-.0006）'], ['中指の節', '44.5／28.0／22.5 mm', 'make_hand.py FING'], ['hands.bin', '411,744 バイト（gzip 246KB）', 'site/data、docs/yoroi_to_te.md']],
  code: { file: 'tools/head/make_hand.py', title: '節が柄の円に触れる角度まで曲げる', text: `for i,l in enumerate(ls):
    r=(rs[i]+rs[i+1])/2; best=th
    for d in np.arange(0 if i else -12,lim[i],.5):
        t=np.radians(th+d); b=a+l*np.array([np.cos(t),np.sin(t)])
        if seglin(np.array([a[0],a[1],lat]),np.array([b[0],b[1],lat]),u)<=R+r-.0006: best=th+d; break
        best=th+d
    ang.append(best-th); th=best; t=np.radians(th); a=a+l*np.array([np.cos(t),np.sin(t)]); pts.append(a)` },
  limits: '前の手は既存の人体モデルを曲げて固めた物で、握る軸と掌が同じ位置にあり、柄が肉を貫いていた。今の手も形は4つだけで、指は実行時には動かない。手を開く・指さす動きには合わない。親指の4点は解かずに手で置いた。指が閉じていく途中の形は、この解説のために同じ式で作ったもの。',
},
/* ═════ 2-6b ═════ */
{ id: '2-6b', title: '手 2：距離関数から面へ', question: '丸棒の骨から、継ぎ目の無い肌をどう作るか。', answer: '全部を距離関数にして、なめらかな min でつなぐ。0 の面を marching cubes で取り出し、距離関数の勾配で寄せて磨く。',
  scene: { t: 7.75, at: MEADOW, ...fr(1.25, 3.3, 34), play: true, rate: 1 },
  beats: [
    { lead: 'この手の中身は、式だけ', text: 'いま見えているのは、数十個の球・丸棒・楕円体の式から、このブラウザが作った面。彫刻ソフトは使っていない。', sec: 4, ...fr(1.25, 3.3, 24), ease: 'inout', anim: A((k) => { hand('live'); closeTo(3); X.hl.uncut(); turn(HY + .3 * k); }) },
    { lead: '骨は丸棒。ただ合わせると、継ぎ目が残る', text: '節ごとに、太さの変わる丸棒の距離を求め、min で合わせただけの形。式は連続でも、つなぎ目で勾配が折れる。', sec: 9, ...fr(1.25, 3.2, 14), ease: 'inout', anim: A((k) => { hand('live'); shapeTo(0, 0); turn(HY + .3 + .5 * k); }), dr: (g, k) => X.bn && call(g, h2w(X.hl, X.bn.J.middle[1]), 'min(a, b)', -90, 50, { c: GR, a: st(.1, .25, k) }) },
    { lead: 'なめらかな min が、肉をつなぐ', text: 'smin の幅 k を 0 から本来の値へ。指の節は 2.8mm、指どうしは 1.1mm、掌は 12mm、親指の付け根は 10mm と、場所ごとに変える。指どうしが溶け合わず、股だけが張る。', sec: 12, ...fr(1.25, 3.2, 2), ease: 'inout', big: [() => 'k × ' + (X.sk ?? 0).toFixed(2), 'smin の幅'], anim: A((k) => { hand('live'); X.sk = st(.08, .72, k); shapeTo(X.sk, 0); turn(HY + .8 - .3 * k); }) },
    { lead: '母指球、腱、拳の頭。肉を足して人の手にする', text: '楕円体2つで掌の膨らみ、細い丸棒で甲の腱、球で拳の頭。最後に柄の円筒で掌をへこませる。', sec: 9, ...fr(1.25, 3.2, -18), ease: 'inout', anim: A((k) => { hand('live'); shapeTo(1, k > .25 ? 1 : 0); turn(HY + .5 + .6 * k); }) },
    { lead: '切ってみる。指も掌も、柄に沿って終わる', text: '中指の位置で切った断面。左の図は、同じ面で距離関数を計算した等高線（4mm ごと）。0 の線が肌で、水色の円が柄。', sec: 13, ...fr(1.25, 3.1, 8, { sx: .10 }), ease: 'inout', anim: A((k) => { hand('live'); shapeTo(1, 1); turn(.15 * sin(k * 3), 0); X.hl.cut(0, 0, 1, mix(.07, .0045, st(.05, .4, k))); X.rl.cut(0, 0, 1, mix(.16, .0045, st(.05, .4, k))); }), leave: () => { X.hl?.uncut(); X.rl?.uncut(); }, dr: (g, k) => slice(g, k) },
    { lead: '5mmの粗い升目から、滑らかな面へ', text: '左は marching cubes の結果そのまま。右は各頂点を v −= ∇f·f/|∇f|² で3回動かし、距離 0 の面へ乗せた物。法線も勾配から取る。三角形の数は同じ。', sec: 13, ...fr(1.15, 3.3, 0), ease: 'inout', anim: A((k) => { hand('mc'); const y = HY + .3 + .6 * sin(k * 3.2); X.hm.forEach((e) => { e.rot(y, HP); e.wire(st(.35, .5, k) * (1 - st(.8, .92, k)), 9, .6); }); }), dr: (g) => { if (X.hm) { call(g, X.hm[0].u.uPos.value.clone().add(V3(0, -.52, 0)), '取り出したまま', -50, 34, { c: GR, sub: fmt(X.hm[0].g.userData.tris) + ' 三角形' }); call(g, X.hm[1].u.uPos.value.clone().add(V3(0, -.52, 0)), '3回、面へ寄せた後', 50, 34, { sub: fmt(X.hm[1].g.userData.tris) + ' 三角形' }); } } },
    { lead: '完成した四つの手。鉄砲は、斜めに握る', text: '左から、槍と刀、手綱と采配、鉄砲の引き金側、銃身を支える側。鉄砲は掌を斜めに横切るため、柄の軸の向きも変えて解き直し、人差し指だけは伸ばした。', sec: 10, ...fr(.45, 3.75, 0), ease: 'inout', anim: A((k) => { hand('four'); X.h4h.forEach((e, i) => e.rot(HY + .3 + .7 * sin(k * 3 + floor(i / 2) * .5), HP)); }), dr: (g) => X.h4h && ['槍・刀・弓', '手綱・采配', '引き金側', '銃身を支える'].forEach((s, i) => call(g, X.h4h[i * 2].u.uPos.value.clone().add(V3(0, -.70, 0)), s, -40, 36, { sub: ['3,075', '5,415', '3,703', '3,779'][i] + ' 頂点' })) },
  ],
  numbers: [['格子', '柄用 5.0 mm、細い物 3.6 mm、鉄砲 4.6 mm', 'make_hand.py SET の h'], ['面へ寄せる回数', '3 回', 'make_hand.py build'], ['smin の幅', '節 2.8、指どうし 1.1、掌 12、掌と指 4.5、親指の付け根 10 mm', 'make_hand.py f'], ['頂点／三角形', '3,075／6,004、5,415／10,682、3,703／7,242、3,779／7,416', 'docs/yoroi_to_te.md'], ['量子化', '位置 int16（1/16000 m）、法線 int8、色は平方根で 8bit', 'tools/head/pack.py']],
  code: { file: 'tools/head/make_hand.py', title: 'なめらかな min と、面への引き寄せ', text: `def smin(a,b,k): h=np.clip(.5+.5*(b-a)/k,0,1); return b*(1-h)+a*h-k*h*(1-h)
…
v,t,_,_=marching_cubes(f(G).reshape([len(a) for a in ax]),0,spacing=(h,)*3); v=v+lo; e=2e-4
grad=lambda x: np.stack([f(x+np.eye(3)[i]*e)-f(x-np.eye(3)[i]*e) for i in range(3)],1)/(2*e)
for _ in range(3): g=grad(v); v=v-g*(f(v)/np.maximum((g*g).sum(1),.2))[:,None]` },
  refs: [{ title: 'smooth minimum', who: 'Inigo Quilez', where: '本人のサイトの記事', url: 'https://iquilezles.org/articles/smin/', same: 'clamp と mix で書く2次の多項式版。式は同じ', diff: '幅 k を関節・指の間・掌で変え、指先側では親指と指が溶けないよう 1.0mm まで絞る', ok: true }],
  limits: '本編が読むのは事前に焼いた hands.bin で、この章の変形中の手だけを、同じ式を JavaScript に写してその場で計算している（爪と関節の赤み・横皺は省いた）。本物の手の採寸ではなく、皮膚のたるみや爪の周りの肉は作れていない。',
},
];

/* ───────── 舞台の組み立て ───────── */
const DR = {}; // 進み具合つきの 2D 図
const pickW = (g, dy, dx = -.42) => { const q = pick(g, (i, a) => { const b = a.attributes.bn.getX(i), k = a.attributes.a0.getZ(i), f = a.attributes.a0.getY(i); return b !== 16 && !(b === 1 && k === 5) && f < .5; }), p = q.attributes.position, b = q.attributes.bn; const P2 = p.array.slice(); for (let i = 0; i < p.count; i++) if (b.getX(i) === 15 || b.getX(i) === 17) { P2[i * 3] += dx; P2[i * 3 + 1] += dy; P2[i * 3 + 2] += .04; } q.setAttribute('position', new THREE.BufferAttribute(P2, 3)); return q; };
const footG = () => pickW(clean(footmanH('teppo', H)), .42);
const S0 = (u, q, e) => { const a = mix(-PI, PI, u), r = e + .003 * q; return [sin(a) * (.192 + r), 1.330 - .083 * q, .004 + cos(a) * (.150 + r)]; };
function show2a(m) { const on = { new: m === 1 || m === 4, old: m === 2, pair: m === 2, plate: m === 3 }; for (const k in on) X[k]?.vis(on[k]); X.dens?.forEach((e, i) => e.vis(m === 6 && i === X.di)); }
const densTo = (d) => { X.di = [.05, .20, .40, .90].reduce((b, v, i, a) => abs(v - d) < abs(a[b] - d) ? i : b, 0); };
const helm = (i) => { X.h5.forEach((e) => e.vis(i < 0)); [X.h1, X.h2, X.h3, X.h4].forEach((e, j) => e.vis(j === i)); if (i === 0) X.h1.m.geometry.setDrawRange(0, Infinity); };
function grp(name, k) { const e = X.g[name]; X.foot.vis(!e); for (const n in X.g) X.g[n].vis(n === name); if (!e) return; e.x(1.7, mix(e.base, 1.01, st(.12, .56, k)), .10, 0); e.u.uXD.value.set(1.5, 1, 1.5); e.u.uHot.value = 1 - st(.56, .68, k); }
const hairs = (hot, s) => { X.hs.x(.25 * hot, s * 1.02, hot ? .05 : .02, 1); X.hs.u.uHot.value = hot; X.hShown = X.hs.g.userData.parts.filter((p) => p.o * .95 < s).length; };
const weldEx = (gap, share, k) => { const e = X.w.e; e.u.uGap.value = gap; e.u.uShareF.value = share; e.rot(.25 + .3 * k); };
const flags = (a) => X.fl.forEach((e) => { e.u.uAmp.value = a; });
const nob = (cr, a, band = 1, weave = 1) => { X.nob.u.uFS.value.set(min(1, cr), band, weave, cr >= 4 ? 1 : 0); X.nob.u.uAmp.value = a; };

/* 手 */
const HY = .25, HP = 0, HS = 9, HG = { final: ['hf'], live: ['hl', 'rl'], none: [], two: ['h2'], mc: ['hm'], four: ['h4h'] };
const each = (n, f) => { const v = X[n]; if (Array.isArray(v)) v.forEach(f); else if (v) f(v); };
const hand = (m) => { for (const k in HG) if (k !== m) HG[k].forEach((n) => each(n, (e) => e.vis(false))); HG[m].forEach((n) => each(n, (e) => e.vis(true))); };
const turn = (y, p = HP) => { X.hl.rot(y, p); X.rl.rot(y, p); };
function liveHand(key, f) { X.cache ??= new Map(); let g = X.cache.get(key); if (!g) { const t = performance.now(); g = f(); X.ms = performance.now() - t; X.cache.set(key, g); } if (X.hl.m.geometry !== g) { X.hl.m.geometry = g; X.hl.g = g; } }
const closeTo = (c0) => { const q = round(c0 * 36) / 36; X.bn = bones(.0150, q); liveHand('c' + q, () => surface(field(X.bn), { h: .0055, proj: 1, hiX: q > 2.2 ? .132 : .205 })); };
const shapeTo = (k, flesh) => { const q = round(k * 20) / 20; X.bn = bones(.0150, 3); liveHand('s' + q + flesh, () => surface(field(X.bn, { k: q, flesh }), { h: .0055, proj: q < .3 ? 0 : 2 })); };
const angText = (R) => '中指 ' + angOf(R).middle.map((a) => a.toFixed(0) + '°').join('・');
function skel(g, k, s) { const J = X.bn?.J, e = X.hl; if (!J) return; const names = { index: '人差し指', middle: '中指', ring: '薬指', pinky: '小指' }; g.save();
  for (const lat of [.0045]) { const pr = []; for (let i = 0; i <= 40; i++) { const a = i / 40 * TAU, w = h2w(e, [CC[0] + cos(a) * .0150, CC[1] + sin(a) * .0150, lat]); pr.push(K.project(w.x, w.y, w.z)); } g.strokeStyle = CY; g.lineWidth = 3; g.beginPath(); pr.forEach((q, i) => i ? g.lineTo(q.x, q.y) : g.moveTo(q.x, q.y)); g.stroke(); }
  for (const n in J) { const q = J[n].map((p) => h2w(e, p)), hot = n === 'middle'; for (let i = 0; i < 3; i++) line(g, q[i], q[i + 1], hot ? OR : 'rgba(255,255,255,.75)', hot ? 5 : 2.5); q.forEach((p, i) => dot(g, p, hot ? 7 : 4.5, hot ? '#fff' : '#d8dde3')); }
  if (s === 0) { const q = J.middle; ['44.5 mm', '28.0 mm', '22.5 mm'].forEach((t, i) => call(g, h2w(e, q[i].map((v, d) => (v + q[i + 1][d]) / 2)), t, 90, -34 + i * 8, { a: st(.2 + i * .15, .32 + i * .15, k) })); call(g, h2w(e, [CC[0] + .012, .010, .0045]), '柄：半径 15 mm', -110, 40, { c: CY, a: st(.05, .15, k) }); }
  else { const w = 268, x = g.w * .06, y = g.h * .42; pane(g, x, y, w, 146, '関節の角度（解いた結果）'); let r = 0; for (const n in J) { const q = J[n], th = [0, 1, 2].map((i) => Math.atan2(q[i + 1][1] - q[i][1], q[i + 1][0] - q[i][0]) * 180 / PI), A = [th[0] + 10, th[1] - th[0], th[2] - th[1]], fin = angOf(.0150)[n]; g.font = F(13, n === 'middle'); g.textBaseline = 'middle'; g.fillStyle = n === 'middle' ? OR : '#dfe4ea'; g.textAlign = 'left'; g.fillText(names[n], x + 12, y + 46 + r * 25); A.forEach((a, i) => { if (a < -180) a += 360; const done = abs(a - fin[i]) < .6; g.textAlign = 'right'; g.fillStyle = done ? '#7be08a' : '#9aa0a8'; g.fillText((a < 0 ? a + (a < -90 ? 360 : 0) : a).toFixed(1) + '°', x + 128 + i * 62, y + 46 + r * 25); }); r++; } } g.restore(); }
function slice(g, k) { const W = 384, Hh = 288, px = .00040, e = st(.32, .80, k); if (!X.sl) { const cv = document.createElement('canvas'); cv.width = W; cv.height = Hh; X.sl = cv; X.slx = cv.getContext('2d'); X.sli = 0; X.slf = field(bones(.0150, 3)); }
  for (let n = 0, m = floor(W * e); X.sli < m && n < 14; X.sli++, n++) { const i = X.sli, im = X.slx.createImageData(1, Hh); for (let j = 0; j < Hh; j++) { const D = .006 + j * px, Pp = (W / 2 - i) * px, d = X.slf(D, Pp, .0045), q = abs(((d / .004) % 1 + 1) % 1 - .5) * 2, ln = st(.70, .95, q), rod = abs(hypot(D - CC[0], Pp - CC[1]) - .0150), z = st(.0008, .0003, abs(d)); let c = d < 0 ? [92, 50, 30] : [18, 24, 32]; c = c.map((v, n) => mix(mix(v, d < 0 ? [160, 98, 62][n] : [74, 98, 120][n], ln * .8), [255, 154, 60][n], z)); if (rod < .0006) c = [90, 214, 255]; im.data.set([...c, 255], j * 4); } X.slx.putImageData(im, i, 0); }
  const w = min(400, g.w * .32, g.h * .56), h = w * .75, x = g.w * .06, y = g.h * .20, a = st(.22, .32, k); if (a <= 0) return; g.save(); g.globalAlpha = a; pane(g, x, y, w, h + 58, '距離関数の断面（中指、等高線は 4 mm ごと）'); g.drawImage(X.sl, x, y + 30, w, h); if (e < 1) { g.fillStyle = '#fff'; g.fillRect(x + w * X.sli / W, y + 30, 1.5, h); } g.font = F(13, 1); g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillStyle = OR; g.fillText('― f = 0（肌）', x + 12, y + h + 45); g.fillStyle = CY; g.fillText('― 柄', x + 122, y + h + 45); g.restore(); }

/* 分解した武将（本編の武将の描画そのものに、ずらす計算を差し込む） */
function live() { if (X.lv) return X.lv; const u = { ...heroMat().uniforms, ...myU() }, m0 = heroMat(); let vs = rep(m0.vertexShader, 'uniform float uFlag;\nvoid main(){', DECL + 'uniform float uFlag;\nvoid main(){'); vs = rep(vs, 'vec3 p=position,n=normal;', 'vec3 p=position,n=normal; vbc=vx=vec3(0); ' + EXPL);
  const mat = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, side: THREE.DoubleSide, uniforms: u, defines: { ...m0.defines }, vertexShader: vs, fragmentShader: fsx() }); mat.userData.shadow = m0.userData.shadow; u.uXD.value.set(1.35, 1.0, 1.35);
  const L = { u, k: null, g: null, bind() { const k = K.g.troops.prepKit('ishida'); if (!k || k === L.k) return !!k; L.unbind(); L.k = k; L.g0 = k.m.geometry; L.m0 = k.m.material; const t = tag(L.g0, { rank: lordRank, ctr: lordCtr }); L.g0.setAttribute('pt', t.attributes.pt); L.g = t; k.m.material = mat; return true; },
    unbind() { if (!L.k) return; L.k.m.geometry = L.g0; L.k.m.material = L.m0; L.wg?.dispose(); L.wg = L.k = null; }, end() { L.unbind(); mat.dispose(); },
    set(e, s, w, h = 0) { L.bind(); u.uX.value.set(e, s, w, h); return L; },
    dress(e, r0, r1, k) { L.bind(); const P = L.g.userData.parts, W = .05, at = (r) => { const q = P.filter((p) => p.rank < r); return q.length ? q[q.length - 1].o * (1 - W) + W * (r > 0 ? 1 : 0) : 0; }, n = r1 - r0 + 1, x = min(n, max(0, (k - .03) / .92 * n)), i = min(n - 1, floor(x)); u.uX.value.set(e, mix(at(r0 + i), r0 + i === 6 ? 1.01 : at(r0 + i + 1), x - i), W, 0); L.now = r0 + i; u.uHot.value = .8; },
    wire(on, y = 9, dark = .9, kk = 1) { if (!L.k) return; if (on && !L.wg) { const t = unindex(L.g), q = new THREE.InstancedBufferGeometry(); for (const n in t.attributes) q.setAttribute(n, t.attributes[n]); q.setIndex([...Array(0)]); q.index = null; L.wg = q; } const g = on ? L.wg : L.g0; if (L.k.m.geometry !== g) { const o = L.k.m.geometry; if (o.attributes.iid) g.setAttribute('iid', o.attributes.iid); g.instanceCount = o.instanceCount; L.k.m.geometry = g; } u.uWire.value.set(on ? kk : 0, y, dark, 0); u.uHot.value = 0; } }; X.lv = L; return L; }
const keyText = (g, s, a) => { g.save(); g.globalAlpha = a; tagBox(g, s, g.w * .06, g.h * .52, { size: 17 }); g.restore(); };
function rankText(g, r0, r1) { const L = X.lv; if (!L?.g) return; const P = L.g.userData.parts, x = g.w * .06, y = g.h * .30; pane(g, x, y, 250, 36 + (r1 - r0 + 1) * 27, '着せる順'); for (let r = r0; r <= r1; r++) { const on = r === L.now, dn = r < L.now, Y = y + 44 + (r - r0) * 27; g.fillStyle = on ? OR : dn ? '#7be08a' : '#6d747d'; g.fillRect(x + 12, Y - 5, 10, 10); g.font = F(14, on); g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillStyle = on ? '#fff' : '#c3c8cf'; g.fillText(RANK[r], x + 32, Y); g.textAlign = 'right'; g.fillText(fmt(P.filter((p) => p.rank === r).length), x + 238, Y); } }

/* 旗の図 */
function drawAoi(g, k) { const cv = X.aoi ??= Object.assign(document.createElement('canvas'), { width: 420, height: 420 }), x = cv.getContext('2d'), r = 170; x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, 420, 420); x.translate(210, 210); x.strokeStyle = x.fillStyle = '#fff'; const heart = (q, p = 1) => { x.beginPath(); x.moveTo(0, -q * .12); x.bezierCurveTo(q * .75, -q * .15, q * .62, -q * .95, 0, -q); x.bezierCurveTo(-q * .62, -q * .95, -q * .75, -q * .15, 0, -q * .12); if (p < 1) { x.save(); x.clip(); x.fillRect(-q, -q * (.12 + .9 * p), q * 2, q * .9 * p); x.restore(); } else x.fill(); };
  const p0 = st(.05, .20, k); if (p0 > 0) { x.lineWidth = r * .1; x.beginPath(); x.arc(0, 0, r * .93, -PI / 2, -PI / 2 + TAU * p0); x.stroke(); } let cur = -1; for (let i = 0; i < 3; i++) { const p = sat((k - .22 - i * .12) / .12); if (p > 0) { x.save(); x.rotate(i / 3 * TAU); heart(r * .84, p); x.restore(); if (p < 1) cur = i; } }
  const c2 = sat((k - .62) / .22); if (c2 > 0) { x.save(); x.globalCompositeOperation = 'destination-out'; x.lineWidth = r * .035; let j = 0; for (let i = 0; i < 3; i++) { x.save(); x.rotate(i / 3 * TAU); for (const q of [-.5, -.25, 0, .25, .5]) { if (j++ < c2 * 15) { x.beginPath(); x.moveTo(0, -r * .18); x.quadraticCurveTo(q * r * .6, -r * .5, q * r * .75, -r * .78); x.stroke(); } } x.restore(); } x.restore(); }
  const w = min(400, g.h * .42, g.w * .36), X0 = g.w * .06, Y0 = g.h * .19; pane(g, X0, Y0, w, w + 58, 'canvas に描いているところ'); g.drawImage(cv, X0, Y0 + 28, w, w); const s = w / 420, cx = X0 + w / 2, cy = Y0 + 28 + w / 2; if (cur >= 0) { g.save(); g.translate(cx, cy); g.rotate(cur / 3 * TAU); const q = r * .84 * s; g.strokeStyle = OR; g.fillStyle = OR; g.lineWidth = 1.5; for (const e of [1, -1]) { g.beginPath(); g.moveTo(0, -q * .12); g.lineTo(e * q * .75, -q * .15); g.moveTo(0, -q); g.lineTo(e * q * .62, -q * .95); g.stroke(); for (const [a, b] of [[.75, -.15], [.62, -.95]]) { g.beginPath(); g.arc(e * a * q, b * q, 5, 0, TAU); g.fill(); } } g.restore(); }
  const t = k < .21 ? 'arc：輪' : k < .60 ? 'bezierCurveTo：葉（橙は制御点）' : k < .88 ? 'destination-out：葉脈を抜く' : 'r = 96px に縮めて1マスへ'; g.font = F(14, 1); g.fillStyle = OR; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText(t, X0 + 12, Y0 + w + 42); }
function drawAtlas(g, k, mode) { const A = X.at; if (!A) return; const im = A.img, h = g.h * .60, w = h * im.width / im.height, X0 = g.w * .06, Y0 = g.h * .17, cw = w / 8, ch = h / A.rows; pane(g, X0 - 8, Y0 - 28, w + 16, h + 36, `アトラス ${im.width}×${im.height} px　旗印 ${A.n} 種`); g.fillStyle = '#000'; g.fillRect(X0, Y0, w, h); const n = mode ? A.n : min(A.n, floor(st(.02, .75, k) * (A.n + 1))); for (let i = 0; i < n; i++) { const c0 = i % 8, r = floor(i / 8); g.drawImage(im, c0 * 256, r * 384, 256, 384, X0 + c0 * cw, Y0 + r * ch, cw, ch); } g.strokeStyle = 'rgba(255,255,255,.16)'; g.lineWidth = 1; g.beginPath(); for (let i = 0; i <= 8; i++) { g.moveTo(X0 + i * cw, Y0); g.lineTo(X0 + i * cw, Y0 + h); } for (let i = 0; i <= A.rows; i++) { g.moveTo(X0, Y0 + i * ch); g.lineTo(X0 + w, Y0 + i * ch); } g.stroke();
  if (!mode) return; X.fl.forEach((e, i) => { const p = st(.04 + i * .15, .16 + i * .15, k); if (p <= 0) return; const id = e.o.cid, x = X0 + (id % 8 + .5) * cw, y = Y0 + (floor(id / 8) + .5) * ch, W = e.at(-.48, 2.62, 0), q = K.project(W.x, W.y, W.z); g.strokeStyle = OR; g.lineWidth = 2.5; g.strokeRect(x - cw / 2, y - ch / 2, cw, ch); if (!q || q.on === false) return; const mx = (x + q.x) / 2, B = (t) => [(1 - t) ** 3 * x + 3 * (1 - t) ** 2 * t * mx + 3 * (1 - t) * t * t * mx + t ** 3 * q.x, (1 - t) ** 3 * y + 3 * (1 - t) ** 2 * t * y + 3 * (1 - t) * t * t * q.y + t ** 3 * q.y]; g.shadowColor = OR; g.shadowBlur = 10; g.beginPath(); for (let j = 0; j <= 30 * p; j++) { const [a, b] = B(j / 30); j ? g.lineTo(a, b) : g.moveTo(a, b); } g.stroke(); const [a, b] = B((performance.now() / 1400 + i * .2) % 1 * p); g.fillStyle = '#fff'; g.beginPath(); g.arc(a, b, 4, 0, TAU); g.fill(); g.shadowBlur = 0; }); }
// シェーダーと同じ式で、いま布の端がどこにあるかを求める
const edgeAt = (y) => { const u = X.nob.u, v = (y - .3) / 3.9, T = u.uTime.value, sz = 1.6 * u.uAmp.value, G = .55 + .45 * sin(T * .6), t = T * 3.6 + 8, A = (.35 + .65 * (1 - v)) * G; return X.nob.at(-.93 + .07 * sz * G, y, (sin(t + 4.5 + v * 7) * .20 + sin(t * 1.7 + 8 - v * 4) * .07) * A * sz); };
const stage = (g, n) => ['① 地色', '② 紋：mix(地色, 紋の色, m)', '③ 横帯（式）', '④ 織り目・縁'].forEach((s, i) => { const x = g.w * .06, y = g.h * .36 + i * 36; g.save(); g.globalAlpha = i <= n ? 1 : .35; tagBox(g, s, x, y, { c: i === n ? OR : i < n ? '#7be08a' : GR }); g.restore(); });

const enter = {
  async '2-1'() { await needH(); X.foot = new Ex(tag(footG(), { wire: 1 }), { arm: '#241f1c', fc: '#e8e2d0' }); const LQ = '#5a1410', A2 = [P(loft([[.205, .985, .20, .0145, .021], [.222, .955, .10, .0155, .0230], [.235, .93, -.05, .0155, .0230], [.250, .885, -.25, .0148, .0220], [.258, .845, -.42, .0135, .0200], [.262, .815, -.52, .0100, .0150]], 14), LQ, 0, 0, 0, 0, { gl: .5 }).translate(-.235, -.90, .16), P(TOOL.sheet(30, 5, (u, v) => { const [q, e] = PROF[round(v * 5)], a = mix(-1.3, 1.3, u); return [sin(a) * (.19 + e), .04 - .083 * q, cos(a) * (.15 + e) - .10]; }), '#2b2825', 0, 0, 0, 0, { gl: .95 }), P(TOOL.tube([[-.125, .10, .01], [-.096, .03, .022], [-.082, -.05, .022], [-.058, -.12, .055], [0, -.15, .08], [.058, -.12, .055], [.082, -.05, .022], [.096, .03, .022], [.125, .10, .01]], .006, 7, 40), '#cfc8b4', 0, 0, 0, 0)];
    X.tri = A2.map((g, i) => { const e = new Ex(tag(clean(g), { wire: 1 }), { pos: [[-3.1, 0, 2.7][i], 0], y: 1.22 * S, scl: [4.2, 5.4, 7.4][i], noShadow: 1 }); e.vis(false); return e; });
    X.lod = [0, 1, 2, 3].map((l) => { const e = new Ex(tag(pickW(clean(footman('teppo', l)), .42), { wire: 1 }), { pos: [(l + 1) * .80 * S, 0], arm: '#241f1c' }); e.vis(false); return e; }); },
  async '2-2a'() { const ps = cuirass('shimazu', .9), n = 26, sc = { lord: 'shimazu', scl: SA, y: -DY * SA }; X.di = 0; const g = frontOnly(join(ps.slice(0, n).map((q) => q.clone())), .86, 1.45, 1.35); X.new = new Ex(tag(g, { wire: 1, rank: (c0) => c0.gl > 1.05 && c0.gl < 1.15 ? 1 + round((1.33 - c0.hi[1]) / .07) : 0 }), sc); X.pair = new Ex(X.new.g, { ...sc, pos: [.40 * SA / 1.0 * .62, 0] });
    { const t = []; for (let i = 0; i < 6; i++) { const y = 1.330 - i * .070, w = .172 + .020 * st(.93, 1.26, y), d = .130 + .020 * st(.92, 1.2, y); TOOL.add(t, lameOld(y, w, d, -1.35, 1.35), '#ffffff', 0, { arm: 1, gl: .6 }); } X.old = new Ex(tag(join(t), { wire: 1 }), { ...sc, pos: [-.40 * SA * .62, 0] }); }
    X.plate = new Ex(tag(frontOnly(clean(ps[0].clone()), 1.1, 1.4, 1.2), { wire: 1 }), sc); X.dens = [.05, .20, .40, .90].map((d) => new Ex(tag(frontOnly(join(cuirass('shimazu', d).slice(0, n)), .86, 1.45, 1.35), { wire: 1 }), sc)); show2a(1); },
  async '2-2b'() { live().set(0, 1, .1); },
  async '2-2c'() { await needH(); const G = {}, get = (id) => G[id] ??= pick(clean(lordKit(id, H, true, saihai)), (i, a) => { const b = a.attributes.bn, y = a.attributes.position.getY(i), gl = a.attributes.a0.getW(i); return b.getX(i) === 2 && b.getY(i) === 2 && y > 1.40 && !(gl < .45 || (gl > .70 && gl < .90)) && !(gl > 1.05 && gl < 1.15 && y < 1.50 && a.attributes.position.getZ(i) > .02) && !(gl > 1.05 && gl < 1.15 && abs(a.attributes.position.getX(i)) < .095 && a.attributes.position.getZ(i) > .02); });
    const mk = (id, i, o, r) => new Ex(tag(get(id), { wire: 1, rank: r }), { lord: id, pos: [i, 0], y: 2.6, scl: 4.6, piv: [0, 1.62, 0], ...o }); X.h5 = ['ishida', 'shimazu', 'fukushima', 'ii', 'kuroda'].map((id, i) => mk(id, (i - 2) * 2.3)); X.h1 = mk('ishida', 0); X.bowlN = 48 * 6 * 26 * 6; X.h2 = mk('fukushima', 0, {}, (c0) => max(...c0.s) < .0060 && c0.c[1] > 1.595 ? 1 : 0); X.h3 = mk('shimazu', 0); X.h4 = mk('shimazu', 0, {}, (c0) => c0.c[2] > .085 && c0.c[1] > 1.585 && c0.gl > .9 ? 1 : 0); for (const e of [X.h2, X.h4]) { e.base = seqTo(e.g, 0, .10); e.u.uXC.value.set(0, 1.56, 0); e.u.uXD.value.set(1, 1, 1); } X.rv = X.h2.g.userData.parts.filter((p) => p.rank).length; helm(-1); },
  async '2-2d'() { await needH(); const g = footG(); X.foot = new Ex(tag(g), { arm: '#241f1c' }); const L = X.foot.g.userData.parts, last = max(0, ...L.filter((p) => p.b0 === 15 || p.b0 === 17).map((p) => p.r)); const G = { dou: (p) => (p.b0 === 0 && p.b1 === 1 && p.r < last && (p.arm > .5 || p.gl > .9)) || (p.b0 === 1 && p.gl > .45 && p.c[1] > 1.25), kote: (p) => [3, 4, 6, 7].includes(p.b0) && p.gl > .9, kusa: (p) => p.b0 === 0 && (p.b1 === 9 || p.b1 === 12), kit: (p) => p.r > last && ![2, 5, 8].includes(p.b0) && p.k !== 1 }; X.hasKit = L.some(G.kit); X.g = {}; for (const n in G) { if (!L.some(G[n])) continue; const t = tag(g, { rank: (p) => G[n](p) ? 1 : 0 }), e = new Ex(t, { arm: '#241f1c' }); e.base = seqTo(t, 0, .10); e.u.uRot = X.foot.u.uRot; e.vis(false); X.g[n] = e; }
    X.crew = Array.from({ length: 9 }, (_, i) => { const e = new Ex(X.foot.g, { pos: [(i % 3 - .4) * 3 + (i % 2) * .6, -3.4 - floor(i / 3) * 3.2], arm: ['#241f1c', '#3a1a14', '#1c2030', '#2c2620'][i % 4], yaw: .2 + .3 * sin(i * 7) }); e.vis(false); return e; }); },
  async '2-3'() { await needH(); const g = clean(lordKit('konishi', H, true, saihai)), head = (i, a) => { const b = a.attributes.bn; return b.getX(i) === 2 && a.attributes.position.getY(i) > 1.34; }, o = { lord: 'konishi', y: 2.4, scl: 6, piv: [0, 1.545, 0] }, isH = (i, a) => abs(a.attributes.a0.getW(i) - .82) < .01; const t = tag(pick(g, (i, a) => head(i, a) && isH(i, a)), { rank: (p) => p.n > 200 ? 0 : p.c[1] > 1.575 || p.c[2] < .02 ? 1 : p.c[1] > 1.54 ? 2 : 3 }), big = t.userData.parts.filter((p) => p.n > 200); void big; X.hs = new Ex(unindex(t), o); X.hd = new Ex(tag(pick(g, (i, a) => head(i, a) && !isH(i, a))), o); X.hd.cut(0, -1, 0, -1.385, 1e-4); },
  async '2-4'() { const cnt = (l) => { const g = footman('yari', l), q = new THREE.BufferGeometry(); for (const k in g.attributes) q.setAttribute(k, g.attributes[k]); weld(q); return [g, q]; }, R = [0, 1, 2, 3].map(cnt), [g, q] = R[0], ix = q.index.array, c0 = new Uint32Array(q.attributes.position.count), sc = new Float32Array(ix.length); for (const i of ix) c0[i]++; ix.forEach((v, i) => { sc[i] = c0[v]; }); const g2 = new THREE.BufferGeometry(); for (const k in g.attributes) g2.setAttribute(k, g.attributes[k]); g2.setAttribute('sc', new THREE.BufferAttribute(sc, 1)); g2.setIndex([...Array(ix.length).keys()]);
    const p = pickW(g2, 1.0, -.38), t = tag(p, {}); for (let i = 0; i < p.attributes.sc.count; i++) t.attributes.pt.setW(i, p.attributes.sc.getX(i)); X.w = { before: ix.length, after: q.attributes.position.count, lod: R.map(([a, b]) => [a.attributes.position.count, b.attributes.position.count]), e: new Ex(unindex(t), { arm: '#3a2622' }) }; },
  async '2-5a'() { const U = K.sim().units, tc = heroMat().uniforms.tClan.value.image.data, im = heroMat().uniforms.tCrest.value.image, seen = new Set(); for (let i = 0; i < U.length; i++) { const w = tc[i * 12 + 11]; if (w >= 0) seen.add(w); } X.at = { img: im, rows: im.height / 384, n: max(...seen) + 1 }; X.fl = ['ishida', 'shimazu', 'ieyasu', 'hosokawa', 'ii'].map((id, i) => flagEx(id, (i - 2) * 1.42 - .46)); },
  async '2-5b'() { X.nob = flagEx('ishida', -.45); X.ampK = null; },
  async '2-6a'() { await handSet(); }, async '2-6b'() { await handSet(); const f = field(bones(.0150, 3)); X.hm = [0, 3].map((proj, i) => new Ex(unindex(surface(f, { h: .0050, proj })), { ...hO, pos: [(i - .5) * 2.0, 0], scl: 8 })); X.hm.forEach((e) => e.vis(false)); hand('live'); },
};
function flagEx(id, x) { const i = K.sim().units.findIndex((u) => u.id === id), d = heroMat().uniforms.tClan.value.image.data, o = i * 12, hex = (a) => '#' + new THREE.Color(d[a], d[a + 1], d[a + 2]).getHexString(), ps = []; ps.push(P(new THREE.CylinderGeometry(.0225, .030, 5.3, 8), '#241a12', 0, 1.67, 0, 0, { gl: .5 }), P(new THREE.CylinderGeometry(.018, .018, .95, 6), '#241a12', -.45, 4.22, 0, 0, { rz: 1.57 }), P(new THREE.SphereGeometry(.06, 14, 10), '#d9a53a', 0, 4.38, 0, 0, { gl: 1 })); cloth(ps, .90, 3.9, -.03, 2.25, 0, 7, 18, 0); return new Ex(tag(join(ps), { wire: 1 }), { pos: [x, 0], y: .98, scl: 1, type: 6, fc: hex(o + 4), cc: hex(o + 8), cid: d[o + 11], amp: 1, yaw: PI + .22 }); }
const hO = { y: 2.25, scl: HS, piv: HANDP };
async function handSet() { await needH(); const w = (g) => tag(clean(g.clone()), { wire: 1 }), U2 = (b, k) => { b *= PI / 180; k *= PI / 180; return [sin(b) * cos(k), -sin(k), cos(b) * cos(k)]; };
  X.hf = [new Ex(w(H.handL), hO), new Ex(rodGeo(.0150, .24), hO)]; X.bn = bones(.0150, 3); X.hl = new Ex(surface(field(X.bn), { h: .0055 }), hO); X.rl = new Ex(rodGeo(.0150, .15), hO);
  X.h2 = [[H.handL, .0150], [H.thinL, .0098]].flatMap(([g, R], i) => { const o = { ...hO, scl: 8, pos: [(i - .5) * 2.0, 0] }; return [new Ex(w(g), o), new Ex(rodGeo(R, .24), o)]; });
  const un = (g) => { const q = clean(g.clone()), I = q.index.array, p = q.attributes.position, m = q.attributes.normal; for (let i = 0; i < p.count; i++) { p.setX(i, -p.getX(i)); m.setX(i, -m.getX(i)); } for (let i = 0; i < I.length; i += 3) { const t = I[i]; I[i] = I[i + 1]; I[i + 1] = t; } return q; };
  X.h4h = [[H.handL, rodGeo(.0150, .24)], [H.thinL, rodGeo(.0098, .24)], [un(H.gunR), rodDir(.0175, U2(58, 12), .26)], [H.gunL, rodDir(.0230, U2(38, 16), .26)]].flatMap(([g, r], i) => { const o = { ...hO, scl: 7, pos: [(i - 1.5) * 1.85, 0] }; return [new Ex(w(g), o), new Ex(r, o)]; }); hand('final'); }

export default { id: 2, title: 'ジオメトリの生成', lead: '甲冑の紐一本、旗の紋、柄を握る指。ファイルに無い形を、式と手順だけで組み立てる。', chapters,
  setup(kit) {
    // 字幕に重ならないよう、展示を画面の上寄りへ
    for (const ch of chapters) { let fov = ch.scene.fov ?? 34, L0 = ch.scene; for (const q of [ch.scene, ...ch.beats]) { if (!q.cam || !q.look || q.up0) continue; q.up0 = 1; const d = hypot(q.cam[0] - q.look[0], q.cam[1] - q.look[1], q.cam[2] - q.look[2]), dy = d * Math.tan((q.fov ?? fov) * PI / 360) * (ch.id === '2-2b' ? .16 : .20); q.cam = [q.cam[0], max(.35, q.cam[1] - dy), q.cam[2]]; q.look = [q.look[0], q.look[1] - dy, q.look[2]]; } void L0; }
    K = kit; let cur = null; const fin = () => { try { cur?._leave?.(); } catch (e) { /* 片付けで止めない */ } cur = null; };
    kit.knob('v02dens', { label: '威糸の詰まり（dens）', min: 0, max: .95, step: .05, get: () => [.05, .20, .40, .90][X.di ?? 0], set: (v) => { if (!X.dens) return; X.knobbed = 1; densTo(v); } });
    kit.knob('v02amp', { label: '旗の揺れの大きさ', min: 0, max: 3, step: .1, get: () => X.nob?.u.uAmp.value ?? 1, set: (v) => { X.ampK = v; } });
    for (const ch of chapters) { ch.beats.forEach((b, i) => { const fn = b.anim, name = 'v02:' + ch.id + ':' + i; b._leave = b.leave; delete b.leave; b._k = 0; b.anim = (kt, k, now) => { if (X.ready !== ch.id) return; if (cur !== b) { fin(); cur = b; } b._k = k; fn?.(kt, k, now); }; if (b.dr) { const d = b.dr; delete b.dr; b.draw = name; kit.draw(name, (g) => { if (X.ready !== ch.id || cur !== b) return; try { d(g, b._k); } catch (e) { if (!X.derr) { X.derr = 1; console.error('v02 draw ' + name, e); } } }); } });
      kit.on('enter:' + ch.id, async () => { X.want = ch.id; const q0 = typeof ch.scene.at === 'function' ? ch.scene.at(kit) : ch.scene.at, at = Array.isArray(q0) ? q0 : [q0.x, q0.z]; M = [at[0], at[1], kit.g.heightAt(at[0], at[1])]; await enter[ch.id](); if (X.want !== ch.id) { wipe(); return; } X.ready = ch.id; });
      kit.on('leave:' + ch.id, () => { fin(); X.want = null; wipe(); }); }
    kit.on('frame', () => { if (!X.ready) return; const F = kit.U.uFill, q = kit.g.controls.target, p = kit.g.camera.position; if (X.lv) { F.value.w = 0; return; } F.value.set(q.x, q.y, q.z, X.fillW ?? .62); kit.U.uFillAt.value.set(p.x - 1.5, p.y + 2.2, p.z); });
    const wipe = () => { kit.U.uFill.value.w = 0; X.lv?.end(); clear(); X.cache?.forEach((g) => g.dispose()); for (const k of Object.keys(X)) if (k !== 'want') delete X[k]; };
  },
};
