// 巻3 マテリアルとシェーディング。
// ライティングのパスは「v3」という版をひとつだけ作り、項の入り切りは uniform で行う（翻訳は一度で済み、TAA・DOF・ブルームも本編のまま通る）。
import * as THREE from 'three';
import * as ENG from '../engine.js';
const { gMaterial } = ENG, HADA = !!ENG.hadaKernel; // 肌の散乱のパスがある版か

const { sin, cos, PI, max, min, abs, pow, exp, sqrt, floor } = Math, mix = (a, b, t) => a + (b - a) * t, sat = (x) => max(0, min(1, x)), sm = (x) => { x = sat(x); return x * x * (3 - 2 * x); };
const ORANGE = '#ffa133', CYAN = '#6fd6ff', GRAY = '#9aa0a6', WHITE = '#f3efe6';

// ───────────────── 画を動かす値 ─────────────────
const X = {
  v: { value: new THREE.Vector4(0, 7, 1, 0) },      // 種類(0 境界 1 段) ・ 段 ・ 境界 ・ 背景を消す
  w: { value: [1, 1, 1, 1, 1, 1, 1, 1] },           // 境界の右側での項の重み
  rm: { value: new THREE.Vector4(.5, 0, 0, 0) },    // roughness ・ metal ・ 上書きの強さ ・ 白金の色へ寄せる
  ld: { value: new THREE.Vector4(0, 0, 0, 3.6) },   // 被写体の中心と半径
  sk: { value: new THREE.Vector4(1, 1, 1, 0) },     // 肌: 回り込みの幅 ・ 二枚目の艶 ・ 影の縁の赤み
  ct: { value: new THREE.Vector4(.030, 0, 0, 0) },  // 透明層の α
  b: { value: new THREE.Vector4(1, 1, 0, 0) },      // 凹凸の倍率 ・ フットプリントを効かせるか ・ 表示(1 高さ 2 重み)
};
const TERM = { alb: 0, spec: 1, coat: 2, skin: 3, sheen: 4, shadow: 5, world: 6 };
// 肌の散乱のパス（engine.js の uHada・uHada2）。無い版では何もしない
const hada = (sc = 1, tr = 1, sp = 1, co = 1, po = 1, wd = 1) => { const a = ENG.U.uHada?.value, b = ENG.U.uHada2?.value; if (a) { a.set(sc, tr, sp, co); b.x = po; b.z = wd; } };
function reset() { hada(); X.v.value.set(0, 7, 1, 0); X.w.value.fill(1); X.rm.value.set(.5, 0, 0, 0); X.sk.value.set(1, 1, 1, 0); X.ct.value.set(.030, 0, 0, 0); X.b.value.set(1, 1, 0, 0); }
const off = (...ks) => { X.w.value.fill(1); for (const k of ks) X.w.value[TERM[k]] = 0; };

const LIGHT = [
  ['vec4 upVol(vec2 uv,float z){', `uniform vec4 uV3,uRM3,uLd3,uSk3,uCt3; uniform float uW3[8];
float LY(int i){ return uV3.x>.5?step(vUv.x*.86+(1.-vUv.y)*.14,(uV3.y-float(i))*1.02):vUv.x<uV3.z?1.:uW3[i]; }
vec4 upVol(vec2 uv,float z){`],
  ['vec3 alb=a.rgb*a.rgb,N=normalize(b.xyz);', 'vec3 alb=mix(vec3(.25),a.rgb*a.rgb,LY(0)),N=normalize(b.xyz);'],
  [['me=a.a,tr=e.z,', 'me=a.a*LY(0),tr=e.z,'], ['me=skin?0.:a.a,thk=a.a*40.,', 'me=skin?0.:a.a*LY(0),thk=a.a*40.,']],
  ['float coat=uru?tr:0.; if(uru) tr=0.;', `float coat=uru?tr*LY(2):0.; if(uru) tr=0.; tr*=LY(4); if(uRM3.z>0.&&length(P-uLd3.xyz)<uLd3.w){ ro=mix(ro,max(uRM3.x,.04),uRM3.z); me=mix(me,uRM3.y,uRM3.z); alb=mix(alb,vec3(.88,.86,.82),uRM3.w); coat*=1.-uRM3.z; if(uRM3.z>.5){ skin=false; silk=false; tr=0.; } }`],
  ['if(leaf) ao=mix(ao,1.,.40);', 'sh=mix(nl>0.||tr>0.?1.:0.,sh,LY(5)); if(leaf) ao=mix(ao,1.,.40);'], ['water?0.:crowdShade(P);', '(water?0.:crowdShade(P))*LY(5);'],
  ['textureLod(tAO,vUv,0.).r,uAOon)', 'textureLod(tAO,vUv,0.).r,uAOon*LY(5))'],
  ['if(skin){ /* 肌', 'if(skin&&LY(3)>.5){ /* 肌'],
  [['w3=vec3(.27,.14,.09),q=', 'w3=vec3(.27,.14,.09)*uSk3.x,q='], ['w3=mix(vec3(.27,.14,.09),vec3(.12,.05,.035),kS),q=', 'w3=mix(vec3(.27,.14,.09),vec3(.12,.05,.035),kS)*uSk3.x,q=']],
  [['vec3(.76,.95,1.)),.85)', 'vec3(.76,.95,1.)),.85*uSk3.z)'], ['vec3(.92,.99,1.),kS)),.85)', 'vec3(.92,.99,1.),kS)),.85*uSk3.z)']],
  [['c+=(min(D*G,30.)*.72+min(D2*G,30.)*.20)', 'c+=LY(1)*(min(D*G,30.)*mix(.92,.72,uSk3.y)+min(D2*G,30.)*.20*uSk3.y)'], ['spc=mix(old,nw,uHada.z)*uSunCol', 'spc=LY(1)*mix(old,nw,uHada.z)*uSunCol']],
  [['', ''], ['if(skin){ kE=max(c-spc,0.)/max(alb,.002);', 'if(skin&&LY(3)>.5){ c-=spc*uSk3.w; spc*=1.-uSk3.w; kE=max(c-spc,0.)/max(alb,.002);']],
  ['c+=min(D*G,30.)*F*uSunCol', 'c+=LY(1)*min(D*G,30.)*F*uSunCol'],
  ['float a2=.030,', 'float a2=uCt3.x,'],
  ['vec3 sheen=(dif*1.6+.012)', 'vec3 sheen=LY(4)*(dif*1.6+.012)'],
  [['c+=env*eb*', 'c+=LY(1)*env*eb*'], ['vec3 es=env*eb*', 'vec3 es=LY(1)*env*eb*']],
  ['else if(uView==0) c=c*v.a+v.rgb;', `else if(uView==0){ if(LY(6)>.5) c=c*v.a+v.rgb; else { float k=d>=1.?0.:1.-smoothstep(uLd3.w*.72,uLd3.w,length((P-uLd3.xyz)*vec3(1.,.80,1.))); vec2 q=vUv-vec2(.5,.62); c=mix(c,mix((vec3(.010,.011,.014)+.020*exp(-dot(q,q)*5.))*(uSunCol.r*.35+1.),c,k),uV3.w); } }`],
];
const HERO = [
  ['vec3 bumpN(vec3 n,float h){', 'uniform vec4 uB3; float gH=0.,gP=-1.; vec3 bumpN(vec3 n,float h){ gH+=h; h*=uB3.x;'],
  ['float px=max(length(dFdx(vwp)),length(dFdy(vwp))),g=texture(tGrain,vl.xy*6.3+vl.z*4.7).g', 'float px=max(length(dFdx(vwp)),length(dFdy(vwp)))*uB3.y,g=texture(tGrain,vl.xy*6.3+vl.z*4.7).g'],
  ['gbuf(c,n,min(ro,.99)+2.*cls,me,tr,0.); }', `if(uB3.z>.5){ float p=max(length(dFdx(vwp)),length(dFdy(vwp))),y=vk.y; bool yo=vk.x<.5&&y>1.05; float w=y<1.15?1.-sat(p/.0017-.15):y<1.25?1.-sat(p/.0030-.1):y<1.35?1.-sat(p/.0036-.1):y<1.45?1.-sat(p/.002):1.-sat(p/.004);
    if(uB3.z<1.5){ float h=sat(gH/.0013); c=yo||gH!=0.?mix(mix(vec3(.010,.016,.040),vec3(.85,.30,.035),smoothstep(0.,.6,h)),vec3(1.,.86,.60),smoothstep(.55,1.,h)):vec3(.02); } else c=yo?mix(vec3(.060,.064,.070),vec3(1.,.36,.040),w):vec3(.015);
    if(uB3.z<1.5) n=normalize(vn)*(gl_FrontFacing?1.:-1.); gbuf(c,n,.95,0.,0.,.9); return; }
  gbuf(c,n,min(ro,.99)+2.*cls,me,tr,0.); }`],
];

// ───────────────── 被写体とカメラ ─────────────────
let K = null, L = null, S = 1.6, pend = null, hooked = false, active = false, wrap = null;
// 描いている姿勢は GPU しか知らないので、大将の1テクセルだけを毎秒2回読む
const GP = { t: -9, v: null }; function gpuLord() { const t = performance.now(); if (t - GP.t < 500) return; GP.t = t; try { const g = K.g, r = g.eng.r, gl = r.getContext(), q = g.troops.P2(), f = r.properties.get(q).__webglFramebuffer, px = new Float32Array(4), o = gl.getParameter(gl.READ_FRAMEBUFFER_BINDING), b = gl.getParameter(gl.PIXEL_PACK_BUFFER_BINDING); if (!f) return; gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null); gl.bindFramebuffer(gl.READ_FRAMEBUFFER, f); gl.readBuffer(gl.COLOR_ATTACHMENT0); gl.readPixels(L.s % q.width, floor(L.s / q.width), 1, 1, gl.RGBA, gl.FLOAT, px); gl.bindFramebuffer(gl.READ_FRAMEBUFFER, o); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, b); if (Math.hypot(px[0] - L.x, px[2] - L.z) < 4) { const n = [...px]; GP.to = n; GP.v ??= n; } } catch { GP.v = null; } }
const lordAt = () => { const v = GP.v, y = v ? v[3] : L.u.march.look[1], x = v ? v[0] : L.x, z = v ? v[2] : L.z; return { x, y: v ? v[1] : K.g.heightAt(x, z), z, f: [sin(y), cos(y)], r: [cos(y), -sin(y)], yaw: y }; };
// 武将から見た位置（前・右・高さ、等身大の m）を世界の座標へ
const pt = (f, r, h) => { const a = lordAt(); return [a.x + (a.f[0] * f + a.r[0] * r) * S, a.y + h * S, a.z + (a.f[1] * f + a.r[1] * r) * S]; };
function subject(id, who) {
  const T = K.g.troops; L = T.leads.find((l) => l.u.id === id) ?? T.leads.find((l) => l.u.id.startsWith(id + '_hq')); if (!L) return;
  if (who) T.wear(L, who); T.agents.actor = { l: L, seq: [] }; T.fresh = 1; GP.v = GP.to = null; GP.t = -9;
}
function release() { const T = K.g.troops; if (T.agents.actor?.l === L) T.agents.actor = null; for (const l of T.leads) T.wear(l); T.U.shotSubject.value.z = 0; K.g.world.veil.value.w = 0; }
// 向き（顔の正面から、度）・距離・目の高さ・見る高さ・左右のずらし・画角
function pose(c) { if (globalThis.__cam3) c = globalThis.__cam3; const a = lordAt(), y = a.yaw + c.yaw * PI / 180, D = c.D * S, up = c.up ?? 2.35, x = a.x + a.f[0] * .1 * S, z = a.z + a.f[1] * .1 * S, sd = (c.side ?? 0) * S, px = x + sin(y) * D, pz = z + cos(y) * D;
  return { p: [px + cos(y) * sd, max(K.g.heightAt(px, pz) + .5, a.y + (c.h ?? 2.35) * S), pz - sin(y) * sd], t: [x + cos(y) * sd, a.y + up * S, z - sin(y) * sd], fov: c.fov ?? 30 }; }
const lerpC = (a, b, k) => { const o = {}; for (const n of ['yaw', 'D', 'h', 'up', 'side', 'fov']) { const d = { yaw: 25, D: 3, h: 2.35, up: 2.35, side: 0, fov: 30 }[n]; o[n] = mix(a[n] ?? d, b[n] ?? a[n] ?? d, k); } return o; };
const ease = (k) => mix(k, sm(k), .55);
// ビートの動き：a から b へカメラを回し、f(k) で値を動かす
const A = (a, b, f) => (kit, k) => { pend = { c: lerpC(a, b, ease(k)) }; f?.(k); };
// 世界に置いた物を撮る（被写体から見た位置で書く）
const W = (a, b, f) => (kit, k) => { const e = ease(k), q = (i, j) => mix(a[i][j], (b[i] ?? a[i])[j], e); pend = { w: { p: pt(q(0, 0), q(0, 1), q(0, 2)), t: pt(q(1, 0), q(1, 1), q(1, 2)), fov: mix(a[2] ?? 30, b[2] ?? a[2] ?? 30, e) } }; f?.(k); };
let sun = null; // 日差しを回す（度、高さの度、3つ目が真なら顔の正面から測る）
let join = null; // 前の章の画角からつなぐ
function late(dt = 1 / 60) {
  if (!active || !L) return; gpuLord(); if (GP.v && GP.to) for (let i = 0; i < 4; i++) GP.v[i] += (GP.to[i] - GP.v[i]) * min(1, dt * 5); if (globalThis.__sun3) sun = globalThis.__sun3; const g = K.g, a = lordAt(), T = g.troops; X.ld.value.set(a.x, a.y + 1.45 * S, a.z, X.ld.value.w);
  if (sun) { const D = g.U.uSunDir.value, az = (sun[2] ? a.yaw : Math.atan2(D.x, D.z)) + sun[0] * PI / 180, el = sun[1] != null ? sun[1] * PI / 180 : Math.asin(D.y); D.set(sin(az) * cos(el), sin(el), cos(az) * cos(el)); }
  T.U.shotSubject.value.set(a.x, a.z, 1.95); g.world.veil.value.set(a.x, a.y + 2.3 * S, a.z, 1);
  { const D = g.U.uSunDir.value, p = pend ? (pend.w?.p ?? pose(pend.c).p) : g.camera.position.toArray(), vx = p[0] - a.x, vz = p[2] - a.z, b = -(vx * D.x + vz * D.z) / (Math.hypot(vx, vz) * Math.hypot(D.x, D.z) || 1); g.U.uFill.value.set(a.x, a.y + 2.1 * S, a.z, .34 + .34 * max(0, b)); g.U.uFillAt.value.set(p[0], p[1] + 2.2, p[2]); } // 本編の寄りと同じ補助光
  if (!pend) return; const q = pend.w ?? pose(pend.c), c = g.camera; pend = null; if (g.controls.enabled) return; // 一時停止中は読者がカメラを動かす
  if (join) { join.p ??= Math.hypot(join.c[0] - q.p[0], join.c[1] - q.p[1], join.c[2] - q.p[2]) < 60 ? 0 : 1; const e = sm(join.p += dt / 1.4); if (join.p >= 1) join = null; else for (let i = 0; i < 3; i++) { q.p[i] = mix(join.c[i], q.p[i], e); q.t[i] = mix(join.t[i], q.t[i], e); } } c.position.set(...q.p); g.controls.target.set(...q.t); if (c.fov !== q.fov) { c.fov = q.fov; } c.updateProjectionMatrix(); c.lookAt(g.controls.target); c.updateMatrixWorld();
  g.eng.focus = c.position.distanceTo(g.controls.target); }

// ───────────────── 球の見本 ─────────────────
let balls = [];
function ball(p, r, alb, ro, me, cls = 0, tr = 0) {
  const u = { uBp: { value: new THREE.Vector4(...p, r) }, uBa: { value: new THREE.Vector3(...alb) }, uBm: { value: new THREE.Vector4(ro, me, cls, tr) } };
  const m = new THREE.Mesh(new THREE.SphereGeometry(1, 72, 48), gMaterial({ uniforms: u, vs: 'uniform vec4 uBp; out vec3 vN3; void main(){ vN3=normal; vec3 w=uBp.xyz+position*uBp.w; emit(w,w); }', fs: 'uniform vec3 uBa; uniform vec4 uBm; in vec3 vN3; void main(){ gbuf(uBa,normalize(vN3),min(uBm.x,.99)+2.*uBm.z,uBm.y,uBm.w,0.); }' }));
  m.frustumCulled = false; m.userData.shMax = 1; K.g.eng.scene.add(m); balls.push({ m, u }); return u; }
function clearBalls() { for (const { m } of balls) { K.g.eng.scene.remove(m); m.geometry.dispose(); m.material.dispose(); m.material.userData.shadow.dispose(); } balls = []; }
const COLS = [.05, .20, .35, .50, .65, .80, .95];
function chart() { clearBalls(); COLS.forEach((ro, i) => { const r = (i - 3) * .47; ball(pt(5.2, r, 4.72), .19 * S, [.42, .035, .022], ro, 0); ball(pt(5.2, r, 4.20), .19 * S, [.90, .62, .26], ro, 1 - .012); }); }

// ───────────────── 図 ─────────────────
const txt = (g, s, x, y, o = {}) => { g.save(); g.font = `${o.b ? '600 ' : ''}${o.s ?? 13}px "Noto Sans JP","Yu Gothic UI",sans-serif`; g.textAlign = o.a ?? 'left'; g.textBaseline = 'middle'; g.shadowColor = 'rgba(0,0,0,.85)'; g.shadowBlur = 5; g.fillStyle = o.c ?? WHITE; g.fillText(s, x, y); g.restore(); };
const panel = (g, x, y, w, h) => { g.save(); g.fillStyle = 'rgba(10,12,16,.72)'; g.strokeStyle = 'rgba(255,255,255,.16)'; g.beginPath(); g.roundRect(x, y, w, h, 8); g.fill(); g.stroke(); g.restore(); };
let PX = 40, PY0 = 118; const pw = (g) => min(430, max(250, g.w * .26)), PY = () => PY0;
// 軸つきのグラフ。curves: [関数, 色, 名前]、mark: [x, y, 名前]
function graph(g, { title, x0, x1, y0, y1, xl, yl, xt = [], yt = [], curves, mark, log }) {
  const w = pw(g), h = w * .66, X0 = PX + 46, Y0 = PY(g) + h - 34, W0 = w - 62, H0 = h - 74, fy = (v) => log ? Math.log10(max(v, 1e-6)) : v, a = fy(y0), b = fy(y1), P = (x, y) => [X0 + (x - x0) / (x1 - x0) * W0, Y0 - sat((fy(y) - a) / (b - a)) * H0];
  panel(g, PX, PY(g), w, h); txt(g, title, PX + 14, PY(g) + 18, { s: 13, b: 1 }); g.save(); g.lineWidth = 1; g.strokeStyle = 'rgba(255,255,255,.22)';
  for (const [v, s] of xt) { const [x] = P(v, y0); g.beginPath(); g.moveTo(x, Y0); g.lineTo(x, Y0 - H0); g.globalAlpha = .4; g.stroke(); g.globalAlpha = 1; txt(g, s, x, Y0 + 11, { s: 10, a: 'center', c: GRAY }); }
  for (const [v, s] of yt) { const [, y] = P(x0, v); g.beginPath(); g.moveTo(X0, y); g.lineTo(X0 + W0, y); g.globalAlpha = .4; g.stroke(); g.globalAlpha = 1; txt(g, s, X0 - 6, y, { s: 10, a: 'right', c: GRAY }); }
  txt(g, xl, X0 + W0, Y0 + 24, { s: 10, a: 'right', c: GRAY }); txt(g, yl, PX + 14, PY(g) + 36, { s: 10, c: GRAY });
  let n = 0; for (const [f, c, name, dash] of curves) { g.strokeStyle = c; g.lineWidth = 2.2; g.setLineDash(dash ? [5, 4] : []); g.beginPath(); for (let i = 0; i <= 120; i++) { const x = mix(x0, x1, i / 120), q = P(x, f(x)); i ? g.lineTo(...q) : g.moveTo(...q); } g.stroke(); if (name) txt(g, name, X0 + W0 - 4, PY(g) + 46 + n++ * 15, { s: 11, a: 'right', c }); }
  g.setLineDash([]); if (mark) { const [x, y] = P(sat((mark[0] - x0) / (x1 - x0)) * (x1 - x0) + x0, mark[1]); g.fillStyle = ORANGE; g.beginPath(); g.arc(x, y, 5, 0, 7); g.fill(); g.strokeStyle = ORANGE; g.lineWidth = 1; g.beginPath(); g.moveTo(x, Y0); g.lineTo(x, Y0 - H0); g.stroke(); if (mark[2]) txt(g, mark[2], x + (x > X0 + W0 * .6 ? -9 : 9), max(y - 12, PY(g) + 60), { s: 11, c: ORANGE, a: x > X0 + W0 * .6 ? 'right' : 'left' }); }
  g.restore(); }
// 比較の境界と、左右の名前
function cut(g, x, a, b) { if (x <= .002 || x >= .998) { const s = x >= .998 ? a : b; if (s) pill(g, s, g.w / 2, PY(g) + 4, x >= .998 ? WHITE : ORANGE); return; } const X1 = x * g.w; g.save(); g.fillStyle = 'rgba(255,255,255,.9)'; g.fillRect(X1 - 1, 0, 2, g.h); g.restore(); pill(g, a, X1 - 14, PY(g) + 4, WHITE, 'right'); pill(g, b, X1 + 14, PY(g) + 4, ORANGE, 'left'); }
function pill(g, s, x, y, c = WHITE, a = 'center') { g.save(); g.font = '600 15px "Noto Sans JP","Yu Gothic UI",sans-serif'; const w = g.measureText(s).width + 22, l = a === 'center' ? x - w / 2 : a === 'right' ? x - w : x; g.fillStyle = 'rgba(10,12,16,.74)'; g.beginPath(); g.roundRect(l, y - 15, w, 30, 15); g.fill(); g.restore(); txt(g, s, l + 11, y + 1, { s: 15, b: 1, c }); }
// 画面の物を指す輪と引き出し線。at は武将から見た位置
function point(g, at, s, dx = 90, dy = -50, r = 16, k = 1) { const p = K.project(...pt(...at)); if (!p || p.on === false || k <= 0) return; const x = p.x + dx, y = p.y + dy, d = Math.hypot(dx, dy); g.save(); g.globalAlpha = sat(k); g.strokeStyle = ORANGE; g.lineWidth = 2; g.beginPath(); g.arc(p.x, p.y, r, 0, 7); g.stroke(); g.beginPath(); g.moveTo(p.x + dx / d * r, p.y + dy / d * r); g.lineTo(x, y); g.stroke(); g.restore(); if (k > .3) pill(g, s, x, y, ORANGE, dx < 0 ? 'right' : 'left'); }

const D_ = (nh, a) => a * a / (PI * pow(nh * nh * (a * a - 1) + 1, 2) + 1e-6), DEG = PI / 180;
// G-buffer を一画素だけ読む（毎秒6回まで）
const PR = { t: -9, v: null, x: 0, y: 0 };
function probe(x, y, now, g) {
  if (now - PR.t < .16 && PR.v) return PR.v; PR.t = now; const e = K.g.eng, b = e.b, gl = e.r.getContext(), f = e.r.properties.get(b.gb)?.__webglFramebuffer; if (!f) return PR.v;
  const o = gl.getParameter(gl.READ_FRAMEBUFFER_BINDING), rb = gl.getParameter(gl.PIXEL_PACK_BUFFER_BINDING), X1 = floor(sat(x / g.w) * (b.w - 1)), Y1 = floor(sat(1 - y / g.h) * (b.h - 1)), q = new Float32Array(4), c = new Uint8Array(4), t = new Float32Array(4);
  gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null); gl.bindFramebuffer(gl.READ_FRAMEBUFFER, f); gl.readBuffer(gl.COLOR_ATTACHMENT1); gl.readPixels(X1, Y1, 1, 1, gl.RGBA, gl.FLOAT, q); gl.readBuffer(gl.COLOR_ATTACHMENT0); gl.readPixels(X1, Y1, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, c); gl.readBuffer(gl.COLOR_ATTACHMENT2); gl.readPixels(X1, Y1, 1, 1, gl.RGBA, gl.FLOAT, t); gl.readBuffer(gl.COLOR_ATTACHMENT0); gl.bindFramebuffer(gl.READ_FRAMEBUFFER, o); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, rb);
  return PR.v = { raw: q[3], cls: floor(q[3] * .5), ro: q[3] - 2 * floor(q[3] * .5), me: c[3] / 255, tr: t[2] }; }

const CLSN = ['0 標準', '1 葉', '2 肌', '3 漆', '4 絹と布'], CLSC = ['#7d838a', '#58c878', '#ff9a8a', '#e23b2e', '#6f8cff'];
let ND = 0, ST = 0; // 図が使う途中の値
const STEP = ['粘土：Lambert だけ', '＋ 素材の色と metal', '＋ GGX の鏡面反射と環境光', '＋ 漆の透明層', '＋ 肌の回り込みと二重の艶', '＋ sheen と透過', '＋ 影と AO', '＋ 霧と背景'];

const V = ['v3'], VL = ['v3', 'v3lock'], VB = ['v3', 'v3b'];
const BASE = { play: true, rate: 1 };
// 同じ構図を続けて使う章のカメラ
const H0 = { yaw: 30, D: 3.0, h: 2.22, up: 2.12, side: -.28, fov: 30 };

const chapters = [
  // ───────── 3-0 ─────────
  { id: '3-0', title: '粘土から、一項ずつ', lead: '一枚の画を、式の項へほどいて組み直す',
    question: 'この一枚の画は、いくつの項の足し算でできているか。', answer: '粘土の Lambert に7段。すべて全画面1回のライティングパスの中で足している。',
    scene: { t: 9.2, at: 'lead:ishida', cam: [14, 4, 6], look: [0, 3.6, 0], fov: 30, ...BASE },
    beats: [
      { lead: 'この武将を、いったん粘土まで戻す', text: 'いまの完成画。この章では LIGHT_FS の項を全部止め、G-buffer の法線と太陽だけの状態から、一段ずつ戻していく。', sec: 7, variant: VL, draw: 'v3stage', anim: A({ yaw: 38, D: 3.5, h: 2.2, up: 2.15, side: -.2 }, { yaw: 30, D: 3.15, h: 2.22, up: 2.12, side: -.25 }, (k) => { ND = 1; ST = 7 - 7 * sm((k - .45) / .45); }) },
      { lead: 'まず、素材に固有の色を返す', text: 'albedo と metal を戻す。金属は拡散反射を持たず dif = alb·(1−metal) になるので、艶を足すまで金具は黒く沈む。', sec: 6.5, variant: VL, draw: 'v3stage', anim: A({ yaw: 30, D: 3.15, h: 2.22, up: 2.12, side: -.25 }, { yaw: 24, D: 2.8, h: 2.22, up: 2.12, side: -.25 }, (k) => { ND = 1; ST = sm((k - .12) / .5); }) },
      { lead: '艶を足すと、金属が金属になる', text: '太陽の GGX 鏡面反射と、空・地平・地面の映り込み。黒かった金具が、周りを映して初めて金色に見える。', sec: 6.5, variant: VL, draw: 'v3stage', anim: A({ yaw: 24, D: 2.8, h: 2.22, up: 2.12, side: -.25 }, { yaw: 16, D: 2.6, h: 2.2, up: 2.08, side: -.25 }, (k) => { ND = 1; ST = 1 + sm((k - .12) / .5); }) },
      { lead: '漆に、磨いた透明な層を重ねる', text: 'シェーディングモデル3の画素だけ、α=0.030 の鋭い GGX をもう一枚。札と胸板に、細い光の筋が立つ。', sec: 6.5, variant: VL, draw: 'v3stage', anim: A({ yaw: 16, D: 2.6, h: 2.2, up: 2.08, side: -.25 }, { yaw: 34, D: 2.1, h: 2.15, up: 2.0, side: -.15 }, (k) => { ND = 1; ST = 2 + sm((k - .12) / .5); }) },
      { lead: '肌は、光が少し奥まで回り込む', text: 'モデル2の画素では、拡散の回り込みを RGB 別の幅にし、鏡面を二重にする。頬の明暗の境が赤くやわらぐ。', sec: 6.5, variant: VL, draw: 'v3stage', anim: A({ yaw: 34, D: 2.1, h: 2.15, up: 2.0, side: -.15 }, { yaw: 34, D: 1.25, h: 2.38, up: 2.36, side: -.10 }, (k) => { ND = 1; ST = 3 + sm((k - .22) / .5); }) },
      { lead: '布の毛羽と、透ける光を足す', text: 'モデル4の輪郭に sheen、薄い物には逆光の透過。差は小さいが、布が塗り板に見えなくなるのはこの段。', sec: 6, variant: VL, draw: 'v3stage', anim: A({ yaw: 34, D: 1.25, h: 2.38, up: 2.36, side: -.10 }, { yaw: 44, D: 1.9, h: 2.3, up: 2.2, side: -.20 }, (k) => { ND = 1; ST = 4 + sm((k - .12) / .5); }) },
      { lead: '影が入って、部品が重なって見える', text: 'PCSS の影、コンタクトシャドウ、AO。兜の庇の下や袖の裏が沈み、部品どうしの前後が決まる。', sec: 6.5, variant: VL, draw: 'v3stage', anim: A({ yaw: 44, D: 1.9, h: 2.3, up: 2.2, side: -.20 }, { yaw: 36, D: 2.7, h: 2.2, up: 2.1, side: -.25 }, (k) => { ND = 1; ST = 5 + sm((k - .12) / .5); }) },
      { lead: '最後に、霧と戦場を戻す', text: '体積霧を透過率で合成し、隠していた背景を出す。ここまでの全部が、G-buffer を読む全画面1回のパスに入っている。', sec: 8, variant: VL, draw: 'v3stage', anim: A({ yaw: 36, D: 2.7, h: 2.2, up: 2.1, side: -.25 }, { yaw: 40, D: 4.2, h: 2.3, up: 2.2, side: -.35 }, (k) => { ND = 1; ST = 6 + sm((k - .08) / .5); }) },
    ],
    numbers: [['足す段', '7', 'この巻の分け方。engine.js LIGHT_FS の項をまとめたもの'], ['ライティングのパス', '全画面 1 回', 'engine.js Engine.shade()'], ['G-buffer', '3 枚＋深度 32F', 'engine.js makeGB()'], ['鏡面の上限', 'D·G ≤ 30（透明層は 90）', 'engine.js LIGHT_FS']],
    code: { file: 'engine.js', title: 'この章で止めている項（要約）', text: `c=dif/PI*uSunCol*sh*wrap*su;                        // 拡散\nc+=min(D*G,30.)*F*uSunCol*sh*max(nl,0.)*su*(…);     // GGX\nif(coat>0.){ … c+=min(D2*G,90.)*Fh*… ; c*=1.-fc; }  // 漆\nif(silk){ … c+=sheen*(…); }                         // sheen\nc+=dif*tr*uSunCol*sh*(…);                           // 透過\nc+=dif*am*aoc;                                      // 環境の拡散\nc+=env*eb*mix(ao*ao,1.,…)*(1.-ro*.75);              // 映り込み\nc=c*v.a+v.rgb;                                      // 霧` },
    refs: [],
    limits: '段の順番は見せるためのもので、シェーダーの中の順番とは違う。粘土の段は albedo を 0.25 に固定し、背景は表示のために消している。露出は、段ごとの明るさの差が見えるように完成画の値で止めてある。' },

  // ───────── 3-1 ─────────
  { id: '3-1', title: 'GGX と、式で作る環境光', lead: '鉄と布と土を、一つの式で描き分ける',
    question: '鉄も布も土も、一つの式で描き分けられるか。', answer: 'roughness と metal の2値を GGX+Schlick に渡す。映り込みは LUT も cubemap も使わず、空と地面の式で近似する。',
    scene: { t: 9.2, at: 'lead:ishida', cam: [14, 4, 6], look: [0, 3.6, 0], fov: 30, ...BASE },
    beats: [
      { lead: '艶が無いと、鉄も布も同じに見える', text: '境界の右は鏡面反射と環境光の映り込みを止めた画。形も色も同じなのに、何で出来ているかが分からなくなる。', sec: 8, variant: V, draw: 'v3cut', anim: A({ yaw: 34, D: 2.7, h: 2.2, up: 2.1 }, { yaw: 24, D: 2.5, h: 2.2, up: 2.08 }, (k) => { off('spec'); X.v.value.z = mix(1, .30, sm(k * 1.5)) + .25 * sm((k - .66) * 3); CUT = ['完成画', '鏡面反射と映り込みを切る']; }) },
      { lead: '左から右へ、表面を荒らしていく', text: '同じ日差しの中に置いた球。roughness 0.05〜0.95 を α=roughness² で GGX の法線分布に入れる。荒いほどハイライトは広く、暗くなる。', sec: 9, variant: V, draw: 'v3chart', anim: W([[10.7, -1.6, 4.1], [5.2, -.62, 4.42], 28], [[10.7, .5, 4.2], [5.2, -.55, 4.42], 28], (k) => { ND = k; ROW = 0; }) },
      { lead: '下の段は、同じ球を金属にしたもの', text: 'metal では F0 が 0.04 から albedo の色に変わり、拡散は消える。球に見えている空・地平・地面が、この作品の環境光そのもの。', sec: 9, variant: V, draw: 'v3chart', anim: W([[10.7, .5, 4.2], [5.2, -.55, 4.42], 28], [[8.9, -.9, 4.1], [5.2, -.50, 4.26], 28], (k) => { ND = 1 - k; ROW = 1; }) },
      { lead: '武将まるごと、鏡にしてみる', text: '被写体の roughness と metal だけを上書きする。0.9 から 0.05 へ磨いていくと、曇った鉄が鏡に変わる。自動の一往復のあと、ツマミを動かしてみてください。', sec: 11, variant: V, knobs: ['v3ro', 'v3me'], draw: 'v3ggx', anim: A({ yaw: 34, D: 2.9, h: 2.15, up: 2.05 }, { yaw: 8, D: 2.6, h: 2.2, up: 2.08 }, (k) => { const q = X.rm.value; q.z = sm(k * 9); q.w = sm(k * 6); if (!KN) { q.x = k < .62 ? mix(.9, .05, sm((k - .1) / .5)) : mix(.05, .40, sm((k - .66) / .3)); q.y = .985; } }) },
      { lead: '映っているのは、空と地面の式', text: '反射の向きで、空の LUT・地平の帯・日の当たる地面を混ぜ、荒いほど境をぼかす。隣の兵や馬は映らない。', sec: 7, variant: V, draw: 'v3env', anim: A({ yaw: 8, D: 2.6, h: 2.2, up: 2.08 }, { yaw: 20, D: 1.25, h: 2.55, up: 2.42 }, (k) => { X.rm.value.set(.06, .985, 1, 1); }) },
      { lead: '元の値に戻すと、素材に分かれる', text: '画素ごとの roughness と metal に戻した完成画。値の差だけで、錆びた兜・金具・布・肌が別の物に見える。', sec: 6, variant: V, anim: A({ yaw: 20, D: 1.25, h: 2.55, up: 2.42 }, { yaw: 32, D: 3.0, h: 2.25, up: 2.12 }, (k) => { const s = 1 - sm(k * 2.2); X.rm.value.set(.06, .985 * s, s, s); }) },
    ],
    numbers: [['分布 D', 'GGX、α = roughness²', 'engine.js LIGHT_FS al=ro*ro'], ['遮蔽 G', 'Schlick 近似の Smith、k = α/2', 'engine.js LIGHT_FS k=al*.5'], ['F0', '非金属 0.04、水 0.02', 'engine.js LIGHT_FS'], ['roughness の下限', '0.04', 'engine.js LIGHT_FS'], ['環境の拡散', '空の LUT を 4 方向だけ引く', 'engine.js skyAmb()']],
    code: { file: 'engine.js', title: 'GGX+Schlick と、粗さを入れた環境の Fresnel', text: `float al=ro*ro,nh=sat(dot(N,H)),\n D=al*al/(PI*pow(nh*nh*(al*al-1.)+1.,2.)+1e-6),\n k=al*.5,\n G=1./(4.*(nv*(1.-k)+k)*(max(nl,0.)*(1.-k)+k)+1e-4);\nvec3 F=F0+(1.-F0)*pow(1.-sat(dot(H,V)),5.);\n…\nvec3 eb=F0+(max(vec3(1.-ro),F0)-F0)*pow(1.-nv,5.);\nc+=env*eb*mix(ao*ao,1.,water?.8:0.)*(1.-ro*.75);` },
    refs: [
      { title: 'Real Shading in Unreal Engine 4', who: 'Brian Karis（Epic Games）', where: 'SIGGRAPH 2013 Physically Based Shading コース', url: 'https://neil3d.github.io/reading/assets/slides/s2013_pbs_epic_slides.pdf', same: 'GGX＋Schlick 近似の可視項＋Schlick の Fresnel、α=roughness²', diff: '可視項の k は α/2（点光源向けの粗さの付け替えはしない）。split-sum も環境マップも LUT も無い', ok: true },
      { title: 'Adopting a physically based shading model', who: 'Sébastien Lagarde', where: '個人ブログ (2011)', url: 'https://seblagarde.wordpress.com/2011/08/17/hello-world/', same: '環境の鏡面に使う F0+(max(1−rough, F0)−F0)(1−N·V)^5', diff: 'さらに (1−0.75·rough) と ao² を掛ける', ok: true },
    ],
    limits: '環境光は積分していない。空を4方向だけ引いた平均と、映り込みの向き1本の色で代用し、(1−0.75·roughness) は見た目で決めた係数。多重散乱の補償が無いので、荒い金属は本来より暗い。周りの兵や陣幕は映らず、SSR も無い。' },

  // ───────── 3-2 ─────────
  { id: '3-2', title: 'シェーディングモデル番号を roughness に詰める', lead: 'G-buffer を増やさずに、素材の種類を送る',
    question: 'G-buffer を1枚も増やさずに、「これは肌」「これは漆」をどう伝えるか。', answer: 'roughness は 0〜0.99 しか使わない。そこへ 2×番号 を足して同じチャンネルで送り、受け側で割って戻す。',
    scene: { t: 9.2, at: 'lead:ishida', cam: [14, 4, 6], look: [0, 3.6, 0], fov: 30, ...BASE },
    beats: [
      { lead: '一人の中に、4種類の光り方がある', text: '顔、漆の札、組紐、鉄と金。どれも同じ G-buffer に入り、同じライティングパスが読む。種類が分からなければ描き分けられない。', sec: 7, variant: V, draw: 'v3four', anim: A({ yaw: 40, D: 2.6, h: 2.2, up: 2.05 }, { yaw: 28, D: 2.2, h: 2.2, up: 2.05 }, (k) => { ND = k; }) },
      { lead: '画素ごとの番号に、色を付ける', text: 'ライティング側が受け取った番号の表示。番号3の漆には透明層、2の肌には回り込み、4の絹と布には sheen が掛かる。', sec: 9, variant: V, draw: 'v3cls', show: { pass: 'v3cls', split: .5, label: ['完成画', 'シェーディングモデル番号'] }, anim: A({ yaw: 28, D: 2.2, h: 2.2, up: 2.05 }, { yaw: 14, D: 2.4, h: 2.15, up: 2.0 }) },
      { lead: '一画素を拾うと、番号と粗さが入っている', text: '橙の点の G-buffer を実際に読み出した値。整数を2で割った商が番号、残りが roughness。1つの half float に2つの情報が入る。', sec: 12, variant: V, draw: 'v3probe', anim: A({ yaw: 14, D: 2.4, h: 2.15, up: 2.0 }, { yaw: 30, D: 2.2, h: 2.2, up: 2.08 }, (k) => { ND = k; }) },
      { lead: '引き換えに、粗さの刻みは少し荒くなる', text: 'half float は値が大きいほど刻みが広い。番号4（8〜8.99）では 1/128。8ビットで持った場合の、およそ半分の細かさになる。', sec: 8, variant: V, draw: 'v3prec', anim: A({ yaw: 30, D: 2.2, h: 2.2, up: 2.08 }, { yaw: 40, D: 2.9, h: 2.25, up: 2.12 }, (k) => { ND = k; }) },
    ],
    numbers: [['番号', '1 葉・2 肌・3 漆・4 絹と布（0 は標準）', 'engine.js LIGHT_FS'], ['詰め方', 'min(roughness, 0.99) + 2×番号', 'troops.js TROOP_FS の最終行'], ['葉の値', '2.82（番号1、roughness 0.82）', 'trees.js'], ['格納', 'RGBA16F の a（法線と同じ1枚）', 'engine.js makeGB()'], ['番号4の刻み', '1/128', 'half float の 8〜16 の刻み']],
    code: { file: 'troops.js / engine.js', title: '詰める側と、戻す側', text: `// troops.js\ngbuf(c,n,min(ro,.99)+2.*cls,me,tr,0.);\n\n// engine.js LIGHT_FS\nint cls=int(b.w*.5);\nbool leaf=cls==1,skin=cls==2,uru=cls==3,silk=cls==4;\nfloat ro=max(b.w-2.*float(cls),.04),me=a.a,tr=e.z,…;\nbool water=me>.99&&cls==0; if(water)me=0.;\nfloat coat=uru?tr:0.; if(uru) tr=0.;` },
    refs: [],
    limits: 'このチャンネルは補間してはいけない（G-buffer は全部 NEAREST）。1画素に番号は1つなので、布と漆の境目は混ざらず、どちらかになる。透過のチャンネルは漆では透明層の強さとして使い回し、水は metal>0.99 で見分ける。番号2〜4 は寄り専用の段だけが書き、離れた兵は全部 0 番で描く。' },

  // ───────── 3-3 ─────────
  { id: '3-3', title: '漆：clear coat 風の二枚目の GGX', lead: '色の層の上に、磨いた透明な層を一枚',
    question: '黒や朱の漆が、プラスチックに見えないようにするには。', answer: '粗い下地の GGX の上に、α=0.030 の鋭い GGX を重ね、透明層が跳ね返した分だけ下地を暗くする。',
    scene: { t: 9.2, at: 'lead:ishida', cam: [14, 4, 6], look: [0, 3.6, 0], fov: 30, ...BASE },
    beats: [
      { lead: '朱塗りの具足に、朝日が走る', text: '被写体を井伊直政の具足に替えた。日差しを回すと、板の縁に沿って細いハイライトが動く。漆らしさは、この鋭さで決まる。', sec: 8, variant: V, anim: A({ yaw: 36, D: 2.6, h: 2.2, up: 2.0 }, { yaw: 26, D: 2.2, h: 2.15, up: 2.0 }, (k) => { sun = [mix(-55, 25, k), 24]; }) },
      { lead: '透明層を外すと、樹脂の玩具になる', text: '右は透明層だけを切った画。下地の roughness は 0.44〜0.6 ほどで、広くて鈍い艶しか出ない。形も色も光も同じ。', sec: 10, variant: V, draw: 'v3cut', anim: A({ yaw: 26, D: 2.2, h: 2.15, up: 2.0 }, { yaw: 16, D: 1.7, h: 2.05, up: 1.9 }, (k) => { sun = [mix(25, -30, k), 24]; off('coat'); X.v.value.z = mix(1, .22, sm(k * 1.7)) + .33 * sm((k - .62) * 3); CUT = ['透明層あり', '透明層なし']; }) },
      { lead: '広い艶と、針のような艶の二枚重ね', text: '下地と透明層の法線分布。透明層の山は roughness 0.5 の下地の約70倍で、幅は数度しかない。鈍い艶の中に、鋭い芯が立つ。', sec: 9, variant: V, draw: 'v3coat', anim: A({ yaw: 16, D: 1.7, h: 2.05, up: 1.9 }, { yaw: 24, D: 1.6, h: 2.0, up: 1.86 }, (k) => { sun = [mix(-30, 5, k), 24]; }) },
      { lead: '層の鋭さを、鈍くしていく', text: '透明層の α を 0.030 から 0.30 へ。磨いた漆が半艶の塗装へ変わる。往復のあとはツマミで試せる。', sec: 10, variant: V, knobs: ['v3coat'], draw: 'v3coat', anim: A({ yaw: 24, D: 1.6, h: 2.0, up: 1.86 }, { yaw: 34, D: 1.8, h: 2.1, up: 1.95 }, (k) => { sun = [mix(5, 20, k), 24]; if (!KN) X.ct.value.x = .030 * pow(10, sin(sat(k * 1.1) * PI)); }) },
      { lead: '縁へ行くほど、空が強く映る', text: '透明層の Fresnel。正面は 4.5%、かすめる角度では 100% に近づき、その分だけ下地の直接光を引く。埃と擦れの所は層を弱めてある。', sec: 8, variant: V, draw: 'v3fres', anim: A({ yaw: 34, D: 1.8, h: 2.1, up: 1.95 }, { yaw: 62, D: 1.7, h: 2.35, up: 2.0 }, (k) => { sun = [20, 24]; ND = k; }) },
      { lead: '塗りと埃と金具が、一領にまとまる', text: '日差しを元の向きへ戻した完成画。透明層は埃と擦れの所で弱く、磨かれた板の中央で強い。', sec: 5, variant: V, anim: A({ yaw: 62, D: 1.7, h: 2.35, up: 2.0 }, { yaw: 40, D: 3.2, h: 2.25, up: 2.1 }, (k) => { sun = [20 * (1 - sm(k)), mix(24, 25.5, k)]; }) },
    ],
    numbers: [['透明層の α', '0.030', 'engine.js LIGHT_FS a2=.030'], ['透明層の F0', '0.045', 'engine.js LIGHT_FS Fh'], ['ハイライトの上限', 'D·G ≤ 90（下地は 30）', 'engine.js LIGHT_FS'], ['下地の roughness', '漆の板 0.44＋（木目 0.14・擦れ 0.14）', 'troops.js gl<1.45'], ['映り込みの粗さ', '0.12 で空と地面を引く', 'engine.js envAt(R,.12)']],
    code: { file: 'engine.js', title: '漆の透明層', text: `if(coat>0.){\n  float a2=.030, D2=a2*a2/(PI*pow(nh*nh*(a2*a2-1.)+1.,2.)+1e-6);\n  float Fh=.045+.955*pow(1.-sat(dot(H,V)),5.);\n  c+=min(D2*G,90.)*Fh*uSunCol*sh*max(nl,0.)*su*coat;\n  fc=vec3((.045+.955*pow(1.-nv,5.))*coat); c*=1.-fc; }\n…\nif(coat>0.) c+=envAt(R,.12)*fc*mix(ao,1.,.25);` },
    refs: [{ title: 'Physically Based Rendering in Filament', who: 'Romain Guy, Mathias Agopian（Google）', where: 'Filament 公式ドキュメント', url: 'https://google.github.io/filament/main/filament.html', same: 'GGX の鋭い2枚目のローブと固定の F0、下地を (1−Fc) 倍してから足す二層の近似', diff: '可視項は Kelemen ではなく、下地の粗さで計算した Smith の値を使い回す。層の下で F0 を変える補正は無い', ok: true }],
    limits: '(1−Fc) は太陽の直接光にだけ掛かり、環境の拡散と下地の映り込みには掛けていない。だから縁では少しエネルギーが増える。層の厚みによる吸収（深い朱が濃く見える効果）も無い。透明層の法線は下地と同じで、下地だけ荒れた塗りは表せない。' },

  // ───────── 3-4 ─────────
  { id: '3-4', title: '肌', lead: '明暗の境だけ、赤く、やわらかく',
    question: '拡散プロファイルの畳み込みをせずに、肌らしさをどこまで出せるか。', answer: '回り込みの幅を RGB で変え、影の縁を赤くし、艶を二枚にする。1画素の中だけで終わる計算で、追加のパスは要らない。',
    scene: { t: 9.2, at: 'lead:ishida', cam: [14, 4, 6], look: [0, 3.6, 0], fov: 30, ...BASE },
    beats: [
      { lead: '斜めの日差しで見る、武将の顔', text: '頬から顎へ、光がゆっくり落ちていく。まず、肌専用の計算が入った完成画。', sec: 6, variant: V, anim: A({ yaw: 40, D: 1.5, h: 2.38, up: 2.36, fov: 26 }, { yaw: 30, D: 1.15, h: 2.38, up: 2.37, fov: 26 }, (k) => { sun = [-70, 22]; }) },
      { lead: '布と同じ計算だと、石膏の顔になる', text: '右は肌の計算を切り、標準の Lambert と GGX で描いた画。明暗の境が灰色で硬く、艶も一様になる。', sec: 10, variant: V, draw: 'v3cut', anim: A({ yaw: 30, D: 1.15, h: 2.38, up: 2.37, fov: 26 }, { yaw: 20, D: 1.05, h: 2.38, up: 2.37, fov: 26 }, (k) => { sun = [mix(-70, -60, k), 22]; off('skin'); X.v.value.z = mix(.85, .36, sm(k * 1.6)) + .22 * sm((k - .62) * 3); CUT = ['肌の計算あり', '標準の計算']; }) },
      { lead: '赤い光ほど、遠くまで回り込む', text: '光が斜めになる所での明るさ。赤・緑・青で回り込みの幅を 0.27・0.14・0.09 と変える。黒い破線の Lambert より、境の手前が赤く持ち上がる。', sec: 10, variant: V, knobs: ['v3wrap'], draw: 'v3skin', anim: A({ yaw: 20, D: 1.05, h: 2.38, up: 2.37, fov: 26 }, { yaw: 12, D: 1.0, h: 2.38, up: 2.37, fov: 26 }, (k) => { sun = [mix(-60, -78, k), 22]; if (!KN) X.sk.value.x = 1 + 2.5 * sin(sat((k - .25) / .6) * PI); }) },
      { lead: '艶は、ぼんやりした物と鋭い物の二枚', text: '同じ GGX を α と 0.42α の二枚に分け、0.72 と 0.20 で混ぜる。右は一枚だけ。鼻筋と額の照りの芯が変わる。', sec: 9, variant: V, draw: 'v3cut2', anim: A({ yaw: 12, D: 1.0, h: 2.38, up: 2.37, fov: 26 }, { yaw: 4, D: .95, h: 2.40, up: 2.39, fov: 26 }, (k) => { sun = [mix(-78, -25, sm(k)), 26]; ND = floor(k * 4) % 2; X.sk.value.y = ND ? 0 : 1; }) },
      { lead: '光を受けて、顔が生きて見える', text: '肌理の細かな凹凸は 3-6 で扱う。', sec: 5, variant: V, anim: A({ yaw: 4, D: .95, h: 2.40, up: 2.39, fov: 26 }, { yaw: 30, D: 2.2, h: 2.3, up: 2.2, fov: 28 }, (k) => { sun = [mix(-25, 0, sm(k)), 26]; }) },
    ],
    numbers: [['回り込みの幅 (R,G,B)', '0.27, 0.14, 0.09', 'engine.js LIGHT_FS w3'], ['二枚目の α', '一枚目の 0.42 倍', 'engine.js LIGHT_FS a2=al*.42'], ['艶の配分', '0.72 : 0.20、全体に 0.8', 'engine.js LIGHT_FS'], ['影の縁の色', 'pow(影, (0.76, 0.95, 1.0)) を 85%', 'engine.js LIGHT_FS s3']],
    code: { file: 'engine.js', title: '肌（シェーディングモデル2）', text: `vec3 w3=vec3(.27,.14,.09),\n     q=clamp((nl+w3)/(1.+w3),0.,1.);\nfloat s0=nl>-.05?sh:0.;\nvec3 s3=mix(vec3(max(s0,sh)),\n            pow(vec3(max(max(s0,sh),1e-3)),vec3(.76,.95,1.)),.85);\nc=dif/PI*uSunCol*q*q*(1.+w3)*s3*su;\nfloat a2=al*.42, D2=…;\nc+=(min(D*G,30.)*.72+min(D2*G,30.)*.20)*F*.8*uSunCol*sh*max(nl,0.)*su;` },
    refs: [
      { title: 'GPU Gems 第16章 Real-Time Approximations to Subsurface Scattering', who: 'Simon Green（NVIDIA）', where: 'GPU Gems (2004)', url: 'https://developer.nvidia.com/gpugems/gpugems/part-iii-materials/chapter-16-real-time-approximations-subsurface-scattering', same: 'wrap lighting と、明暗の境を赤へ寄せる考え方', diff: '幅そのものを RGB で変え、二乗して (1+w) を掛け直す。影の縁も RGB 別のべき乗で赤くする', ok: true },
      { title: 'Pre-Integrated Skin Shading', who: 'Eric Penner', where: 'SIGGRAPH 2011, Advances in Real-Time Rendering', url: 'https://www.slideshare.net/slideshow/penner-preintegrated-skin-rendering-siggraph-2011-advances-in-realtime-rendering-course/13966747', same: '影の縁に散乱の色を出す、という狙い', diff: 'LUT も曲率も使わないので、鼻や耳だけ強くなることはない', ok: true },
    ],
    limits: 'SSS ではない。にじみは隣の画素へ広がらず、耳を透ける光も無い。さらに、太陽の影は N·L>0 の画素でしか計算していないため、直接光の回り込みは N·L=0 で打ち切られる。幅を広げると、そこに境目が見える（ツマミを上げると確かめられる）。' },

  // ───────── 3-5 ─────────
  { id: '3-5', title: 'sheen と透過、毛の艶', lead: '布の縁と、光を通す物',
    question: '布と葉と毛を、塗った板に見せないためには何が要るか。', answer: '布は輪郭で明るくなる sheen、葉と旗は太陽の方を向いた時だけ明るい透過、毛は流れに沿って傾けた法線で描く。',
    scene: { t: 9.2, at: 'lead:ishida', cam: [14, 4, 6], look: [0, 3.6, 0], fov: 30, ...BASE },
    beats: [
      { lead: '布は、縁が明るい', text: '羽織を着た被写体に替えた。毛羽の立った布は、面を斜めに見るほど白く光る。右は sheen を切った画で、羽織の輪郭が沈む。', sec: 10, variant: V, draw: 'v3cut', anim: A({ yaw: 60, D: 2.3, h: 2.2, up: 2.0 }, { yaw: 46, D: 1.8, h: 2.15, up: 1.95 }, (k) => { sun = [mix(-10, 15, k), 22]; off('sheen'); X.v.value.z = mix(1, .28, sm(k * 1.6)) + .27 * sm((k - .62) * 3); CUT = ['sheen あり', 'sheen なし']; }) },
      { lead: '輪郭に近づくほど、急に立ち上がる', text: 'sheen は (1−N·V) の 2.6 乗。正面では 0、真横で最大。Charlie のような分布関数は持たない、rim の近似。', sec: 8, variant: V, draw: 'v3sheen', anim: A({ yaw: 46, D: 1.8, h: 2.15, up: 1.95 }, { yaw: 70, D: 1.9, h: 2.2, up: 1.98 }, (k) => { sun = [15, 22]; ND = k; }) },
      { lead: '逆光の旗と葉は、光を通す', text: '太陽と向き合う位置へ回り込む。右は透過を切った画。薄い布と葉が、裏から受けた光で明るくなっているのが分かる。', sec: 11, variant: V, draw: 'v3cut', anim: (kit, k) => { off('sheen'); X.v.value.z = mix(1, .30, sm((k - .2) * 2)) + .28 * sm((k - .7) * 3.4); CUT = ['透過あり', '透過なし']; sunCam(k); } },
      { lead: '毛の艶は、流れを横切る帯になる', text: '馬の毛は14枚の殻（高画質）。毛一本ごとに、流れと直交する輪の上で法線を振る。流れに沿った艶は消え、横切る帯だけが残る。', sec: 10, variant: V, draw: 'v3fur', anim: W([[2.4, 1.9, 1.75], [.95, .1, 1.45], 26], [[2.9, .8, 1.75], [1.05, .05, 1.5], 24], (k) => { sun = [mix(-40, 30, k), 26]; }) },
      { lead: '布・葉・毛。差は小さく、数が効く', text: 'sheen・透過・毛の法線。どれも数行の項で、追加のパスもテクスチャも使っていない。', sec: 6, variant: V, anim: A({ yaw: 40, D: 3.0, h: 2.1, up: 1.9 }, { yaw: 30, D: 5.2, h: 2.5, up: 2.2 }, () => { sun = null; }) },
    ],
    numbers: [['sheen の指数', '2.6', 'engine.js LIGHT_FS silk'], ['sheen の強さ', '(1.6·拡散色 + 0.012)·0.32', 'engine.js LIGHT_FS'], ['葉の透過', '0.55、前方の指数 4', 'trees.js / engine.js'], ['旗の透過', '0.72、前方の指数 5', 'troops.js / engine.js'], ['毛並みの殻', '軽量8・高14・最高18・極26', 'main.js setQuality()'], ['毛並みを出す馬', '1・3・5・8 頭まで', 'main.js setQuality()']],
    code: { file: 'engine.js / troops.js', title: 'sheen、透過、毛一本の法線', text: `if(silk){ vec3 sheen=(dif*1.6+.012)*pow(1.-nv,2.6);\n  c+=sheen*(uSunCol*sh*sat(nl*.7+.3)*.32); }\n// 旗と布の透過\nc+=dif*tr*uSunCol*sh*(pow(sat(dot(-V,L)),5.)*.55+.12*sat(-nl))*…;\n\n// troops.js 毛\nvec3 hairN(vec3 n,vec3 t,float r,float w){\n  n=normalize(n-t*dot(n,t)*.92);\n  return normalize(n*cos(r*w)+cross(t,n)*sin(r*w)); }` },
    refs: [
      { title: 'Production Friendly Microfacet Sheen BRDF', who: 'Alejandro Conty Estevez, Christopher Kulla（Sony Pictures Imageworks）', where: 'SIGGRAPH 2017', url: 'https://blog.selfshadow.com/publications/s2017-shading-course/imageworks/s2017_pbs_imageworks_sheen.pdf', same: '浅い角度で布の縁が光る、という狙い', diff: '本作は NDF を持たない rim の近似。下地を縮めないのでエネルギーは保存しない', ok: true },
      { title: 'Approximating Translucency for a Fast, Cheap and Convincing Subsurface-Scattering Look', who: 'Colin Barré-Brisebois, Marc Bouchard（DICE）', where: 'GDC 2011', url: 'https://www.slideshare.net/slideshow/colin-barrebrisebois-gdc-2011-approximating-translucency-for-a-fast-cheap-and-convincing-subsurfacescattering-look-7170855/7170855', same: '(−V·L) のべき乗に裏面の項を足す透過の形', diff: '光の向きを法線でずらさず、厚みのマップも無い。材質ごとの定数を G-buffer の1チャンネルで渡す', ok: true },
      { title: 'Samurai Shading in Ghost of Tsushima', who: 'Jasmin Patry（Sucker Punch Productions）', where: 'SIGGRAPH 2020', url: 'https://blog.selfshadow.com/publications/s2020-shading-course/patry/slides', same: '遅延描画の中で布の毛羽を単純化して持つ点', diff: '本作の布は rim の経験式で、異方性・散乱層・曲率の LUT を持たない', ok: true },
    ],
    limits: 'sheen はエネルギーを足すだけで、下地を弱めていない。透過は厚みを知らず、表裏の区別は法線の向きだけで決まる。葉の影は、影を落とす物までの距離で明るさを戻している。毛は Marschner 系の R・TT・TRT ではなく、法線を振った GGX で艶の帯を真似ている。' },

  // ───────── 3-6 ─────────
  { id: '3-6', title: 'UV を使わない手続きバンプ', lead: '高さの式だけで、表面に凹凸を彫る',
    question: '接線空間も法線マップも無しに、編み目や鋲の凹凸を付けられるか。', answer: '高さを m で計算し、その画面微分から面の勾配を作って法線を傾ける。接線も、法線のテクスチャも要らない。',
    scene: { t: 9.2, at: 'lead:ishida', cam: [14, 4, 6], look: [0, 3.6, 0], fov: 30, ...BASE },
    beats: [
      { lead: '編んだ鎖も紐も、形ではなく計算', text: '札と威糸の並びまでは三角形で作り、鎖の輪・紐の撚り・漆の刷毛目はシェーダーが描く。法線マップは一枚も無い。', sec: 7, variant: VB, draw: 'v3pt6', anim: A({ yaw: 40, D: 1.6, h: 2.05, up: 1.85, fov: 26 }, { yaw: 30, D: 1.05, h: 1.95, up: 1.78, fov: 26 }, (k) => { sun = [-40, 24]; ND = k; }) },
      { lead: '凹凸を切ると、のっぺりした筒になる', text: '高さの倍率を 0 にした画。色の模様は残っているのに、光に反応しないので描いた絵に見える。', sec: 9, variant: VB, knobs: ['v3bump'], draw: 'v3bumpv', anim: A({ yaw: 30, D: 1.05, h: 1.95, up: 1.78, fov: 26 }, { yaw: 24, D: .95, h: 1.92, up: 1.76, fov: 26 }, (k) => { sun = [mix(-40, -20, k), 24]; if (!KN) X.b.value.x = k < .5 ? 1 - sm((k - .08) / .18) : sm((k - .62) / .2); }) },
      { lead: 'もとは、画素ごとの高さだけ', text: 'シェーダーが計算した高さ。明るいほど高い。札の山は 1.3mm、組紐の撚りは 0.5mm を実寸の m で書いてある。', sec: 9, variant: VB, draw: 'v3hleg', anim: A({ yaw: 24, D: .95, h: 1.92, up: 1.76, fov: 26 }, { yaw: 34, D: 1.0, h: 1.95, up: 1.80, fov: 26 }, (k) => { sun = [-20, 24]; X.b.value.z = k > .06 && k < .92 ? 1 : 0; }) },
      { lead: '隣の画素との差で、法線を傾ける', text: '位置と高さの dFdx・dFdy から面の勾配を求め、法線から引く。倍率を4倍まで上げて、傾きが光に効く様子を見せる。', sec: 10, variant: VB, knobs: ['v3bump'], draw: 'v3bumpv', anim: A({ yaw: 34, D: 1.0, h: 1.95, up: 1.80, fov: 26 }, { yaw: 24, D: 1.1, h: 2.0, up: 1.82, fov: 26 }, (k) => { sun = [mix(-20, -50, k), 24]; if (!KN) X.b.value.x = 1 + 3 * sin(sat((k - .1) / .7) * PI); }) },
      { lead: '鎖の一輪まで、光が当たる', text: '倍率 1 の完成画へ戻る。離れるとこの凹凸は消える。その理由が次の章。', sec: 6, variant: VB, anim: A({ yaw: 24, D: 1.1, h: 2.0, up: 1.82, fov: 26 }, { yaw: 34, D: 2.8, h: 2.2, up: 2.1, fov: 30 }, (k) => { sun = [-50 * (1 - sm(k)), 24]; }) },
    ],
    numbers: [['札の山', '1.3 mm', 'troops.js gl<1.35'], ['鎖の輪', '高さ 1.2 mm、間隔 6.6 mm', 'troops.js gl<1.25'], ['組紐の撚り', '0.5 mm', 'troops.js gl<1.15'], ['漆の刷毛目', '±0.16 mm の正弦を2つ', 'troops.js gl<1.45'], ['つぶれた画素の判定', '|det| < 1e-13 なら元の法線', 'troops.js bumpN()']],
    code: { file: 'troops.js', title: '高さから法線へ', text: `vec3 bumpN(vec3 n,float h){\n  vec3 a=dFdx(vwp),b=dFdy(vwp),r1=cross(b,n),r2=cross(n,a);\n  float d=dot(a,r1);\n  if(abs(d)<1e-13) return n;\n  return normalize(abs(d)*n-sign(d)*(dFdx(h)*r1+dFdy(h)*r2)); }\n\n// 札一枚の山と、細かなざらつき（m）\nn=bumpN(n,(fl*.0013+f1*.00003)*fd); cls=3.;` },
    refs: [{ title: 'Bump Mapping Unparametrized Surfaces on the GPU', who: 'Morten S. Mikkelsen', where: 'Journal of Graphics, GPU, and Game Tools 15(1)、2010', url: 'https://www.slideshare.net/hodgman/bump-mapping-unparametrized-surfaces-on-the-gpu', same: '位置と高さの画面微分から法線を傾ける式。接空間が要らない', diff: '画素のフットプリントで高さの振幅を減衰させる。頂点で動く兵には、動いた後の世界座標の微分を使う', ok: true }],
    limits: 'dFdx は 2×2 画素の塊で同じ値になるので、凹凸は画面の半分の解像度になり、近づいた時に階段が見えることがある。座標はカメラからの相対（vwp）で渡し、戦場の端でも桁が落ちないようにしている。微分がつぶれた画素で元の法線を返さないと、NaN の黒い点が出る。高さの数値は等身大の値で、画面の兵は既定で1.6倍に描いている。' },

  // ───────── 3-7 ─────────
  { id: '3-7', title: 'フットプリントで細部を減衰させる', lead: '見えないほど細かい模様は、描かずに消す',
    question: '鎖の輪が1画素より小さくなったら、何を描けばいいか。', answer: '1画素が覆う長さ（m）を測り、模様の細かさに近づいたら重みを 0 へ下げて、平均の色だけを残す。',
    scene: { t: 9.2, at: 'lead:ishida', cam: [14, 4, 6], look: [0, 3.6, 0], fov: 30, ...BASE },
    beats: [
      { lead: '減衰あり・なしを、交互に見比べる', text: '丸の中は拡大。減衰を止めると、1画素より細かい輪や撚りの法線が、画素ごとにばらばらの向きになる。この距離の止まった画では、差は小さい。', sec: 11, variant: VB, show: { pass: 'v3loupe' }, draw: 'v3off', anim: A({ yaw: 36, D: 6.0, h: 2.3, up: 1.95, fov: 26 }, { yaw: 24, D: 5.2, h: 2.25, up: 1.95, fov: 26 }, (k) => { sun = [mix(-40, -10, k), 24]; ND = floor(k * 4) % 2; X.b.value.y = globalThis.__b3 ?? (ND ? 0 : 1); }) },
      { lead: '近づくほど、細部の重みが上がる', text: '橙が「細部を描く」、灰が「平均で済ます」。1画素の長さを dFdx・dFdy で測り、鎖・紐・札・漆・金具がそれぞれの寸法で切り替わる。', sec: 13, variant: VB, draw: 'v3foot', anim: A({ yaw: 24, D: 5.2, h: 2.25, up: 1.95, fov: 26 }, { yaw: 30, D: .75, h: 1.95, up: 1.80, fov: 26 }, (k) => { sun = [-10, 24]; X.b.value.z = k > .04 ? 2 : 0; }) },
      { lead: '重みが 1 の所で、細部が全部見える', text: '同じ位置の完成画。紐の撚りと鎖の輪が、画素より十分大きい。', sec: 7, variant: VB, draw: 'v3foot', anim: A({ yaw: 30, D: .75, h: 1.95, up: 1.80, fov: 26 }, { yaw: 38, D: .85, h: 2.0, up: 1.84, fov: 26 }, (k) => { sun = [mix(-10, -35, k), 24]; }) },
      { lead: '離れると、静かに平らへ戻る', text: '重みはなめらかに下がり、切り替わる線は見えない。消した凹凸の分だけ艶を荒らす処理はしておらず、遠くの漆は実物より滑らかに光る。', sec: 9, variant: VB, draw: 'v3foot', anim: A({ yaw: 38, D: .85, h: 2.0, up: 1.84, fov: 26 }, { yaw: 30, D: 5.0, h: 2.4, up: 2.1, fov: 28 }, (k) => { sun = [-35 * (1 - sm(k)), 24]; }) },
    ],
    numbers: [['組紐', '0.26〜1.96 mm/画素で 1→0', 'troops.js 1.-sat(px/.0017-.15)'], ['鎖', '0.30〜3.3 mm/画素', 'troops.js 1.-sat(px/.0030-.1)'], ['札', '0.36〜4.0 mm/画素', 'troops.js 1.-sat(px/.0036-.1)'], ['漆の細かな傷', '0〜2.0 mm/画素', 'troops.js 1.-sat(px/.002)'], ['金具', '0〜4.0 mm/画素', 'troops.js 1.-sat(px/.004)']],
    code: { file: 'troops.js', title: '1画素の長さと、鎖の減衰', text: `float px=max(length(dFdx(vwp)),length(dFdy(vwp)));\n…\n// 鎖：輪の間隔 6.6mm\nfloat fd=1.-sat(px/.0030-.1), R=0., H=0.;\n…\nm=mix(.58,R,fd)*(1.-win*.96);   // 色と metal は平均の被覆率 .58 へ\nn=bumpN(n,(H*.0012*(1.-win)+g*.0006)*fd);   // 凹凸は 0 へ` },
    refs: [{ title: 'Specular Showdown in the Wild West', who: 'Stephen Hill', where: 'blog.selfshadow.com (2011)', url: 'https://blog.selfshadow.com/2011/07/22/specular-showdown/', same: '細かな法線が画素より小さくなった時の艶のちらつきを扱う', diff: '法線の散らばりを艶の鋭さへ移す方法（Toksvig、LEAN）を比べた記事。本作は凹凸を平らにするだけで、記事が「逆に艶が鋭く見える」と指摘するやり方に当たる', ok: true }],
    limits: '消した凹凸を roughness に移していない（Toksvig や LEAN に当たる処理が無い）。ちらつきは止まるが、離れた面の艶は実物より鋭くなる。しきい値は模様ごとに手で決めた定数で、斜めから見た面では長い方の微分を使うため、早めにぼける。' },
];

// 肌の散乱のパスがある版の 3-4。石膏から一段ずつ積む
let SK = 0; const SKS = ['石膏：Lambert だけ', '＋ 波長別の回り込み', '拡散だけを分ける', '＋ 拡散プロファイルでぼかす', '＋ 二枚の鏡面反射', '＋ 透過', '＋ 毛穴と、部位の色'];
const skin = (n, k) => { // n 段目まで。k はその段の入り具合
  SK = n; const a = (i) => n > i ? 1 : n === i ? k : 0; if (n < 1) off('skin', 'spec'); else X.w.value.fill(1); X.v.value.z = n < 1 ? 0 : 1; X.sk.value.set(a(1), 1, a(1), 1 - a(4)); hada(a(3), a(5), a(4) > 0 ? 1 : 0, a(6), a(6)); };
if (HADA) { const c = chapters.find((q) => q.id === '3-4'), F = { fov: 18 }, P = (yaw, D, up = 2.36, side = -.05, h = up + .01) => ({ yaw, D, up, h, side, ...F }), S1 = [-62, 24, 1];
  Object.assign(c, { title: '肌：拡散だけを、皮膚の中へ広げる', lead: '石膏の顔に、光の通り道を足していく',
    question: '石膏のような顔を、光が中まで入る肌に見せるには何が要るか。', answer: '拡散反射だけを取り出し、赤ほど遠くへ広がる核で画面上をぼかしてから、鏡面反射・透過・毛穴を重ねる。',
    beats: [
      { lead: '全部入りの肌から、一段ずつ剥がす', text: 'いまの完成画。肌の画素だけに働く計算を順に外し、標準の Lambert だけの状態まで戻してから、組み立て直す。', sec: 7, variant: V, draw: 'v3skn', anim: A(P(34, 1.75, 2.32, -.12), P(28, 1.55, 2.35, -.10), (k) => { sun = S1; if (k < .45) skin(6, 1); else skin(max(0, 6 - floor((k - .45) / .07)), 1); }) },
      { lead: 'Lambert だけの顔は、石膏に見える', text: '同じ頂点、同じ色、同じ日差し。面の向きだけで明るさが決まるので、明暗の境が硬い灰色の線になる。', sec: 6, variant: V, draw: 'v3skn', anim: A(P(28, 1.55, 2.35, -.10), P(24, 1.35, 2.36, -.08), () => { sun = S1; skin(0, 1); }) },
      { lead: '赤い光ほど、影の側へ回り込む', text: 'wrap lighting の幅を RGB で変えた近似。1画素の中だけで済み、境目は赤くなる。ただし光は隣の画素へは広がらない。', sec: 9, variant: V, draw: 'v3sknw', anim: A(P(24, 1.35, 2.36, -.08), P(18, 1.2, 2.36, -.06), (k) => { sun = S1; skin(1, sm((k - .15) / .3)); }) },
      { lead: 'ぼかすのは、拡散の光だけ', text: '鏡面反射と地の色を外し、肌に届いた拡散の光だけを別のバッファへ書く。模様と艶まで一緒にぼかすと、ただのピンぼけになる。', sec: 9, variant: V, draw: 'v3sknE', anim: A(P(18, 1.2, 2.36, -.06), P(14, 1.15, 2.36, -.06), () => { sun = S1; skin(2, 1); }) },
      { lead: '皮膚の中の広がり方で、ぼかす', text: '実寸の mm で決めた核を、画面の二方向へ順に掛ける。赤は広く、青は狭い。幅を3倍まで広げてから、元の値へ戻して見せる。', sec: 12, variant: V, knobs: ['v3hw'], draw: 'v3sknK', anim: A(P(14, 1.15, 2.36, -.06), P(24, 1.05, 2.36, -.05), (k) => { sun = S1; skin(3, sm((k - .06) / .16)); if (!KN) ENG.U.uHada2.value.z = 1 + 2 * sin(sat((k - .35) / .45) * PI); else ENG.U.uHada2.value.z = HW; }) },
      { lead: '艶は、ぼかさずに上から重ねる', text: '皮膚の表面で跳ね返る光は中へ入らない。粗い物と鋭い物の二枚の GGX を、散乱の後に残した鏡面として足す。額と鼻筋に脂の照りが戻る。', sec: 8, variant: V, draw: 'v3skn', anim: A(P(24, 1.05, 2.36, -.05), P(12, 1.0, 2.38, -.05), (k) => { sun = [mix(-62, -40, k), 26, 1]; skin(4, sm((k - .15) / .35)); }) },
      { lead: '逆光では、耳が赤く透ける', text: '太陽を頭の後ろへ回した。肉の厚みを mm で持ち、赤・緑・青を別々の速さで減衰させる。薄い耳と小鼻だけ、赤い光が抜けてくる。', sec: 10, variant: V, draw: 'v3skn', anim: A(P(12, 1.0, 2.38, -.05), P(52, .95, 2.37, .02), (k) => { sun = [mix(-40, -150, sm(k * 2)), 22, 1]; skin(5, k < .45 ? 0 : k < .62 ? sm((k - .45) / .1) : k < .74 ? 1 - sm((k - .66) / .05) : sm((k - .78) / .06)); }) },
      { lead: '毛穴と、部位ごとの色むら', text: '約1.2mm 間隔の毛穴を手続きで彫り、頬・鼻先・耳の血色、目の下、髭の剃り跡を色で付ける。画素より細かくなった毛穴は粗さへ移す。', sec: 9, variant: V, draw: 'v3skn', anim: A(P(52, .95, 2.37, .02), P(20, .72, 2.36, 0), (k) => { sun = [mix(-150, -58, sm(k * 1.8)), 26, 1]; skin(6, sm((k - .45) / .22)); }) },
      { lead: '左が肌、右が石膏', text: '同じ形、同じ地の色、同じ日差し。変えたのは、肌の画素に掛ける計算だけ。', sec: 9, variant: V, draw: 'v3cut', anim: A(P(20, .72, 2.36, 0), P(26, 1.5, 2.34, 0), (k) => { sun = [-58, 26, 1]; hada(); off('skin'); X.v.value.z = .5 + .12 * sin(k * 7); CUT = ['肌の計算あり', '標準の計算']; }) },
    ],
    numbers: [['核の幅 d (R,G,B)', '0.444, 0.0987, 0.0595 mm', 'engine.js HADA_D'], ['核の半径', '6 mm', 'engine.js HADA_R'], ['標本数（1方向）', '高 11・最高 17・極 25（軽量は無し）', 'engine.js PRESETS_Q.hada'], ['動く条件', '6 mm が画面で3画素を超える時だけ', 'engine.js hadaOn()'], ['塗る範囲', '画面を 64×36 に分け、肌の写る升だけ', 'engine.js TILE_VS'], ['透過の減衰 (R,G,B)', '0.272, 0.732, 1.465 /mm', 'engine.js nuke()'], ['鏡面', 'roughness ×1.12 を 80%、×0.62 を 20%。F0 0.028', 'engine.js LIGHT_FS'], ['毛穴の間隔', '1.2 mm', 'troops.js poreH()']],
    code: { file: 'engine.js', title: '散乱のパス：核と、奥行き・向きの重み', text: `for(int i=1;i<HN;i++){
  ivec2 q=clamp(I+ivec2(floor(st*uK[i].w+.5)),ivec2(0),mx);
  vec4 e=texelFetch(tE,q,0); if(e.a>500.) continue;   // 肌以外
  float r=abs(uK[i].w), dz=(e.a-c.a)*mm, ex=sqrt(r*r+dz*dz)-r;
  vec3 k=uK[i].rgb*exp(-ex*iv/uHada2.z)
        *smoothstep(-.25,.55,dot(N,texelFetch(tG1,q,0).xyz));
  s+=e.rgb*k; w+=k; }
…
o=vec4(max(al*al,.002)*(s-texelFetch(tE0,I,0).rgb)*uHada.x,0.);  // 差だけを足す` },
    limits: '画面に写っている肌からしか光を集めないので、輪郭の外や隠れた面からの光は足りない。二方向に分けた核は本来の円形の広がりと少し違い、組の向きを毎コマ回して TAA で癖を消している。厚みは部位ごとに置いた値で、その場の形から測ってはいない。離れた顔では散乱のパスを止め、波長別の回り込みへ戻す。毛穴は頭を円筒とみなして貼るので、顎の下と頭頂で伸びる。拡散プロファイルの幅と透過の係数は、文献の値を原典で照合できていない。',
    refs: [...c.refs.map((r) => /Penner/.test(r.who) ? { ...r, same: '比較のために挙げる。影の縁に散乱の色を出す狙いは同じ', diff: '本作は曲率の LUT を使わず、画面上で拡散の光をぼかす' } : { ...r, diff: '離れた顔だけで使う土台。近い顔では幅を .12/.05/.035 まで狭め、散乱のパスに任せる' }),
      { title: 'Separable Subsurface Scattering', who: 'Jorge Jimenez ほか', where: 'Computer Graphics Forum, 2015', url: 'https://www.iryoku.com/separable-sss/', same: '画面上の一次元の畳み込み二回で散乱を近似する構成', diff: '核の作り方・標本数・奥行きの扱いは独自。論文本体は未確認', ok: false },
      { title: 'Advanced Techniques for Realistic Real-Time Skin Rendering', who: "Eugene d'Eon, David Luebke（NVIDIA）", where: 'GPU Gems 3 第14章 (2007)', url: 'https://developer.nvidia.com/gpugems/gpugems3/part-iii-rendering/chapter-14-advanced-techniques-realistic-real-time-skin', same: '拡散だけをぼかし、鏡面を後から足す。F0=0.028', diff: 'テクスチャ空間ではなく画面空間。ガウスの和ではなく一つの核。幅の元にした数値は照合できていない', ok: false }] });
}
let HW = 1;

// 逆光の構図：太陽と向き合う側へ回り込み、旗と木を見上げる
function sunCam(k) { const D = K.g.U.uSunDir.value, a = lordAt(), az = Math.atan2(D.x, D.z) + PI + mix(.42, .14, ease(k)), R = mix(17, 13, ease(k)), x = a.x + sin(az) * R, z = a.z + cos(az) * R, y = K.g.heightAt(x, z) + 2.2; sun = [0, 20]; pend = { w: { p: [x, y, z], t: [a.x, a.y + mix(5.2, 5.8, ease(k)), a.z], fov: 38 } }; }

let CUT = ['', ''], ROW = 0, lastAt = 0, KN = false; // KN: 読者がツマミに触れた

const WHOM = { '3-3': 'ii', '3-4': HADA ? 'kobayakawa' : null, '3-5': 'kobayakawa' };
function setup(kit) {
  K = kit;
  const src = kit.eng.p.light.mat.fragmentShader, LR = LIGHT.map((q) => Array.isArray(q[0]) ? q.find(([a]) => a && src.includes(a)) : q).filter((q) => q?.[0]);
  const UN = { label: '項の入り切り', uniforms: { uV3: X.v, uW3: X.w, uRM3: X.rm, uLd3: X.ld, uSk3: X.sk, uCt3: X.ct } }; kit.variant('v3', 'light', LR, UN);
  if (kit.eng.p.lightS) { kit.variant('v3s', 'lightS', LR, UN); for (const c of chapters) for (const b of c.beats) if (b.variant?.includes('v3') && !b.variant.includes('v3s')) b.variant = [...b.variant, 'v3s']; } kit.variant('v3lock', 'expo', [['mix(p,e,uK)', 'p']]);
  kit.variant('v3b', 'mat:hero', HERO, { label: '凹凸の倍率と減衰', uniforms: { uB3: X.b } });
  const touch = (o) => ({ ...o, set: (v) => { KN = true; o.set(v); } });
  kit.knob('v3ro', touch({ label: 'roughness', min: .04, max: .95, step: .01, get: () => X.rm.value.x, set: (v) => { X.rm.value.x = v; } }));
  kit.knob('v3me', touch({ label: 'metal', min: 0, max: .985, step: .005, get: () => X.rm.value.y, set: (v) => { X.rm.value.y = v; } }));
  kit.knob('v3coat', touch({ label: '透明層の α', min: .02, max: .4, step: .005, get: () => X.ct.value.x, set: (v) => { X.ct.value.x = v; } }));
  kit.knob('v3wrap', touch({ label: '回り込みの幅（倍）', min: 0, max: 4, step: .05, get: () => X.sk.value.x, set: (v) => { X.sk.value.x = v; } }));
  kit.knob('v3hw', touch({ label: '広がりの幅（倍）', min: .2, max: 4, step: .05, get: () => KN ? HW : ENG.U.uHada2?.value.z ?? 1, set: (v) => { HW = v; } }));
  kit.knob('v3bump', touch({ label: '高さの倍率', min: 0, max: 5, step: .05, get: () => X.b.value.x, set: (v) => { X.b.value.x = v; } }));

  kit.pass('v3cls', `void main(){ vec4 b=textureLod(tG1,vUv,0.); float d=textureLod(tDepth,vUv,0.).r; vec3 f=textureLod(tFinal,vUv,0.).rgb; int c=int(b.w*.5); float l=dot(f,vec3(.3,.6,.1)); vec3 k=c==1?vec3(.345,.784,.471):c==2?vec3(1.,.604,.541):c==3?vec3(.886,.231,.18):c==4?vec3(.435,.549,1.):vec3(.42,.44,.46); o=vec4(d>=1.?f*.25:k*(.30+.95*sqrt(l)),1.); }`, {});
  kit.pass('v3loupe', `void main(){ vec2 a=vec2(uRes.x/uRes.y,1.),c=vec2(.70,.56),q=(vUv-c)*a; float r=length(q),R=.27; vec3 f=textureLod(tFinal,vUv,0.).rgb; if(r<R){ vec2 s=vec2(.5,.46)+(vUv-c)/6.; ivec2 z=textureSize(tFinal,0); f=texelFetch(tFinal,ivec2(s*vec2(z)),0).rgb; } f=mix(f,vec3(1.,.63,.2),smoothstep(.003,.0015,abs(r-R))); vec2 h=abs((vUv-vec2(.5,.46))*a); if(abs(max(h.x,h.y)-R/6.)<.0014) f=vec3(1.,.63,.2); o=vec4(f,1.); }`, {});

  const dr = (n, f) => kit.draw(n, (g, now, dt) => { if (!L) return; const q = kit.safe; if (q) { PX = q.x; PY0 = q.y; } f(g, now, dt); });
  dr('v3stage', (g) => { X.v.value.set(1, ST, 1, 1); const i = min(7, floor(ST + 1e-3)), t = ST - i, w = pw(g) * .92, h = 26; panel(g, PX, PY(g), w, h * 8 + 18);
    STEP.forEach((s, j) => { const y = PY(g) + 9 + h * (7 - j) + h / 2, on = ST >= j - .001, cur = t > .001 && j === i + 1 || t <= .001 && j === i; g.save(); g.fillStyle = cur ? ORANGE : on ? 'rgba(243,239,230,.75)' : 'rgba(154,160,166,.25)'; g.fillRect(PX + 12, y - 8, 5, 16); g.restore(); txt(g, s, PX + 26, y, { s: 13, b: cur, c: cur ? ORANGE : on ? WHITE : 'rgba(154,160,166,.7)' }); });
    if (t > .002) { const X0 = (v) => (t * 1.02 - .14 * v) / .86 * g.w; g.save(); g.strokeStyle = 'rgba(255,190,110,.95)'; g.lineWidth = 2; g.shadowColor = ORANGE; g.shadowBlur = 14; g.beginPath(); g.moveTo(X0(0), 0); g.lineTo(X0(1), g.h); g.stroke(); g.restore(); } });
  dr('v3cut', (g) => cut(g, X.v.value.z, ...CUT));
  dr('v3cut2', (g) => { pill(g, ND ? '艶が一枚だけ' : '艶が二枚（完成画）', g.w / 2, PY(g) + 4, ND ? ORANGE : WHITE); graph(g, { title: '肌の鏡面反射（roughness 0.55 の時）', x0: 0, x1: 60, y0: 0, y1: 1.6, xl: 'N と H の角度（度）', yl: '法線分布 D × 配分', xt: [[0, '0'], [20, '20'], [40, '40'], [60, '60']], yt: [[.5, '0.5'], [1, '1.0'], [1.5, '1.5']], curves: [[(x) => D_(cos(x * DEG), .3025) * .72 * .8, WHITE, '一枚目 α'], [(x) => D_(cos(x * DEG), .3025 * .42) * .20 * .8 * (ND ? 0 : 1), ORANGE, '二枚目 0.42α']] }); });
  dr('v3off', (g) => pill(g, ND ? '減衰なし' : '減衰あり（完成画）', g.w / 2, PY(g) + 4, ND ? ORANGE : WHITE));
  const lobe = (g, title, cs, mark) => graph(g, { title, x0: 0, x1: 50, y0: .01, y1: 1000, log: true, xl: 'N と H の角度（度）', yl: '法線分布 D（対数）', xt: [[0, '0'], [10, '10'], [20, '20'], [30, '30'], [40, '40'], [50, '50']], yt: [[.01, '0.01'], [1, '1'], [100, '100']], curves: cs, mark });
  dr('v3ggx', (g) => { const r = X.rm.value.x; lobe(g, `roughness ${r.toFixed(2)}　metal ${X.rm.value.y.toFixed(2)}`, [[(x) => D_(cos(x * DEG), max(r, .04) ** 2), ORANGE, 'いまの値'], [(x) => D_(cos(x * DEG), .25), GRAY, 'roughness 0.5', 1]]); });
  dr('v3coat', (g) => { const a = X.ct.value.x; lobe(g, `漆の二枚重ね　透明層 α ${a.toFixed(3)}`, [[(x) => D_(cos(x * DEG), .25), CYAN, '下地 roughness 0.5'], [(x) => D_(cos(x * DEG), a), ORANGE, '透明層']]); });
  dr('v3chart', (g) => { const i = min(6, floor(ND * 7)), ro = COLS[i]; balls.forEach(({ u }, j) => { if ((j % 2) !== ROW) return; const b = u.uBp.value, p = kit.project(b.x, b.y, b.z), q = kit.project(b.x, b.y + b.w, b.z); if (!p || p.on === false) return; const r = Math.hypot(p.x - q.x, p.y - q.y), y = ROW ? p.y + r + 16 : p.y - r - 16, c = (j >> 1) === i; txt(g, COLS[j >> 1].toFixed(2), p.x, y, { a: 'center', s: c ? 18 : 14, b: c, c: c ? ORANGE : WHITE }); if (c) { g.save(); g.strokeStyle = ORANGE; g.lineWidth = 2; g.beginPath(); g.arc(p.x, p.y, r + 4, 0, 7); g.stroke(); g.restore(); } });
    lobe(g, `${ROW ? '金属' : '非金属'}　roughness ${ro.toFixed(2)}`, [[(x) => D_(cos(x * DEG), max(ro, .04) ** 2), ORANGE, 'D(H)']]); });
  dr('v3env', (g) => { const k = kit.project(...pt(.12, 0, 2.62)); point(g, [.10, -.03, 2.62], '空の LUT', 120, -70, 12); point(g, [.13, .02, 2.05], '地平の帯と地面', 150, 40, 12); });
  dr('v3cal', (g) => { for (const f of [.12]) for (let h = 1.5; h < 2.9; h += .1) for (let r = -.4; r < .41; r += .1) { const p = kit.project(...pt(f, r, h)); txt(g, abs(r) < .01 ? h.toFixed(1) : '·', p.x, p.y, { a: 'center', s: 12, c: ORANGE }); if (abs(h - 2.0) < .01) txt(g, r.toFixed(1), p.x, p.y + 10, { a: 'center', s: 10 }); } });
  dr('v3four', (g) => { [[[.12, 0, 2.34], '肌', 110, -60], [[.16, .02, 1.98], '漆と鉄', 150, 0], [[.10, -.28, 1.82], '組紐と布', -120, 30], [[.14, 0, 2.66], '金', -110, -40]].forEach(([p, s, x, y], i) => point(g, p, s, x, y, 14, (ND - i * .16) * 8)); });
  const legend = (g) => { const w = 150, h = 5 * 24 + 40; panel(g, PX, PY(g), w, h); txt(g, 'シェーディングモデル', PX + 12, PY(g) + 18, { s: 12, b: 1 }); CLSN.forEach((s, i) => { const y = PY(g) + 42 + i * 24; g.fillStyle = CLSC[i]; g.fillRect(PX + 12, y - 7, 14, 14); txt(g, s, PX + 34, y, { s: 13 }); }); };
  dr('v3cls', legend);
  dr('v3probe', (g, now) => { const P = [[.12, .03, 2.30], [.17, .05, 2.02], [.13, -.31, 1.80], [.14, 0, 2.68], [.16, .06, 1.80]], n = P.length, u = min(n - 1e-4, ND * n), i = floor(u), f = sm((u - i) * 3), a = P[max(0, i - 1)], b = P[i], q = K.project(...pt(...b.map((v, j) => mix(a[j], v, f)))); if (!q || q.on === false) return; const v = probe(q.x, q.y, now, g); g.save(); g.strokeStyle = ORANGE; g.lineWidth = 2; g.beginPath(); g.arc(q.x, q.y, 11, 0, 7); g.moveTo(q.x - 20, q.y); g.lineTo(q.x - 5, q.y); g.moveTo(q.x + 5, q.y); g.lineTo(q.x + 20, q.y); g.moveTo(q.x, q.y - 20); g.lineTo(q.x, q.y - 5); g.moveTo(q.x, q.y + 5); g.lineTo(q.x, q.y + 20); g.stroke(); g.restore(); if (!v) return;
    const w = pw(g) * 1.12, h = 178, x = PX, y = PY(g); panel(g, x, y, w, h); txt(g, 'G-buffer 1 番の a（half float）', x + 14, y + 18, { s: 12, c: GRAY }); txt(g, v.raw.toFixed(3), x + 14, y + 50, { s: 32, b: 1, c: ORANGE }); txt(g, '÷ 2 の商', x + 150, y + 38, { s: 11, c: GRAY }); txt(g, CLSN[v.cls] ?? String(v.cls), x + 150, y + 58, { s: 17, b: 1, c: CLSC[v.cls] ?? WHITE }); txt(g, '残り', x + 260, y + 38, { s: 11, c: GRAY }); txt(g, v.ro.toFixed(3), x + 260, y + 58, { s: 17, b: 1 });
    const lx = x + 16, lw = w - 32, ly = y + 122; for (let j = 0; j < 5; j++) { g.fillStyle = CLSC[j]; g.globalAlpha = .75; g.fillRect(lx + lw * j * 2 / 10, ly - 7, lw / 10, 14); g.globalAlpha = .12; g.fillRect(lx + lw * (j * 2 + 1) / 10, ly - 7, lw / 10, 14); g.globalAlpha = 1; txt(g, String(j * 2), lx + lw * j * 2 / 10, ly + 18, { s: 10, c: GRAY, a: 'center' }); } txt(g, '10', lx + lw, ly + 18, { s: 10, c: GRAY, a: 'center' }); const mx = lx + lw * sat(v.raw / 10); g.fillStyle = ORANGE; g.fillRect(mx - 1.5, ly - 15, 3, 30); txt(g, `metal ${v.me.toFixed(2)}　透過／透明層 ${v.tr.toFixed(2)}`, x + 14, y + 160, { s: 12 }); });
  dr('v3prec', (g) => { const v = [[0, .5, 11], [2, 2, 9], [4, 4, 8], [6, 4, 8], [8, 8, 7]], w = pw(g), h = 190, x = PX, y = PY(g); panel(g, x, y, w, h); txt(g, 'roughness の刻み（half float）', x + 14, y + 18, { s: 13, b: 1 }); v.forEach(([, , e], i) => { const Y = y + 46 + i * 24, q = 2 ** -e, l = (w - 190) * sat(q * 128) * sat(ND * 5 - i * .4); txt(g, CLSN[i], x + 14, Y, { s: 12, c: CLSC[i] }); g.fillStyle = CLSC[i]; g.fillRect(x + 96, Y - 6, max(2, l), 12); txt(g, '1/' + 2 ** e, x + w - 14, Y, { s: 12, a: 'right' }); }); txt(g, '0 番は roughness 0.5〜1 の時', x + 14, y + h - 14, { s: 10, c: GRAY }); });
  dr('v3fres', (g) => graph(g, { title: '透明層の Fresnel', x0: 0, x1: 90, y0: 0, y1: 1, xl: '見る角度（度。90 が真横）', yl: '反射する割合', xt: [[0, '0'], [30, '30'], [60, '60'], [90, '90']], yt: [[0, '0'], [.5, '50%'], [1, '100%']], curves: [[(x) => .045 + .955 * pow(1 - cos(x * DEG), 5), ORANGE, '透明層'], [(x) => 1 - (.045 + .955 * pow(1 - cos(x * DEG), 5)), CYAN, '下地に届く直接光']], mark: [ND * 88, .045 + .955 * pow(1 - cos(ND * 88 * DEG), 5), ''] }));
  dr('v3sheen', (g) => graph(g, { title: 'sheen の強さ', x0: 0, x1: 90, y0: 0, y1: 1, xl: '見る角度（度。90 が真横）', yl: '(1 − N·V) の 2.6 乗', xt: [[0, '0'], [30, '30'], [60, '60'], [90, '90']], yt: [[0, '0'], [.5, '0.5'], [1, '1']], curves: [[(x) => pow(1 - cos(x * DEG), 2.6), ORANGE, 'sheen'], [(x) => pow(1 - cos(x * DEG), 5), GRAY, '比較：Schlick の 5 乗', 1]], mark: [ND * 88, pow(1 - cos(ND * 88 * DEG), 2.6), ''] }));
  dr('v3skin', (g) => { const s = X.sk.value.x, f = (w) => (x) => x <= 0 ? 0 : pow(sat((x + w * s) / (1 + w * s)), 2) * (1 + w * s); graph(g, { title: `肌の拡散　幅 ×${s.toFixed(2)}`, x0: -.3, x1: 1, y0: 0, y1: 1.3, xl: 'N·L（0 が明暗の境）', yl: '明るさ', xt: [[-.3, '−0.3'], [0, '0'], [.5, '0.5'], [1, '1']], yt: [[0, '0'], [.5, '0.5'], [1, '1']], curves: [[(x) => max(x, 0), GRAY, 'Lambert', 1], [f(.27), '#ff6b5e', '赤 0.27'], [f(.14), '#69d27c', '緑 0.14'], [f(.09), '#6fa0ff', '青 0.09']] }); });
  const skn = (g) => { const w = pw(g) * .86, h = 25; panel(g, PX, PY(g), w, h * 7 + 16); SKS.forEach((s, j) => { const y = PY(g) + 8 + h * (6 - j) + h / 2, cur = j === SK, on = j <= SK; g.fillStyle = cur ? ORANGE : on ? 'rgba(243,239,230,.75)' : 'rgba(154,160,166,.25)'; g.fillRect(PX + 12, y - 7, 5, 14); txt(g, s, PX + 26, y, { s: 13, b: cur, c: cur ? ORANGE : on ? WHITE : 'rgba(154,160,166,.7)' }); }); return PY(g) + h * 7 + 30; };
  dr('v3skn', skn);
  dr('v3sknw', (g) => { const f = (w) => (x) => x <= 0 ? 0 : pow(sat((x + w) / (1 + w)), 2) * (1 + w); graph(g, { title: '明暗の境での明るさ', x0: -.3, x1: 1, y0: 0, y1: 1.3, xl: 'N·L（0 が明暗の境）', yl: '明るさ', xt: [[0, '0'], [.5, '0.5'], [1, '1']], yt: [[0, '0'], [.5, '0.5'], [1, '1']], curves: [[(x) => max(x, 0), GRAY, 'Lambert', 1], [f(.27), '#ff6b5e', '赤 0.27'], [f(.14), '#69d27c', '緑 0.14'], [f(.09), '#6fa0ff', '青 0.09']] }); });
  dr('v3sknE', (g) => { const y = skn(g), b = kit.eng.b, w = pw(g) * .86; if (b.mr) kit.pip(g, b.mr.texture[1], [PX, y + 26, w, w * b.h / b.w * .92], '拡散の光だけのバッファ', { gain: .25, sub: `RGBA16F ${b.w}×${b.h}` }); });
  dr('v3sknK', (g) => { const z = ENG.U.uHada2.value.z, B = (d) => (r) => (exp(-r / (d * z)) + exp(-r / (3 * d * z))) / (8 * PI * d * z * max(r, .05)), D3 = ENG.HADA_D; graph(g, { title: `拡散プロファイル R(r)　幅 ×${z.toFixed(2)}`, x0: .05, x1: 6, y0: 1e-4, y1: 10, log: true, xl: '入った点からの距離（mm）', yl: '出てくる光（対数）', xt: [[0.05, '0'], [2, '2'], [4, '4'], [6, '6']], yt: [[1e-4, '0.0001'], [.01, '0.01'], [1, '1']], curves: [[B(D3[0]), '#ff6b5e', '赤'], [B(D3[1]), '#69d27c', '緑'], [B(D3[2]), '#6fa0ff', '青']] }); });
  dr('v3fur', (g) => point(g, [1.05, .12, 1.55], '流れを横切る艶の帯', 130, -70, 26));
  dr('v3pt6', (g) => { point(g, [.05, -.36, 1.60], '鎖の輪：計算', -110, 40, 18, (ND - .1) * 6); point(g, [.16, .06, 1.80], '紐の撚り：計算', 130, -30, 16, (ND - .35) * 6); });
  dr('v3bumpv', (g) => pill(g, `高さの倍率 ×${X.b.value.x.toFixed(2)}`, g.w / 2, PY(g) + 4, abs(X.b.value.x - 1) < .02 ? WHITE : ORANGE));
  dr('v3hleg', (g) => { if (X.b.value.z < .5) return; const w = 230, x = PX, y = PY(g); panel(g, x, y, w, 62); txt(g, '計算した高さ', x + 14, y + 17, { s: 12, b: 1 }); const q = g.createLinearGradient(x + 14, 0, x + w - 14, 0); q.addColorStop(0, '#1b2438'); q.addColorStop(.6, '#ec9638'); q.addColorStop(1, '#fff0d0'); g.fillStyle = q; g.fillRect(x + 14, y + 29, w - 28, 9); txt(g, '0', x + 14, y + 49, { s: 10, c: GRAY }); txt(g, '1.3 mm', x + w - 14, y + 49, { s: 10, c: GRAY, a: 'right' }); });
  dr('v3foot', (g) => { const c = kit.g.camera, D = c.position.distanceTo(kit.g.controls.target), px = 2 * D * Math.tan(c.fov * DEG / 2) / kit.g.eng.b.h * 1000, wf = (a, b) => (x) => 1 - sat(x / a - b);
    graph(g, { title: `1画素 = ${px.toFixed(2)} mm　距離 ${D.toFixed(1)} m`, x0: 0, x1: 5, y0: 0, y1: 1.05, xl: '1画素が覆う長さ（mm）', yl: '細部の重み', xt: [[0, '0'], [1, '1'], [2, '2'], [3, '3'], [4, '4'], [5, '5']], yt: [[0, '0'], [.5, '0.5'], [1, '1']], curves: [[wf(1.7, .15), '#6f8cff', '組紐'], [wf(3.0, .1), '#c9cdd2', '鎖'], [wf(3.6, .1), '#ff8a5c', '札'], [wf(2.0, 0), '#e23b2e', '漆'], [wf(4.0, 0), '#f2c14e', '金具']], mark: [px, wf(3.0, .1)(px), 'いま'] }); });

  kit.on('beat', (kt, i) => { if (i) join = null; if (!active) return; KN = false; reset(); sun = null; });
  for (const ch of chapters) {
    kit.on('enter:' + ch.id, () => { active = true; KN = false; sun = null; reset(); hook(); const cm = kit.g.camera, tg = kit.g.controls.target; join = lastAt && performance.now() - lastAt < 4000 ? { c: cm.position.toArray(), t: tg.toArray() } : null; subject('ishida', WHOM[ch.id]); if (ch.id === '3-1') { try { chart(); } catch (e) { console.warn(e); } } if (WHOM[ch.id]) kit.g.troops.prepKit?.(WHOM[ch.id]); });
    kit.on('leave:' + ch.id, () => { active = false; lastAt = performance.now(); sun = null; pend = null; reset(); clearBalls(); release(); });
    for (const b of ch.beats) { const f = b.anim; b.anim = (kt, k, now) => { if (!L) return; f(kt, k, now); for (const { m } of balls) m.visible = f.w3 === true; }; b.anim.src = f; }
  }
  for (const b of chapters[2 - 1].beats) if (b.draw === 'v3chart') b.anim.src.w3 = true; // 球は、球の場面だけに出す
}
// 描く直前に、カメラと日差しと被写体の印を入れる。本編の駆動が書いた値の後に置く必要がある
function hook() { const e = K.g.eng; if (wrap && e.render === wrap) return; const R = e.render; wrap = function (...a) { late(a[0]); return R.apply(this, a); }; e.render = wrap; }
export default { id: 3, title: 'マテリアルとシェーディング', lead: '鉄・漆・肌・布・葉を、一枚のライティングパスで描き分ける', chapters, setup };
