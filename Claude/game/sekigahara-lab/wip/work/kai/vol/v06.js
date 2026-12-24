// 巻6 ボリュメトリクス（霧・硝煙・雲）
// 画の分解は、体積パス(VOL_FS)とライティング(LIGHT_FS)に「重み」の uniform を足した版で行う。重みが全部 1 の時は本編と同じ式になる。
// 断面図のグラフは、GPU と同じ密度の式を CPU で計算した値（JS に写した noise()・fogAt()・cloudAt()）。
import { PRESETS_Q } from "../engine.js";
const QT = Object.entries(PRESETS_Q);
let K, G, U, E;                       // kit, window.__g, 共有 uniform, エンジン
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), mix = (a, b, t) => a + (b - a) * t;
const ss = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const seg = (k, a, b) => ss(a, b, k);                       // ビートの進み k のうち a〜b の区間を 0〜1 に
const osc = (k, a, b) => mix(a, b, .5 - .5 * Math.cos(k * Math.PI * 2));  // 一往復
const INK = '#f6f1e6', DIM = 'rgba(246,241,230,.66)', CY = '#6fd3ff', OR = '#ffae42', GY = '#8d8a82', BG = 'rgba(14,12,9,.78)';
const area = () => K.safe ?? { x: 24, y: 86, w: innerWidth - 48, h: innerHeight * .62 };   // 字幕と見出しを除いた、図を置いてよい範囲
const FONT = '"Hiragino Sans","Yu Gothic UI","Noto Sans JP",sans-serif', MONO = 'ui-monospace,Consolas,"Noto Sans Mono",monospace';

// ───────── 分解の重み ─────────
const base = () => ({ D: [1, 1, 1, 1], C: [1, 1, 1, 1], L: [1, 1, 1, 1], LB: [1, 1, 1, 1], steps: E.Q.vol, cst: E.Q.clouds || 14, far: 1e6, alloc: 1, ana: 1, sself: 1, erode: 1, cfog: 1, hg: 1, cfar: 1, shaft: 1,
  split: 0, surf: 1, fog: 1, map: 0, shv: 0, up: 0, trans: 0, csh: null, cov: null, sun: null, cz: 0 });
let P = null, OV = {}, beatId = '';
const VU = { v6D: { value: null }, v6C: { value: null }, v6L: { value: null }, v6K: { value: null }, v6M: { value: null }, v6I: { value: null }, v6J: { value: null }, v6X: { value: null } };
const LU = { v6S: { value: null }, v6T: { value: null } };
function push() {
  const p = P; VU.v6D.value.set(...p.D); VU.v6C.value.set(...p.C); VU.v6L.value.set(...p.L); VU.v6K.value.set(...p.LB); VU.v6M.value.set(p.steps, p.cst, p.far, p.alloc); VU.v6I.value.set(p.ana, p.sself, p.erode, p.cfar);
  VU.v6J.value.set(p.cfog, p.hg, p.shaft, 0); VU.v6X.value.set(p.split, E.Q.vol, E.Q.clouds || 14, 0); LU.v6S.value.set(p.split, p.shv, p.up, p.map); LU.v6T.value.set(p.surf, p.fog, p.trans, 0); if (p.notaa) E.fresh = 1;
}
const put = (v) => { P = { ...base(), ...v, ...OV }; push(); };
/** ビートを作る。fn(k, now) が、その瞬間の重みを返す */
let seq = 0;
const B = (o, fn = () => ({})) => { const id = 'b' + seq++; return { variant: ['v6vol', 'v6light'], ...o, anim: (kit, k, now) => { if (beatId !== id) { beatId = id; OV = {}; } put(fn(k, now)); } }; };

const DECL = 'uniform vec4 v6D,v6C,v6L,v6K,v6M,v6I,v6J,v6X; vec4 gD=vec4(1.),gC=vec4(1.),gL=vec4(1.),gM=vec4(1.),gI=vec4(1.),gJ=vec4(1.);\n';
const VOL_EDIT = [
  ['uniform sampler3D uNoise; uniform vec4 uCloud,uPatch;', DECL + 'uniform sampler3D uNoise; uniform vec4 uCloud,uPatch;'],
  ['float n=texture(uNoise,vec3(q.x,q.y*1.4,q.z)/7800.).r*.68+texture(uNoise,vec3(q.x,q.y*1.2,q.z)/2700.+.3).g*.32;', 'float n=mix(.5,texture(uNoise,vec3(q.x,q.y*1.4,q.z)/7800.).r,gC.x)*.68+mix(.5,texture(uNoise,vec3(q.x,q.y*1.2,q.z)/2700.+.3).g,gC.y)*.32;'],
  ['float d=(n-(1.-uCloud.x))*shape;', 'float d=(n-(1.-uCloud.x))*mix(.6,shape,gC.w);'],
  ['d-=(1.-texture(uNoise,q/620.).b)*.10;', 'd-=(1.-texture(uNoise,q/620.).b)*.10*gC.z;'],
  ['float d=textureLod(tDepth,vUv,0.).r; vec3 P=worldPos(vUv,min(d,.999999)),dir=normalize(P-uCam); bool sky=d>=1.;', 'if(vUv.x>=v6X.x){gD=v6D;gC=v6C;gL=v6L;gM=v6M;gI=v6I;gJ=v6J;}else{gM=vec4(v6X.y,v6X.z,1e6,1.);gL=v6K;}\n  float d=textureLod(tDepth,vUv,0.).r; vec3 P=worldPos(vUv,min(d,.999999)),dir=normalize(P-uCam); bool sky=d>=1.;'],
  ['float pm=hg(mu,.62)*.65+hg(mu,-.15)*.35;', 'float pm=mix(.0796,hg(mu,.62)*.65+hg(mu,-.15)*.35,gJ.y);'],
  ['int N=STEPS+(uBank.w>0.?56:0);', 'int N=int(gM.x+.5)+(uBank.w>0.?56:0);'],
  ['for(int i=0;i<N;i++){\n    float f, t1;', 'if(gM.w<.5){ts=0.;n1=0;}\n  for(int i=0;i<N;i++){\n    float f, t1;'],
  ['float ds=t1-t0, t=t0+ds*rnd; t0=t1;', 't1=min(t1,gM.z); if(t1<=t0) break; float ds=t1-t0, t=t0+ds*rnd; t0=t1;'],
  ['smo=q2*smoothstep(th2,th2+.30,n)*.021', 'smo=q2*mix(.4,smoothstep(th2,th2+.30,n),gI.z)*.021'],
  ['lit=exp(-od*.085);', 'lit=mix(1.,exp(-od*.085),gI.y);'],
  ['smo*=uThin; dust*=uThin; float sg=hz+mist+smo+dust;', 'hz*=gD.x; mist*=gD.y; bank*=gD.y; smo*=uThin*gD.z; dust*=uThin*gD.w; float sg=hz+mist+smo+dust;'],
  ['float sh=shadow1(p)*cloudShadow0(p,uSunDir);', 'float sh=mix(1.,shadow1(p),gJ.z)*mix(1.,cloudShadow0(p,uSunDir),gJ.x);'],
  ['L+=T*S*(1.-a); T*=a;', 'L+=T*S*(gI.x>.5?1.-a:sg*ds); T*=a;'],
  ['if(sky&&T>.01&&dir.y>.012){', 'if(sky&&T>.01&&dir.y>.012&&gM.y>.5){'],
  ['ds=(b-a)/float(CLOUDS),cT=1.;', 'ds=(b-a)/gM.y,cT=1.;'],
  ['float ph=hg(mu,.72)*.6+hg(mu,-.2)*.45;', 'float ph=mix(.0796,hg(mu,.72)*.6+hg(mu,-.2)*.45,gL.w);'],
  ['for(int i=0;i<CLOUDS;i++){ vec3 p=uCam+dir*(a+(float(i)+rnd)*ds);', 'for(int i=0;i<int(gM.y+.5);i++){ float ct=a+(float(i)+rnd)*ds; if(ct>gM.z)break; vec3 p=uCam+dir*ct;'],
  ['(exp(-od*.011)+.28*exp(-od*.0028))*(1.-.6*exp(-de*7.))', '(exp(-od*gL.x*.011)+.28*gL.y*exp(-od*gL.x*.0028))*(1.-.6*gL.z*exp(-de*7.))'],
  ['cL=mix(hor*(1.-cT),cL,far);', 'cL=mix(hor*(1.-cT),cL,mix(1.,far,gI.w));'],
];
const LIGHT_EDIT = [
  ['uniform sampler2D tCs,uTerr;', 'uniform vec4 v6S,v6T; uniform sampler2D uSmokeMap; uniform sampler2D tCs,uTerr;'],
  ['vec4 v=upVol(vUv,z);', `bool v6R=vUv.x>=v6S.x; vec4 v=v6R&&v6S.z>.5?textureLod(tVol,vUv,0.):upVol(vUv,z);
  if(v6R){ if(d<1.){ if(v6S.w>0.){ vec2 u=P.xz/uTerrInfo.xy+.5; vec4 m=textureLod(uSmokeMap,u,0.); vec2 g=abs(fract(u*vec2(2048.,1306.)/16.)-.5); float ln=smoothstep(.46,.5,max(g.x,g.y))*smoothstep(3000.,400.,length(uCam-P)); c=mix(c,c*.35+vec3(1.,.42,.08)*(1.-exp(-m.r*1.6))*.75+vec3(.12,.30,.42)*ln*.35,v6S.w); }
      if(v6S.y>0.){ float q=cloudShadow0(P,uSunDir),l=max(dot(normalize(textureLod(tG1,vUv,0.).xyz),uSunDir),0.); c=mix(c,mix(vec3(.010,.030,.060),vec3(.62,.50,.32),smoothstep(.45,1.,q))*(.45+.8*l),v6S.y); } }
    c*=v6T.x; v=mix(vec4(0.,0.,0.,1.),v,v6T.y); }`],
];

// ───────── CPU 側の写し（断面図用） ─────────
let nz = null, lowMap = null;
function noise(x, y, z, c) {                       // 64³、線形補間、繰り返し
  const n = 64, d = nz; x = x * n - .5; y = y * n - .5; z = z * n - .5; const a = Math.floor(x), b = Math.floor(y), e = Math.floor(z), u = x - a, v = y - b, w = z - e, m = n - 1;
  const f = (i, j, k) => d[(((k & m) * n + (j & m)) * n + (i & m)) * 4 + c]; let s = 0;
  for (let k = 0; k < 2; k++) for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) s += f(a + i, b + j, e + k) * (i ? u : 1 - u) * (j ? v : 1 - v) * (k ? w : 1 - w); return s / 255; }
const terr = (x, z) => { const { x: sx, y: sy, z: w, w: h } = U.uTerrInfo.value, i = clamp(Math.round((x / sx + .5) * w - .5), 0, w - 1), j = clamp(Math.round((z / sy + .5) * h - .5), 0, h - 1), k = (j * w + i) * 4, H = G.T3.DataUtils.fromHalfFloat; return [H(lowMap[k]), H(lowMap[k + 1])]; };
function fogAt(x, y, z) {                          // 霞と朝霧の消散係数（1/m）
  const F = U.uFogP.value, [, lo] = terr(x, z), t = U.uTime.value, W = U.uWind.value, hz = F.x * Math.exp(-Math.max(y - 60, 0) / F.w); let mist = 0; const h = y - lo - 4;
  if (F.y > 0 && h < F.z * 4) { const X = x + W.x * t * 2.2, Z = z + W.y * t * 2.2, n = noise(X / 760, y * 2.6 / 760, Z / 760, 0) * .7 + noise(X / 170 + .4, y * 2 / 170 + .4, Z / 170 + .4, 1) * .42, top = F.z * (.45 + 1.15 * n); const q = clamp((h - top) / (top * .25 - top)); mist = F.y * q * q * (3 - 2 * q) * (.35 + .95 * n); }
  return [hz, mist]; }
function cloudAt(x, y, z, C = [1, 1, 1], T = null) {
  const c = U.uCloud.value, W = U.uWind.value, tz = T ?? c.z, X = x + W.x * tz * 14, Z = z + W.y * tz * 14, h = clamp((y - 1500) / 1300), shape = ss(0, .18, h) * (1 - ss(.35, 1, h)); if (shape <= 0) return 0;
  const n = mix(.5, noise(X / 7800, y * 1.4 / 7800, Z / 7800, 0), C[0]) * .68 + mix(.5, noise(X / 2700 + .3, y * 1.2 / 2700 + .3, Z / 2700 + .3, 1), C[1]) * .32; let d = (n - (1 - c.x)) * shape;
  if (d > 0) d -= (1 - noise(X / 620, y / 620, Z / 620, 2)) * .10 * C[2]; return clamp(d * 3.4); }
/** 雲の影が盆地の半分ほどに掛かる時刻のずれを探す（早送りの始点に使う）。sun: [方位, 高さ] */
function bestDrift(sun) {
  const h = G.play.gameT / 3600; sun ??= [95 + (h - 7) / 10 * 160, Math.max(3, 42 - Math.abs(h - 11.8) * 7.5)]; const a = sun[0] * Math.PI / 180, e = sun[1] * Math.PI / 180, D = { x: Math.sin(a) * Math.cos(e), y: Math.sin(e), z: -Math.cos(a) * Math.cos(e) }, c = G.play.gameT / 60; let best = -1, at = 0;
  for (let q = 0; q < 900; q += 15) { let s = 0, n = 0, v = 0; for (let i = 0; i < 7; i++) for (let j = 0; j < 6; j++) { const x = -3000 + i * 300, z = -1100 + j * 280, k = 1900 / Math.max(D.y, .12), l = Math.exp(-cloudAt(x + D.x * k, 2050, z + D.z * k, undefined, c + q) * 2.6); s += l; v += l * l; n++; } const d = v / n - (s / n) ** 2; if (d > best) { best = d; at = q; } } return at; }
let CZ = 0, CZ2 = 0;
/** VOL_FS と同じ区切り方。視線の向きの y・地表までの距離・歩数から、区間の端を返す */
function march(dy, tEnd, sky, N, alloc = true) {
  const tMax = Math.min(tEnd, 15000), low = clamp(100 / Math.max(-dy, .012), 0, tMax); let ts = sky || tMax - low < tMax * .3 ? 0 : tMax - low, n1 = ts > 0 ? Math.floor(N * .28) : 0;
  if (sky && dy > 0) { ts = Math.min(clamp(34 / Math.max(dy, .03), 20, 700), tMax * .2); n1 = Math.floor(N * .34); } if (!alloc) ts = n1 = 0; const r = [];
  let t0 = 0; for (let i = 0; i < N; i++) { let t1, f; if (i < n1) t1 = ts * (i + 1) / n1; else { f = (i + 1 - n1) / (N - n1); t1 = ts + (tMax - ts) * (n1 > 0 && !sky ? f : f * f * .93 + f * .07); } r.push([t0, t1, i < n1]); t0 = t1; } return { r, ts, tMax, low, n1 }; }
/** 視点 e から c へ向かう視線。地表に当たる所まで */
function ray(e, c) { const E0 = wp(e), C0 = wp(c), d = [C0[0] - E0[0], C0[1] - E0[1], C0[2] - E0[2]], l = Math.hypot(...d); d.forEach((_, i) => d[i] /= l); let t = 5; if (d[1] >= 0) return { o: E0, d, t: 26000, sky: true };
  for (let i = 0; i < 400; i++) { const h = E0[1] + d[1] * t - G.heightAt(E0[0] + d[0] * t, E0[2] + d[2] * t); if (h < .5) break; t += Math.max(1, h * .8); if (t > 15000) break; } return { o: E0, d, t, sky: false }; }
const wp = ([x, h, z]) => [x, G.heightAt(x, z) + h, z], at = (r, t) => [r.o[0] + r.d[0] * t, r.o[1] + r.d[1] * t, r.o[2] + r.d[2] * t];

// ───────── 図の部品 ─────────
const say = (v) => typeof v === 'function' ? v() : v;
const pj = (p) => K.project(p[0], p[1], p[2]);
function tx(g, s, x, y, o = {}) { const z = o.size ?? 14; g.font = `${o.w ?? 600} ${z}px ${o.mono ? MONO : FONT}`; g.textAlign = o.al ?? 'left'; g.textBaseline = 'middle'; const w = g.measureText(s).width;
  if (o.bg !== 0) { const X = g.textAlign === 'center' ? x - w / 2 : g.textAlign === 'right' ? x - w : x; g.fillStyle = o.bg ?? BG; g.beginPath(); g.roundRect(X - 8, y - z * .85, w + 16, z * 1.7, 5); g.fill(); } g.fillStyle = o.c ?? INK; g.fillText(s, x, y); return w; }
function panel(g, x, y, w, h, t) { g.fillStyle = BG; g.beginPath(); g.roundRect(x, y, w, h, 8); g.fill(); g.strokeStyle = 'rgba(255,255,255,.14)'; g.lineWidth = 1; g.stroke(); if (t) tx(g, t, x + 14, y + 18, { size: 13, bg: 0 }); }
function ln(g, a, b, c, w = 2, dash) { g.strokeStyle = c; g.lineWidth = w; g.setLineDash(dash ?? []); g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke(); g.setLineDash([]); }
function dot(g, x, y, r, c, glow) { if (glow) { const q = g.createRadialGradient(x, y, 0, x, y, r * 3.6); q.addColorStop(0, c); q.addColorStop(1, 'rgba(0,0,0,0)'); g.globalAlpha *= .45; g.fillStyle = q; g.beginPath(); g.arc(x, y, r * 3.6, 0, 7); g.fill(); g.globalAlpha /= .45; } g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }
function wline(g, a, b, c, w, dash) { const p = pj(a), q = pj(b); if (p.z <= 0 && p.on === false && q.on === false) return; ln(g, [p.x, p.y], [q.x, q.y], c, w, dash); }
/** 画面の中の境界と、左右の名前。左は必ず本編と同じ設定 */
function divider(g, l, r) { l = say(l); r = say(r); const x = P.split * g.w, y = area().y + 14; if (x <= 1) { if (r) tx(g, r, g.w * .5, y, { al: 'center', size: 18, c: OR }); return; } ln(g, [x, 0], [x, g.h], 'rgba(255,255,255,.85)', 2); tx(g, l, x - 18, y, { al: 'right', size: 18 }); tx(g, r, x + 18, y, { size: 18, c: OR }); }
/** いまの画面の一部を、補間せずに拡大する */
function loupe(g, sx, sy, sw, box, title, c = INK) { const cv = E.r.domElement, k = cv.width / g.w, sh = sw * box[3] / box[2]; g.imageSmoothingEnabled = false; try { g.drawImage(cv, (sx - sw / 2) * k, (sy - sh / 2) * k, sw * k, sh * k, box[0], box[1], box[2], box[3]); } catch {} g.imageSmoothingEnabled = true;
  g.strokeStyle = c; g.lineWidth = 2; g.strokeRect(...box); g.strokeRect(sx - sw / 2, sy - sh / 2, sw, sh); ln(g, [sx + sw / 2, sy], [box[0], box[1] + box[3] / 2], 'rgba(255,255,255,.35)', 1); tx(g, title, box[0] + 10, box[1] + 16, { size: 13, c }); }
function axes(g, b, xt, yt, xs, ys, X, Y) { const [x, y, w, h] = b; g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 1; g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + h); g.lineTo(x + w, y + h); g.stroke(); for (const v of xs) tx(g, v[1], X(v[0]), y + h + 12, { size: 11, al: 'center', bg: 0, c: DIM }); for (const v of ys) tx(g, v[1], x - 6, Y(v[0]), { size: 11, al: 'right', bg: 0, c: DIM }); tx(g, xt, x + w, y + h + 27, { size: 11, al: 'right', bg: 0, c: DIM }); tx(g, yt, x + 6, y + 6, { size: 11, bg: 0, c: DIM }); }

// ───────── 場所（中心からの東西・地面からの高さ・南北。m） ─────────
const EYE = [-3399, 260, 448], HIT = [-1950, 0, -350], SIDE = [-3340, 190, -1160], SIDEAT = [-2690, 90, 30];
const O = [0, 0];
let sl = null, slT = 0;
/** 雲の層の断面。視点から水平方向 a（ラジアン）へ 0〜span m、高さ 0〜3,000m */
function slice(g, b, a, span, o = {}) {
  const [x, y, w, h] = b, c = E.camera.position, H0 = o.h0 ?? 0, H = (o.h1 ?? 3000) - H0, D0 = o.d0 ?? 0, X = (d) => x + (d - D0) / span * w, Y = (e) => y + h - (e - H0) / H * h, now = performance.now(), sx = Math.sin(a), sz = Math.cos(a);
  if (!sl) { sl = document.createElement('canvas'); sl.width = 220; sl.height = 60; }
  if (now - slT > 140) { slT = now; const q = sl.getContext('2d'), m = q.createImageData(220, 60), Cw = P.C; for (let j = 0; j < 60; j++) { const e = H0 + H * (1 - (j + .5) / 60); for (let i = 0; i < 220; i++) { const d = D0 + (i + .5) / 220 * span, v = e < 1500 || e > 2800 ? 0 : cloudAt(c.x + sx * d, e, c.z + sz * d, Cw), k = (j * 220 + i) * 4, u = ss(0, .55, v), f = Math.exp(-Math.max(e - 60, 0) / U.uFogP.value.w) * .30; m.data[k] = 24 + 215 * u + 60 * f; m.data[k + 1] = 40 + 205 * u + 90 * f; m.data[k + 2] = 62 + 190 * u + 110 * f; m.data[k + 3] = 236; } } q.putImageData(m, 0, 0); }
  g.imageSmoothingEnabled = true; g.drawImage(sl, x, y, w, h); g.strokeStyle = 'rgba(255,255,255,.25)'; g.lineWidth = 1; g.strokeRect(x, y, w, h);
  for (const e of [1500, 2800]) { ln(g, [x, Y(e)], [x + w, Y(e)], 'rgba(255,255,255,.45)', 1, [4, 4]); tx(g, e.toLocaleString() + 'm', x + w - 6, Y(e) - 8, { size: 11, al: 'right', bg: 0, c: DIM }); }
  g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.fillStyle = '#4d5a3a'; g.beginPath(); g.moveTo(x, y + h); for (let i = 0; i <= 60; i++) { const d = D0 + i / 60 * span; g.lineTo(X(d), Y(G.heightAt(c.x + sx * d, c.z + sz * d))); } g.lineTo(x + w, y + h); g.fill(); g.restore();
  tx(g, o.t ?? '断面：いまの雲を、同じ密度の式で計算', x + 10, y + 13, { size: 12, bg: 0 }); return { X, Y, c, sx, sz }; }

const DRAW = {
  // 視線一本を横から見る。点ひとつが 1 ステップ
  ray(g) {
    const q = P.ray; if (!q) return; const R = q.R ??= ray(q.eye ?? EYE, q.hit ?? HIT), N = E.Q.vol, A = march(R.d[1], R.t, R.sky, N, true), Q = march(R.d[1], R.t, R.sky, N, false), m = q.alloc ?? 1, seen = Math.ceil(clamp(q.n ?? 1) * N), end = q.end ?? A.tMax;
    const S = []; let T = 1; for (let i = 0; i < N; i++) { const t0 = mix(Q.r[i][0], A.r[i][0], m), t1 = mix(Q.r[i][1], A.r[i][1], m), t = (t0 + t1) / 2, p = at(R, t), [a, b] = fogAt(...p), s = a + b, e = Math.exp(-s * (t1 - t0)); S.push({ t, t0, t1, p, s, T, c: T * (1 - e), low: q.near ? t < A.ts : p[1] - terr(p[0], p[2])[1] < 100 }); T *= e; }
    wline(g, R.o, at(R, Math.min(end, R.t)), 'rgba(255,255,255,.55)', 1.5);
    const e0 = pj(R.o); if (e0.on !== false) { dot(g, e0.x, e0.y, 7, CY, 1); tx(g, '視点', e0.x + 14, e0.y - 16, { size: 14, c: CY }); }
    let inL = 0; S.forEach((s, i) => { if (s.low) inL++; if (i >= seen || s.t > end) return; const p = pj(s.p); if (p.on === false) return; const last = i === seen - 1 && seen < N; dot(g, p.x, p.y, last ? 9 : 4.6, s.low ? OR : CY, 1); });
    const h = pj(at(R, R.t)); if (!R.sky && h.on !== false) { ln(g, [h.x - 9, h.y], [h.x + 9, h.y], INK, 2); ln(g, [h.x, h.y - 9], [h.x, h.y + 9], INK, 2); tx(g, `地表 ${Math.round(R.t).toLocaleString()} m 先`, h.x + 14, h.y + 18, { size: 13 }); }
    // 視線に沿った密度と透過率
    if (q.graph !== 0) { const Z = { ...area() }, w = Math.min(470, g.w * .32), top = Z.y; if (q.low) Z.x += 300; const b = [Z.x + 34, top + 78, w, 130], far = Math.min(end, R.t); panel(g, Z.x, top, w + 62, 252, 'この視線の上の値（CPU で同じ式を計算）'); const mx = Math.max(.002, ...S.map((s) => s.s)), X = (t) => b[0] + t / far * w, Y = (v) => b[1] + b[3] * (1 - v);
      axes(g, b, '視点からの距離', '', [[0, '0'], [far / 2, Math.round(far / 2) + 'm'], [far, Math.round(far) + 'm']], [[0, '0'], [1, '1']], X, Y);
      S.forEach((s, i) => { if (i >= seen || s.t > far) return; g.fillStyle = s.low ? 'rgba(255,171,61,.75)' : 'rgba(111,208,255,.6)'; const x0 = X(s.t0), x1 = X(Math.min(far, s.t1)); g.fillRect(x0, Y(s.s / mx), Math.max(1, x1 - x0 - 1), b[1] + b[3] - Y(s.s / mx)); });
      g.strokeStyle = INK; g.lineWidth = 2.5; g.beginPath(); S.slice(0, seen).forEach((s, i) => { if (s.t > far) return; i ? g.lineTo(X(s.t), Y(s.T)) : g.moveTo(X(0), Y(1)); }); g.stroke(); const s = S[Math.max(0, seen - 1)]; tx(g, `棒：密度 σ（最大 ${mx.toFixed(4)} /m）`, Z.x + 14, top + 44, { size: 13, bg: 0, c: OR }); tx(g, `線：透過率 T（いま ${s.T.toFixed(2)}）`, Z.x + 14 + w * .55, top + 44, { size: 13, bg: 0 }); }
    if (q.count) { tx(g, `地表 100m の層の中： ${inL} / ${N} 点`, g.w * .5, area().y + 14, { al: 'center', size: 22, c: OR }); }
    P.ray.info = { inL, N, T };
  },
  // 視点を外から見た時の、froxel との違い
  froxel(g) { const k = P.frox ?? 0; if (k <= 0) return; const e = wp(EYE), c = wp(HIT), f = [c[0] - e[0], c[1] - e[1], c[2] - e[2]], l = Math.hypot(...f); f.forEach((v, i) => f[i] /= l); const r = [-f[2], 0, f[0]], rl = Math.hypot(...r); r.forEach((v, i) => r[i] /= rl); const u = [r[1] * f[2] - r[2] * f[1], r[2] * f[0] - r[0] * f[2], r[0] * f[1] - r[1] * f[0]], th = Math.tan(21 * Math.PI / 180) * .55, tw = th * 16 / 9;
    const q = (a, b, d) => [0, 1, 2].map((i) => e[i] + (f[i] + r[i] * a * tw + u[i] * b * th) * d); g.globalAlpha = k * .75; const Z = 9, far = 1300; for (let z = 1; z <= Z; z++) { const d = far * (z / Z) ** 1.8, d0 = far * ((z - 1) / Z) ** 1.8; for (let i = 0; i <= 6; i++) { const a = i / 3 - 1; wline(g, q(a, -1, d), q(a, 1, d), GY, 1); if (i % 6 === 0) { wline(g, q(a, -1, d0), q(a, -1, d), GY, 1); wline(g, q(a, 1, d0), q(a, 1, d), GY, 1); } } for (let j = 0; j <= 4; j++) wline(g, q(-1, j / 2 - 1, d), q(1, j / 2 - 1, d), GY, 1); } g.globalAlpha = 1;
    const p = pj(q(0, 1, far)); tx(g, 'froxel：視錐を区切った 3D テクスチャ（本作は持たない）', p.x, p.y - 26, { size: 14, c: '#c9ced3', al: 'center' }); },
  // 画質ごとの体積バッファの大きさと歩数
  table(g) { const L = P.table; if (!L) return; const x = area().x, y = area().y, w = Math.min(690, g.w * .56), rh = Math.min(92, (area().h - 62) / 4); panel(g, x, y, w, rh * 4 + 62, '体積パスの解像度と歩数（1920×1080、画素比 1 の時）');
    QT.forEach(([id, q], i) => { const a = seg(L, i * .16, i * .16 + .2); if (a <= 0) return; g.globalAlpha = a; const W = Math.round(1920 * q.scale), H = Math.round(1080 * q.scale), vw = Math.ceil(W / q.volDiv), vh = Math.ceil(H / q.volDiv), Y = y + 36 + i * rh, on = q.vol === E.Q.vol && q.volDiv === E.Q.volDiv, s = (rh - 12) / 1512, cx = x + 86;
      if (on) { g.fillStyle = 'rgba(255,171,61,.14)'; g.fillRect(x + 6, Y - 2, w - 12, rh - 4); } tx(g, q.name, x + 20, Y + rh / 2 - 6, { size: 18, bg: 0, c: on ? OR : INK });
      g.strokeStyle = GY; g.lineWidth = 1; g.strokeRect(cx, Y + 2, W * s, H * s); g.fillStyle = on ? 'rgba(255,171,61,.8)' : 'rgba(111,208,255,.55)'; g.fillRect(cx, Y + 2, vw * s * a, vh * s * a);
      tx(g, `${vw}×${vh}`, x + 226, Y + 16, { size: 17, bg: 0, mono: 1 }); tx(g, `内部 ${W}×${H} の 1/${q.volDiv}`, x + 226, Y + 40, { size: 12, bg: 0, c: DIM });
      for (let k = 0; k < q.vol * a; k++) { g.fillStyle = CY; g.fillRect(x + 404 + (k % 40) * 5, Y + 8 + (k / 40 | 0) * 7, 3, 5); } for (let k = 0; k < q.clouds * a; k++) { g.fillStyle = INK; g.fillRect(x + 404 + (k % 40) * 5, Y + 32, 3, 5); } tx(g, `霧 ${q.vol} 歩　雲 ${q.clouds || 'なし'}${q.clouds ? ' 歩' : ''}`, x + 404, Y + 50, { size: 12, bg: 0, c: DIM }); g.globalAlpha = 1; });
    tx(g, `この画面：体積バッファ ${E.b.vol.width}×${E.b.vol.height}　RGBA16F`, x + 20, y + rh * 4 + 44, { size: 13, bg: 0, c: OR }); },
  split(g) { const s = say(P.lab); if (s) divider(g, s[0], s[1]); if (P.lens) for (const [fx, fy, bx, t, z = 1] of P.lens) loupe(g, fx * g.w, fy * g.h, (P.lensW ?? 80) * z, [bx * g.w, area().y + 44, g.w * .20 * z, g.h * .26 * z], t, bx > .5 ? OR : INK); },
  // 積み上げの札
  layers(g) { const D = P.lay; if (!D) return; const n = [['霞', D[0], 'σ 最大 ' + U.uFogP.value.x.toExponential(1)], ['朝霧', D[1], '濃さ ' + U.uFogP.value.y.toFixed(4)], ['硝煙', D[2], '係数 0.021 /m'], ['土煙', D[3], '係数 0.022 /m'], ['雲', D[4], '1,500〜2,800m'], ['雲の影', D[5], '地面と霧へ']], w = Math.min(158, (area().w - 40) / 6 - 8);
    n.forEach(([a, k, s], i) => { const x = area().x + i * (w + 8), y = area().y; g.globalAlpha = .35 + .65 * k; panel(g, x, y, w, 52); g.fillStyle = k > .99 ? CY : OR; g.fillRect(x, y + 48, w * k, 4); tx(g, a, x + 12, y + 17, { size: 16, bg: 0, c: k > 0 && k < 1 ? OR : INK }); tx(g, s, x + 12, y + 36, { size: 11, bg: 0, c: DIM }); g.globalAlpha = 1; }); },
  // 位相関数。前方の山と、いまの視線と太陽の角度
  phase(g) { const k = P.phase; if (!k) return; const hg = (m, q) => .0796 * (1 - q * q) / (1 + q * q - 2 * q * m) ** 1.5, f = (m) => mix(.0796, hg(m, .62) * .65 + hg(m, -.15) * .35, P.hg), x = area().x + 170, y = area().y + 118, s = 250; panel(g, x - 170, y - 118, 440, 236, '位相関数：光の来た向きに対して、どの向きへ散るか');
    ln(g, [x - 112, y + 10], [x - 34, y + 10], '#ffd98a', 2); tx(g, '日の光', x - 150, y - 8, { size: 12, bg: 0, c: '#ffd98a' }); g.strokeStyle = GY; g.setLineDash([3, 4]); g.beginPath(); g.arc(x, y + 10, s * .0796, 0, 7); g.stroke(); g.setLineDash([]); g.beginPath(); for (let i = 0; i <= 120; i++) { const a = i / 120 * Math.PI * 2, r = f(Math.cos(a)) * s; g.lineTo(x + Math.cos(a) * r, y + 10 + Math.sin(a) * r); } g.fillStyle = 'rgba(255,171,61,.30)'; g.strokeStyle = OR; g.lineWidth = 2; g.fill(); g.stroke();
    const d = E.camera.getWorldDirection(new G.T3.Vector3()), m = d.dot(U.uSunDir.value), a = Math.acos(clamp(m, -1, 1)), r = f(m) * s; ln(g, [x, y + 10], [x + Math.cos(a) * (r + 16), y + 10 - Math.sin(a) * (r + 16)], CY, 2.5); tx(g, `画面の中央：太陽と ${Math.round(a * 180 / Math.PI)}°　p = ${f(m).toFixed(3)}`, x - 154, y + 100, { size: 13, bg: 0, c: CY }); tx(g, '破線：等方（1/4π）', x + 120, y - 74, { size: 11, bg: 0, c: DIM }); },
  // 硝煙の密度マップ
  smoke(g) { const s = P.smk; if (!s || s < .5) return; const Z = area(), w = Math.min(520, g.w * .34), h = w * .62, x = Z.x, y = Z.y + 28, T = U.uTerrInfo.value, cx = -2560, cz = -260, rw = 2600, rh = rw * .62, u = (X) => X / T.x + .5, v = (z) => z / T.y + .5;
    const pp = K.pip(g, E.smokeRT.texture, [x, y, w, h], '硝煙の密度マップ：戦場の 2.6km 分を拡大', { mode: 'r', gain: .9, uv: [u(cx - rw / 2), v(cz + rh / 2), u(cx + rw / 2), v(cz - rh / 2)], sub: '全体 2048×1306　RGBA16F' });
    const A = G.troops.smoke.g.attributes, now = G.play.gameT; let n = 0, best = 1e9, q = null; for (let i = 0; i < A.aBirth.count; i++) { const a = now - A.aBirth.getX(i), b = A.aBig.getX(i); if (b > 1.9 || a <= 0 || a >= 200 + b * 300) continue; n++; const X = A.position.getX(i), Y = A.position.getZ(i), d = Math.hypot(X + 2330, Y + 160) + Math.abs(a - 25) * 4; if (d < best) { best = d; q = [X, Y]; } }
    if (q) K.link(g, pp.at((q[0] - cx) / rw + .5, (q[1] - cz) / rh + .5), [q[0], G.heightAt(...q) + 5, q[1]]); tx(g, `いま生きている煙 ${n.toLocaleString()} 個 → テクスチャ 1 枚`, x + 8, y + h + 36, { size: 15, c: OR }); },
  // ノイズの断面 3 枚
  noise(g, now) { const s = P.nz; if (!s) return; const n = 64, w = Math.min(170, g.w * .12), X0 = area().x, Y0 = area().y, z = Math.floor(now * (now > 1e5 ? .004 : 4)) & 63, T = [['R：7,800m', s[0], '×0.68'], ['G：2,700m', s[1], '×0.32'], ['B：620m', s[2], '縁を −0.10']]; panel(g, X0, Y0, w * 3 + 56, w + 78, '64³ の 3D ノイズ 1 枚（奥行きを送りながら表示）');
    T.forEach(([t, k, m], c) => { const cv = NC[c] ??= Object.assign(document.createElement('canvas'), { width: n, height: n }), q = cv.getContext('2d'), I = q.createImageData(n, n); for (let i = 0; i < n * n; i++) { const v = nz[(z * n * n + i) * 4 + c]; I.data[i * 4] = I.data[i * 4 + 1] = I.data[i * 4 + 2] = v; I.data[i * 4 + 3] = 255; } q.putImageData(I, 0, 0); const x = X0 + 14 + c * (w + 14), y = Y0 + 34; g.globalAlpha = .25 + .75 * k; g.drawImage(cv, x, y, w, w); g.globalAlpha = 1; g.strokeStyle = k > .5 ? OR : GY; g.lineWidth = 2; g.strokeRect(x, y, w, w); tx(g, t, x, y + w + 14, { size: 12, bg: 0, c: k > .5 ? OR : DIM }); tx(g, m, x, y + w + 30, { size: 11, bg: 0, c: DIM }); }); },
  // 雲の断面と、一本の視線
  cut(g) { const s = P.cut; if (!s) return; const w = Math.min(720, g.w * .58), h = w * (s.taps ? .36 : .25), x = s.right ? area().x + area().w - w - (s.shape ? 118 : 0) : area().x, y = area().y, f = E.camera.getWorldDirection(new G.T3.Vector3()), a = s.az ?? Math.atan2(f.x, f.z), span = s.taps ? 5200 : 14000, S = slice(g, [x, y, w, h], a, span, s), el = s.el ?? .22;
    if (s.shape) { const X = (v) => x + w + 14 + v * 90; panel(g, x + w + 6, y, 112, h); g.strokeStyle = OR; g.lineWidth = 2.5; g.beginPath(); for (let e = 1500; e <= 2800; e += 20) { const q = (e - 1500) / 1300; g.lineTo(X(ss(0, .18, q) * (1 - ss(.35, 1, q))), S.Y(e)); } g.stroke(); tx(g, '高さの山形', x + w + 16, y + h - 14, { size: 12, bg: 0, c: OR }); }
    if (s.ray) { const n = Math.round(P.cst), a0 = (1500 - S.c.y) / Math.sin(el), b0 = Math.min((2800 - S.c.y) / Math.sin(el), a0 + 14000), ch = Math.cos(el), sh = Math.sin(el), pt = (t) => [S.X(t * ch), S.Y(S.c.y + t * sh)]; ln(g, pt(0), pt(b0), 'rgba(255,255,255,.4)', 1); const q = march(sh, 26000, true, E.Q.vol).r; for (const [t0, t1] of q) { const t = (t0 + t1) / 2; if (t > P.far || t > b0) continue; const p = pt(t); dot(g, p[0], p[1], 2.4, CY); } for (let i = 0; i < n; i++) { const t = a0 + (i + .5) * (b0 - a0) / n; if (t > P.far) continue; const p = pt(t), d = cloudAt(S.c.x + S.sx * t * ch, S.c.y + t * sh, S.c.z + S.sz * t * ch); dot(g, p[0], p[1], 3.6, d > 0 ? OR : GY, d > 0); } tx(g, `水色＝霧の ${E.Q.vol} 点　橙＝雲に当たった点　灰＝空振り`, x + 10, y + h + 16, { size: 12, c: INK }); if (P.far < 1e5) { const p = pt(Math.min(P.far, b0)); dot(g, p[0], p[1], 6, INK, 1); tx(g, `${(Math.min(P.far, b0) / 1000).toFixed(1)} km`, p[0] + 12, p[1] + 14, { size: 13 }); } }
    if (s.taps) { const D = U.uSunDir.value, hh = Math.hypot(D.x, D.z); let bx = 3000, by = 1800, bd = 0; for (let d = s.d0 + 400; d < s.d0 + 3600; d += 200) { const v = cloudAt(S.c.x + S.sx * d, 1850, S.c.z + S.sz * d); if (v > bd) { bd = v; bx = d; by = 1850; } } let od = 0; const p0 = [S.X(bx), S.Y(by)]; for (let j = 0; j < 4 * clamp(s.taps); j++) { const t = 60 + j * j * 85, d = bx + hh * t, e = by + D.y * t, v = cloudAt(S.c.x + S.sx * d, e, S.c.z + S.sz * d); od += v * (60 + j * 85); const p = [S.X(d), S.Y(e)]; ln(g, p0, p, '#ffd98a', 1.5); dot(g, p[0], p[1], 6, '#ffd98a', 1); } dot(g, p0[0], p0[1], 8, OR, 1); tx(g, `橙＝照らす点　黄＝太陽側の 4 点（60・145・400・825m）　光路の密度 ${od.toFixed(0)} → 届く光 ${Math.exp(-od * .011).toFixed(2)}`, x + 10, y + h + 16, { size: 12 }); } },
  // 雲の影：地面の点から太陽の向きへ、高さ 2,050m の一点
  shadowRay(g, now) { const k = P.srk; if (!k) return; const D = U.uSunDir.value, L = [[-2650, -500], [-2100, -900], [-1700, -300], [-2300, 0], [-1500, -1000]]; L.forEach(([x, z], i) => { const a = clamp(k * 5 - i); if (a <= 0) return; const y = G.heightAt(x, z), t = (2050 - y) / Math.max(D.y, .12), q = [x + D.x * t, 2050, z + D.z * t], m = [x + D.x * t * a, y + D.y * t * a, z + D.z * t * a], v = cloudAt(...q), l = mix(1, Math.exp(-v * 2.6), U.uCloud.value.y); wline(g, [x, y, z], m, 'rgba(255,217,138,.8)', 1.5, [5, 5]); const p = pj([x, y, z]), r = pj(q); if (p.on !== false) { dot(g, p.x, p.y, 6, OR, 1); if (a >= 1) tx(g, `日なた ${(l * 100).toFixed(0)}%`, p.x + 12, p.y + 12, { size: 13, c: l > .8 ? '#ffd98a' : '#9fc4e8' }); } if (a >= 1 && r.on !== false) { dot(g, r.x, r.y, 5, INK, 1); if (i === 0) tx(g, '高さ 2,050m の一点だけを読む', r.x + 12, r.y, { size: 13 }); } }); },
  // 4 点アップサンプルの重み
  weight(g) { const k = P.wgt; if (!k) return; const x = area().x, y = area().y, w = 440; panel(g, x, y, w + 20, 236, '重み ＝ 双線形 ÷ (0.02 ＋ |奥行きの差| ÷ 奥行き)'); const z = 12, c = [[0, 12.1], [1, 12.4], [2, 11.9], [3, mix(12.2, 180, seg(k, .25, .55))]], fx = .55, fy = .5, W = c.map(([i, q]) => ((i & 1) ? fx : 1 - fx) * ((i >> 1) ? fy : 1 - fy) / (.02 + Math.abs(q - z) / z) + 1e-5), s = W.reduce((a, b) => a + b), B = c.map(([i]) => ((i & 1) ? fx : 1 - fx) * ((i >> 1) ? fy : 1 - fy));
    c.forEach(([i, q], n) => { const cx = x + 26 + (i & 1) * 84, cy = y + 44 + (i >> 1) * 84, far = q > 30; g.fillStyle = far ? 'rgba(141,145,150,.55)' : 'rgba(255,171,61,.65)'; g.globalAlpha = .25 + .75 * W[n] / s; g.fillRect(cx, cy, 78, 78); g.globalAlpha = 1; tx(g, `${q.toFixed(1)}m`, cx + 39, cy + 26, { al: 'center', size: 13, bg: 0 }); tx(g, `${(W[n] / s * 100).toFixed(0)}%`, cx + 39, cy + 50, { al: 'center', size: 18, bg: 0, c: far ? GY : INK }); }); dot(g, x + 26 + 81 * 1.05, y + 44 + 81, 6, CY, 1); tx(g, '描く画素：12m', x + 210, y + 60, { size: 13, bg: 0, c: CY }); tx(g, '灰：奥の画素だけ、重みが消える', x + 210, y + 86, { size: 12, bg: 0, c: DIM }); tx(g, `双線形のままなら ${(B[3] * 100).toFixed(0)}% 混ざる`, x + 210, y + 110, { size: 12, bg: 0, c: DIM }); tx(g, '（説明用の奥行き。式は実物）', x + 210, y + 134, { size: 11, bg: 0, c: DIM }); },
};
const NC = [];


// ───────── 出典（kai/refs.json から） ─────────
const REF = {
  "wronski-fog": {"title": "Volumetric Fog: Unified Compute Shader-Based Solution to Atmospheric Scattering", "who": "Bartłomiej Wroński（Ubisoft Montreal）", "where": "SIGGRAPH 2014, Advances in Real-Time Rendering", "url": "https://www.advances.realtimerendering.com/s2014/wronski/bwronski_volumetric_fog_siggraph2014.pdf", "same": "密度と照明を分けて考え、Henyey–Greenstein と影を掛けながら前から後ろへ積算する。", "diff": "本作は froxel を持たず、画素ごとに直接レイマーチする（WebGL2 に compute が無い）。到達は 15km。そのため深度の段差が出るので4点の深度考慮アップサンプルが要り、透明物には別に透過率を渡す必要がある。", "ok": true},
  "hillaire15": {"title": "Physically Based and Unified Volumetric Rendering in Frostbite", "who": "Sébastien Hillaire（EA/Frostbite）", "where": "SIGGRAPH 2015, Advances in Real-Time Rendering", "url": "https://www.slideshare.net/DICEStudio/physically-based-and-unified-volumetric-rendering-in-frostbite", "same": "積分の形が同じ。本作の L += T·S·(1−e^(−σ·ds)); T *= e^(−σ·ds) は、S を「σt で割り済みの散乱（アルベド×光）」と読めば同じ式。", "diff": "froxel ではなく視線ごとの直接マーチ。霧の専用の時間方向の再利用は無く、最終画の TAA に任せる。σ は無彩色のスカラー（色はアルベド側だけ）。", "ok": true},
  "schneider15": {"title": "The Real-time Volumetric Cloudscapes of Horizon: Zero Dawn", "who": "Andrew Schneider, Nathan Vos（Guerrilla Games）", "where": "SIGGRAPH 2015, Advances in Real-Time Rendering", "url": "https://www.advances.realtimerendering.com/s2015/The%20Real-time%20Volumetric%20Cloudscapes%20of%20Horizon%20-%20Zero%20Dawn%20-%20ARTR.pdf", "same": "高さの山形×ノイズから雲量を引いて形を作り、縁を細かいノイズで削る。太陽側へ数点の光のマーチ、Beer と powder と HG。", "diff": "本作は 64³ のノイズ1枚を 7,800／2,700／620m の3つの大きさで引く。天候マップもカールも無い。光は4点で一直線上（円錐に散らさない）。powder は太陽側の光学的深さではなく、その点の密度から 1−.6·e^(−7·密度) として掛ける別の式。粗い刻みと細かい刻みの切り替えと専用の再投影は無い。", "ok": true},
  "oz-volumes": {"title": "Oz: The Great and Volumetric", "who": "Magnus Wrenninge, Chris Kulla, Viktor Lundqvist（Sony Pictures Imageworks）", "where": "SIGGRAPH 2013 Talks", "url": "https://fpsunflower.github.io/ckulla/data/oz_volumes.pdf", "same": "本作の雲の e^(−.011·od)+.28·e^(−.0028·od) は、消散を約1/4、寄与を .28 にした2オクターブ目を足した形になっている。", "diff": "本作は2段だけで、位相関数は両方に同じ物を掛ける（c に当たる処理が無い）。", "ok": true},
  "toft-clouds": {"title": "Optimisations for Real-Time Volumetric Cloudscapes", "who": "Alastair Toft, Huw Bowles, Daniel Zimmermann（Studio Gobo）", "where": "arXiv:1609.05344（2016）", "url": "https://ar5iv.labs.arxiv.org/html/1609.05344", "same": "本作の雲とほぼ同じ組み合わせ：少ないステップ（14/24/40）、画素ごとの揺らし、解析的な積分、ハーフレゾ、専用の再投影なし。", "diff": "あちらは低解像度のバッファに TAA を掛ける。本作は合成後の全体に一度だけ掛ける。", "ok": true},
  "gems3-offscreen": {"title": "High-Speed, Off-Screen Particles", "who": "Iain Cantlay（NVIDIA）", "where": "GPU Gems 3, Chapter 23（2007）", "url": "https://developer.nvidia.com/gpugems/gpugems3/part-iv-image-effects/chapter-23-high-speed-screen-particles", "same": "低解像度の散乱光+透過率を RGBA に持ち、合成時に c·α+rgb とする。", "diff": "本作は縁の描き直しをせず、深度の近い画素に重みを寄せる4点のアップサンプルで済ませる。", "ok": true},
  "gjoel-upsample": {"title": "Depth-aware upsampling（thoughtdumpspace）", "who": "Mikkel Gjoel", "where": "個人サイト", "url": "https://pixelmager.github.io/depth_aware_upsampling/upsampling", "same": "深度差の逆数の重み+4点。", "diff": "本作は双線形の4点を固定で使い、乱数で散らさない。そのため、この資料の言う「近傍が4値しか無く TAA が履歴を捨てる」弱点が、そのまま当てはまる。", "ok": true},
  "ign": {"title": "Interleaved Gradient Noise: A Different Kind of Low Discrepancy Sequence", "who": "demofox", "where": "The blog at the bottom of the sea（2022）", "url": "https://blog.demofox.org/2022/01/01/interleaved-gradient-noise-a-different-kind-of-low-discrepancy-sequence/", "same": "本作の ign() と、定数も時間のずらし（5.588238×(frame mod 64)）も同じ。影・AO・霧・LOD のディザ・被写界深度・動きぼけの乱数に使う。", "diff": "最終段の階調のディザにも同じ関数を使う。blue noise のテクスチャは持たない。", "ok": true},
  "nubis3": {"title": "Nubis³（Nubis Cubed）", "who": "Andrew Schneider（Guerrilla）", "where": "SIGGRAPH 2023, Advances in Real-Time Rendering", "url": "https://www.guerrilla-games.com/read/nubis-cubed", "same": "", "diff": "本作は2015年型の「見上げる層」のままで、中へ入れない。", "ok": false},
};
const refs = (...k) => k.map((x) => REF[x]);

// ───────── 章 ─────────
const LG = [['霧の層に入った点', 'hot'], ['層の外の点', 'in']];
const FOGCAM = { cam: [-3399, 260, 448], look: [-1583, 0, -551] };
const NOFOG = [0, 0, 0, 0];
const chapters = [
{ id: '6-1', title: 'スクリーン空間のレイマーチ', question: '霧を溜める 3D のグリッドを持たずに、どう描くか。', answer: '画素ごとに視線を進め、空気の濃さをその場で測って足す。',
  scene: { t: 7.6, at: O, ...FOGCAM, fov: 42, play: true, rate: 1.6, weather: null },
  beats: [
    B({ lead: '盆地に溜まる、朝の霧', text: '霧・硝煙・土煙・雲は、一本のフルスクリーンパス（VOL_FS）がまとめて描く。それを丸ごと外すと、右のように澄んだ朝の盆地だけが残る。', sec: 10, cam: [-3300, 215, 380], look: [-1583, 0, -551], draw: 'split' }, (k) => ({ split: k < .35 ? 0 : k < .92 ? 1 - seg(k, .35, .6) * .55 + seg(k, .75, .92) * .55 : 1, fog: k < .35 ? 1 : 0, lab: k > .36 && k < .9 ? ['完成画', '体積パスを外した画'] : null })),
    B({ lead: '霧だけなら、半分の細かさで足りる', text: '背景は体積パスの出力だけ。バッファは「最高」で内部解像度の縦横 1/2、44 ステップ。「極」だけは等倍で 80 ステップ。粗さは深度つきアップサンプルと TAA が補う。', sec: 11, cam: [-3180, 200, 300], look: [-1583, 0, -551], draw: 'table' }, (k) => ({ surf: 1 - seg(k, 0, .2) + seg(k, .85, 1), table: Math.min(1, k * 1.6) })),
    B({ lead: '一本の視線の上で、空気を測る', text: '一画素の視線を横から見た図。点の一つが 1 ステップで、密度の合計 σ と影を調べ、散乱光 S(1−e^(−σds)) を足し、透過率 T を減らす。', sec: 14, cam: SIDE, look: SIDEAT, draw: 'ray', legend: LG, big: [() => String(Math.round(E.Q.vol)), 'ステップ／画素'] }, (k) => ({ ray: { n: seg(k, .35, .95), graph: k > .3 ? 1 : 0, low: 1 } })),
    B({ lead: '同じ計算を、手前から奥へ 15km', text: '積分の終点を手前から奥へ動かした画。T が 0.004 を切れば残りは見えないので打ち切る。空の画素も含めて 15km が霧の上限になる。', sec: 10, cam: FOGCAM.cam, look: FOGCAM.look, draw: 'far' }, (k) => ({ far: 60 * 250 ** seg(k, .25, .85), surf: .35 + .65 * seg(k, .8, 1) })),
    B({ lead: 'froxel との違いは、溜めないこと', text: 'froxel は視錐を 3D テクスチャに区切り、散乱と影を一度書いて使い回す。本作は WebGL2 で compute が無く、15km まで届かせたいので、画素ごとに直接進む。', sec: 11, cam: [-3560, 420, -980], look: [-2600, 60, 60], draw: 'froxel' }, (k) => ({ frox: seg(k, .2, .5), ray: { n: seg(k, .5, .9), graph: 0 } })),
    B({ lead: '回数を減らすと、粒と縞が出る', text: '粒が見えるように TAA の履歴を切り、右だけ歩数を変えている。開始位置は画素とフレームごとの IGN で散らしてあり、普段はこの粒を TAA が均す。', sec: 12, cam: [-3230, 190, 330], look: [-1583, 0, -551], draw: 'split', knobs: ['steps'], sweep: { knob: 'steps', from: 4, to: 60 } }, (k) => ({ split: .5, notaa: k < .88, lab: () => [`本編の ${E.Q.vol} 歩` + (P.notaa ? '（TAA なし）' : ''), `${Math.round(P.steps)} 歩` + (P.notaa ? '（TAA なし）' : '')], lens: [[.40, .56, .05, '左の拡大'], [.60, .56, .74, '右の拡大']].slice(1) })),
  ],
  numbers: [['歩数（軽量・高・最高・極）', '14・28・44・80', 'engine.js PRESETS_Q の vol'], ['体積バッファの分母', '1/3・1/2・1/2・1/1', 'PRESETS_Q の volDiv（内部解像度に対する縦横）'], ['内部解像度の倍率', '0.7・1.0・1.0・1.4', 'PRESETS_Q の scale'], ['画素比の上限', '1・1・1.5・2', 'PRESETS_Q の maxPR'], ['霧の最大距離', '15,000 m', 'VOL_FS の tMax'], ['打ち切り', 'T < 0.004', 'VOL_FS'], ['1 歩あたりの影', 'CSM 1 点＋雲の影 1 点', 'shadow1()・cloudShadow0()'], ['形式', 'RGBA16F 1 枚', 'makeBufs() の vol']],
  code: { file: 'engine.js', title: 'ステップ内の解析積分', text: `float sg=hz+mist+smo+dust; if(sg<1e-7) continue;\nfloat sh=shadow1(p)*cloudShadow0(p,uSunDir);\n…\nvec3 S=col*(uSunCol*sh*pm*3.3*beer+mix(hor*.9,amb,.55)*.82*…);\nfloat a=exp(-sg*ds);\nL+=T*S*(1.-a);   // ∫σS·e^(-σt)dt を ds の中で解いた形\nT*=a; if(T<.004){T=0.;break;}` },
  refs: refs('wronski-fog', 'hillaire15', 'ign'), limits: '2014 年の froxel 方式の到達は 50〜128m で、本作の 15km とは狙いが違う。専用の時間方向の再利用（前フレームの体積バッファの再投影）は持たない。ジッターだけを毎フレーム変え、収束は画面全体の TAA に任せる。そのため、速い移動・遮蔽の解除・動く煙では履歴が使えず、粒が見える。フル解像度の半透明物から任意の奥行きの霧を引けないのも froxel に劣る点。利点は、3D テクスチャの奥行き解像度に縛られず 15km まで同じ式で届くこと。' },

{ id: '6-2', title: 'サンプルをどこに置くか', question: '厚さ数十メートルの霧を、44 点で取りこぼさないためには。', answer: '見下ろす視線では、歩数の約 7 割を地表近くの層へ集める。',
  scene: { t: 7.6, at: O, cam: SIDE, look: SIDEAT, fov: 42, play: true, rate: 1.6, weather: null },
  beats: [
    B({ lead: 'そのまま刻むと、霧に点が届かない', text: '横から見た一本の視線。距離だけで決めた配分では、手前の澄んだ空気に点が集まり、肝心の地表の層には少ししか入らない。橙が層の中の点。', sec: 10, cam: [-3310, 180, -1110], look: SIDEAT, draw: 'ray', legend: LG }, (k) => ({ ray: { alloc: 0, n: seg(k, .05, .6), count: 1 } })),
    B({ lead: '点を、霧のある所へ集める', text: '地表の交点から高さ 100m ぶんを low＝100/−dir.y で求め、歩数の 28% を手前、残り 72% をその区間へ置く。同じ 44 点のまま、層の中の点が増える。', sec: 11, cam: [-3345, 200, -1130], look: [-2700, 95, 30], draw: 'ray', legend: LG }, (k) => ({ ray: { alloc: seg(k, .2, .7), n: 1, count: 1 } })),
    B({ lead: '同じ回数で、これだけ違う', text: '左が本編、右は配分を外した版で、歩数は同じ。右は一歩が霧の層に対して長すぎるので粒が増える。差が見えるように、TAA の履歴は切ってある。', sec: 12, cam: FOGCAM.cam, look: [-1900, 0, -300], draw: 'split' }, (k) => ({ split: osc(k, .5, .3), alloc: 0, notaa: k < .85, lab: () => ['地表へ配分（本編）', '配分なし' + (P.notaa ? '' : '（TAA あり）')], lens: [[P?.split - .10 || .4, .56, .03, '左の拡大'], [(P?.split ?? .5) + .10, .56, .74, '右の拡大']] })),
    B({ lead: '見上げる視線は、足もとを先に刻む', text: '空の画素は逆に、足もとの土煙の層を抜けるまで（高さ 34m ぶん、20〜700m）へ歩数の 34% を置く。粗いままだと空にディザの網点が出る。', sec: 11, cam: [-3230, 150, -520], look: [-3060, 130, 240], draw: 'ray', legend: [['先に刻む区間の点', 'hot'], ['その先の点', 'in']] }, (k) => ({ ray: { eye: [-3399, 14, 300], hit: [-1950, 420, 40], alloc: seg(k, .35, .75), n: seg(k, 0, .3), end: 1000, graph: 0, near: 1 } })),
    B({ lead: '全部の画素で、置き場所を選び直す', text: '配分は視線の傾きだけで決め、地形の起伏は見ない。斜面や、山を水平に見る視線では層の長さを見誤る。その時は距離の二乗に寄せた配分へ戻る。', sec: 9, cam: FOGCAM.cam, look: FOGCAM.look, draw: 'split' }, () => ({})),
  ],
  numbers: [['見下ろす時の配分', '手前 28%・層 72%', 'VOL_FS の n1'], ['層とみなす高さ', '100 m', 'VOL_FS の low'], ['配分をやめる条件', '層の外が全長の 30% 未満', 'tMax-low<tMax*.3'], ['見上げる時の配分', '最初の 34m ぶんへ 34%', 'VOL_FS の sky 分岐'], ['その他の配分', 't = f²×0.93 + f×0.07', 'VOL_FS のループ先頭']],
  code: { file: 'engine.js', title: '地表の層への配分', text: `float low=clamp((uBank.w>0.?64.:100.)/max(-dir.y,.012),0.,tMax),\n  ts=sky||tMax-low<tMax*.3?0.:tMax-low;\nint n1=ts>0.?int(float(N)*.28):0;\nif(sky&&dir.y>0.){\n  ts=min(clamp(34./max(dir.y,.03),20.,700.),tMax*.2);\n  n1=int(float(N)*.34);\n}` },
  refs: refs('wronski-fog'), limits: '地表が平らだと仮定した配分なので、斜面では層の長さがずれる。演出（PV）で低い霧の帯を出す場面は、この配分でも縞が残ったため歩数を 56 足している。密度に応じて歩幅を変える方式（高さ場を使った空き空間の読み飛ばしなど）は入れていない。' },

{ id: '6-3', title: '四種類の空気を混ぜる', question: '霞・霧・煙・土ぼこりを、別々に描かずに重ねるには。', answer: '一歩ごとに四つの密度を足し、色は密度の重みで混ぜる。',
  scene: { t: 8.9, at: O, cam: [-3060, 75, -330], look: [-1583, 0, -107], fov: 42, play: true, rate: 1.6, weather: null },
  beats: [
    B({ lead: '何も無い、澄んだ盆地', text: '体積パスの四つの密度と雲を、すべて 0 にした状態。地形・兵・影・大気の LUT だけが残る。ここへ空気を一種類ずつ足していく。', sec: 7, cam: [-3010, 72, -315], look: [-1583, 0, -107], draw: 'layers' }, () => ({ D: NOFOG, cst: 0, csh: 0, lay: [0, 0, 0, 0, 0, 0] })),
    B({ lead: 'まず、遠くを淡くする霞', text: '標高 60m までは一定で、そこから上は尺度 420m で指数的に薄まる。朝と夕方は係数を上げる。これだけで、重なる山の前後が分かれる。', sec: 7, cam: [-2960, 69, -300], look: [-1583, 0, -107], draw: 'layers' }, (k) => ({ D: [seg(k, .1, .6), 0, 0, 0], cst: 0, csh: 0, lay: [seg(k, .1, .6), 0, 0, 0, 0, 0] })),
    B({ lead: '低い所に溜まる、朝霧', text: '基準は地面の標高ではなく、最小値フィルタとぼかしをかけた「低い面」。だから霧は谷に溜まる。上面は 760m と 170m の二つの周期のノイズで波打つ。', sec: 8, cam: [-2910, 66, -285], look: [-1583, 0, -107], draw: 'layers' }, (k) => ({ D: [1, seg(k, .1, .6), 0, 0], cst: 0, csh: 0, lay: [1, seg(k, .1, .6), 0, 0, 0, 0] })),
    B({ lead: '撃ち合いの煙と、駆ける足の土ぼこり', text: '硝煙と土煙は、上から見た密度マップを一歩ごとに引いて足す。土煙は高さ 14m までの薄い層で、色は黄土。どちらも戦況の計算が置いた物。', sec: 9, cam: [-2860, 60, -270], look: [-1700, 0, -120], draw: 'layers' }, (k) => ({ D: [1, 1, seg(k, .05, .4), seg(k, .5, .85)], cst: 0, csh: 0, lay: [1, 1, seg(k, .05, .4), seg(k, .5, .85), 0, 0] })),
    B({ lead: '最後に、雲と、雲の影', text: '雲は同じパスの後半のループが足す。雲の影は太陽光の側に掛かるので、霧の中に明るい所と暗い所ができる。これで本編と同じ画になる。', sec: 8, cam: [-2810, 58, -260], look: [-1700, 20, -120], draw: 'layers' }, (k) => ({ cst: k > .08 ? E.Q.clouds || 14 : 0, L: [1, 1, 1, 1], csh: seg(k, .45, .8) * .55, cfog: seg(k, .45, .8), lay: [1, 1, 1, 1, seg(k, .08, .3), seg(k, .45, .8)] })),
    B({ lead: '太陽に向くほど、霧は光る', text: '位相関数は HG を二つ混ぜる（g＝0.62 を 65%、−0.15 を 35%）。等方にすると逆光の輝きが消える。前方の山は「日に向くと白む」、小さい後方の山は順光の明るさ。', sec: 12, cam: [-2790, 58, -250], look: [-1583, 0, 330], draw: 'phase', knobs: ['hg'] }, (k) => ({ phase: 1, hg: k < .3 ? 1 : osc((k - .3) / .55 > 1 ? 1 : (k - .3) / .55, 1, 0) })),
  ],
  numbers: [['霞の係数', '0.000019＋朝 0.000032＋夕 0.000026（/m。天気の倍率を掛け、朝霧の間は ＋0.00004）', 'main.js updateEnvironment'], ['朝霧の係数', '最大 0.0085（/m、ノイズ倍率の前）', 'main.js uFogP.y'], ['朝霧の厚さ', '19〜25 m（ノイズで 0.45〜1.6 倍）', 'main.js uFogP.z、VOL_FS の top'], ['硝煙・土煙の係数', '0.021・0.022', 'VOL_FS'], ['HG', 'g = 0.62（65%）、−0.15（35%）', 'VOL_FS の pm']],
  code: { file: 'engine.js', title: '密度の合成', text: `float sg=hz+mist+smo+dust; if(sg<1e-7) continue;\n…\nvec3 col=(hz*vec3(.86,.93,1.)+(mist-bank)*vec3(.97,.985,1.)\n  +bank*vec3(.70,.67,.60)\n  +smo*mix(vec3(.52,.55,.60),vec3(.76,.74,.70),lit)\n  +dust*vec3(.78,.62,.42))/sg;` },
  refs: refs('wronski-fog'), limits: '消散係数は波長によらない一つの値で、色の違いは散乱側（アルベド）だけで付けている。環境光は「地平の色と天頂側の平均」の定数で、霧の奥ほど暗くなる遮蔽は硝煙以外に無い。太陽光の 3.3 倍や環境光の 0.82 倍は、見た目で決めた係数で物理量ではない。' },

{ id: '6-4', title: '硝煙', question: '何千もの煙の塊を、一本のレイマーチに入れるには。', answer: '上から見た 2D の密度マップに潰し、読む時に高さとノイズで立体へ戻す。',
  scene: { t: 9.33, at: O, cam: [-3036, 90, -273], look: [-2310, 0, -51], fov: 42, play: true, rate: 1.6, weather: null },
  beats: [
    B({ lead: '撃つたびに、煙が残っていく', text: '撃っている組の位置に、戦況計算の 2 秒刻みで煙の塊を置く。塊は流れて広がり、200 秒（大砲は 500 秒）で消える。最大 8,000 個を位置と時刻だけで持つ。', sec: 8, cam: [-2960, 72, -250], look: [-2330, 4, -60] }),
    B({ lead: '全部の煙を、上から見た一枚の絵へ', text: '塊をガウス形の点で 2048×1306 のマップへ加算する。1 テクセルは約 5.1m。霧を進める側の費用は、煙の個数によらず一定になる。', sec: 12, cam: [-2860, 470, 160], look: [-2560, 0, -230], draw: 'smoke' }, (k) => ({ map: seg(k, .2, .5), smk: seg(k, .35, .55) })),
    B({ lead: '一枚の絵から、厚みを取り戻す', text: 'R に密度、G に密度×高さ、B に密度×厚さを足してある。割れば平均の高さと厚さが出るので、縦はガウス分布で戻す。まだ、のっぺりした塊でしかない。', sec: 10, cam: [-2990, 60, -265], look: [-2330, 6, -60], draw: 'split' }, (k) => ({ map: 1 - seg(k, 0, .3), erode: 0, sself: 0, lab: ['', '密度マップの値だけ'] })),
    B({ lead: 'ノイズで崩すと、煙になる', text: '120・37・15・6.5m の四つの周期で 3D ノイズを引き、閾値で濃い所と抜けた所に分ける。煙が濃いほど閾値を下げ、芯は残して縁だけをちぎる。', sec: 10, cam: [-2940, 56, -255], look: [-2330, 8, -60], draw: 'split' }, (k) => ({ split: 1 - seg(k, .1, .9) * .999, erode: 0, sself: 0, lab: k < .9 ? ['崩した後', '崩す前'] : null })),
    B({ lead: '煙が、煙に影を落とす', text: '太陽の側へ 7m と 28m の二点だけマップを読み、光路の濃さから減衰を求める。左が自己影あり。右は塊の表と裏が同じ明るさになり、厚みが消える。', sec: 12, cam: [-2880, 50, -240], look: [-2330, 8, -60], draw: 'split', knobs: ['sself'] }, (k) => ({ split: osc(k, .72, .28), sself: 0, lab: ['自己影あり（本編）', '自己影なし'] })),
    B({ lead: '縦には、一枚しか重ねられない', text: '同じ場所の上下に離れた煙は、平均の高さの一つの塊に混ざる。見下ろす高さでは戦いが見えるよう、最大で 52% 薄めてもいる。どちらも割り切り。', sec: 9, cam: [-2800, 120, -330], look: [-2330, 0, -60] }),
  ],
  numbers: [['密度マップ', '2048×1306、RGBA16F', 'engine.js smokeRT'], ['1 テクセル', '約 5.1 m', '10,441 m ÷ 2048'], ['煙の最大数', '8,000', 'main.js SMOKE_N'], ['寿命', '200＋big×300 秒（戦況の時間）', 'troops.js smokeAt()'], ['点の大きさの上限', '64 px', 'troops.js gl_PointSize'], ['自己影', '太陽側へ 7m・28m の 2 点', 'VOL_FS の od'], ['A チャンネル', '土煙（最大 5,000 点、9 px）', 'troops.js dust']],
  code: { file: 'engine.js', title: '密度マップから立体へ', text: `vec4 s=textureLod(uSmokeMap,uv,0.); float y=p.y-th.r;\nfloat w=max(s.b/s.r,3.), k=(y-s.g/s.r)/w; …\nfloat q2=exp(-k*k)*min(s.r,2.2), …\nfloat th2=.80-min(q2*.13,.26);\nsmo=q2*smoothstep(th2,th2+.30,n)*.021*mix(.30,1.,smoothstep(6.,55.,t));\n…\nlit=exp(-od*.085);  // 太陽側 2 点の自己影` },
  refs: refs('gems3-offscreen'), limits: '一本の柱に一つの山しか持てない 2.5D の表現。のろしのように縦に長い煙と、出たばかりの煙だけは、別に板（ビルボード）で描いている。カメラのすぐ前（6〜55m）では濃さを 30% まで落とすので、煙の中に入った時の見え方は実際より薄い。' },

{ id: '6-5', title: '雲の密度', question: '64³ の小さなノイズ一枚から、空いっぱいの雲を作るには。', answer: '同じ一枚を三つの大きさで引き、閾値で切り、縁だけを削る。',
  scene: { t: 11, at: O, cam: [-2128, 200, 4], look: [-2128, 500, -2216], fov: 55, play: true, rate: 1.6, weather: null },
  beats: [
    B({ lead: 'この空に、雲の絵は一枚も無い', text: '高度 1,500〜2,800m の密度関数を毎フレーム積分している。スカイボックスも雲の画像も使わない。ここでは風の時間を早送りしている。', sec: 9, cam: [-2100, 190, -60], look: [-2100, 700, -2216] }, (k) => ({ cz: k * 90 })),
    B({ lead: 'まず、大きな塊の場所を決める', text: '一枚の 3D ノイズの R を 7,800m 周期で引く。雲量を引いた残りが正の所だけが雲になる。残る二つの項は、平均の値に固定してある。', sec: 10, cam: [-2100, 190, -60], look: [-2100, 700, -2216], draw: 'noise' }, (k) => ({ cz: 90 + k * 40, C: [1, 0, 0, 1], nz: [1, 0, 0] })),
    B({ lead: '中くらいのうねりを足す', text: 'G を 2,700m 周期で重ねる。重みは 0.68 と 0.32。周期が割り切れないので、二つを合わせた水平の繰り返しは 70.2km まで伸び、格子が目に付かない。', sec: 10, cam: [-2100, 190, -60], look: [-2100, 700, -2216], draw: 'noise' }, (k) => ({ cz: 130 + k * 40, C: [1, seg(k, .15, .6), 0, 1], nz: [1, seg(k, .15, .6), 0] })),
    B({ lead: '縁だけを削ると、綿になる', text: 'B（Worley 系）を 620m 周期で引き、密度から最大 0.10 を引く。値の小さい縁ほど消えやすいので、芯は残り、輪郭だけがちぎれる。', sec: 11, cam: [-2100, 190, -60], look: [-2100, 700, -2216], draw: 'noise' }, (k) => ({ cz: 170 + k * 40, C: [1, 1, seg(k, .15, .6), 1], nz: [1, 1, seg(k, .15, .6)] })),
    B({ lead: '雲の量は、閾値ひとつで決まる', text: '断面は同じ密度の式を CPU で計算した物。雲量を上げると閾値が下がり、塊が太ってつながる。高さの山形を掛け、底は平たく、上は薄くしてある。', sec: 13, cam: [-2100, 190, -60], look: [-2100, 700, -2216], draw: 'cut', knobs: ['cover'], sweep: { knob: 'cover', from: .3, to: .7 } }, (k) => ({ cz: 210 + k * 30, cut: { shape: 1, right: 1 } })),
    B({ lead: '三つの大きさが、一枚から出ている', text: '雲の種類を決める天気図のテクスチャは持たず、雲量は空全体で一つの値。積乱雲と薄雲を同じ空に置くことはできない。', sec: 8, cam: [-2160, 230, 120], look: [-2000, 560, -2216] }, (k) => ({ cz: 240 + k * 70 })),
  ],
  numbers: [['3D ノイズ', '64³、RGBA8、1 枚（1 MiB）', 'engine.js makeNoise()'], ['周期', '7,800・2,700・620 m', 'CLOUDGLSL cloudDens()'], ['重み', '0.68・0.32、縁の削り 0.10', 'cloudDens()'], ['雲の層', '高度 1,500〜2,800 m', 'cloudDens()'], ['雲量', '0.47（朝 ＋0.10、夕 ＋0.05）', 'main.js uCloud.x'], ['縦の引き伸ばし', '1.4・1.2 倍の速さで引く', 'cloudDens()']],
  code: { file: 'engine.js', title: 'cloudDens()', text: `float h=sat((p.y-1500.)/1300.),\n  shape=smoothstep(0.,.18,h)*smoothstep(1.,.35,h);\nfloat n=texture(uNoise,vec3(q.x,q.y*1.4,q.z)/7800.).r*.68\n       +texture(uNoise,vec3(q.x,q.y*1.2,q.z)/2700.+.3).g*.32;\nfloat d=(n-(1.-uCloud.x))*shape;\nif(fine&&d>0.) d-=(1.-texture(uNoise,q/620.).b)*.10;\nreturn sat(d*3.4);` },
  refs: refs('schneider15'), limits: '雲量・雲の種類を場所ごとに変える天気マップは無い。ノイズは RGBA8 の 64³ なので、7,800m 周期の 1 テクセルは約 122m。近寄れば輪郭は丸い。細かい縁は 620m 周期（約 9.7m／テクセル）の項だけが支えている。' },

{ id: '6-6', title: '雲の積分と、霧との統合', question: '雲と霧は、別々に描いているのか。', answer: '同じパスの中で続けて積分する。ループは二つ、透過率は一本。',
  scene: { t: 11, at: O, cam: [-2128, 200, -1661], look: [-1946, 700, 559], fov: 55, play: true, rate: 1.6, weather: null },
  beats: [
    B({ lead: '地面の霧から、空の雲まで', text: '雲とボリュメトリックフォグは統合している。同じ VOL_FS、同じ出力、同じ透過率 T。ただし進むループは別で、霧が終わった後に雲の層だけを進める。', sec: 8, cam: [-2110, 190, -1600], look: [-1946, 640, 559] }, (k) => ({ cz: k * 40 })),
    B({ lead: '霧を抜けてから、雲へ入る', text: '積分の終点を奥へ動かしている。霧の T を引き継いで L += T×cL、T *= cT と続けるので、手前の霧に隠れた雲は自然に淡くなる。合成の順番を選ぶ必要が無い。', sec: 13, cam: [-2110, 190, -1600], look: [-1946, 640, 559], draw: 'cut' }, (k) => ({ cz: 40, far: 200 * 75 ** seg(k, .1, .85), cut: { ray: 1, el: .24 } })),
    B({ lead: '雲の層にだけ、点を置く', text: '視線と高度 1,500m・2,800m の交点を求め、間を等分する。地平に近い視線は長くなるので 14km で切る。空の画素だけが対象で、地形の画素は進まない。', sec: 11, cam: [-2110, 190, -1600], look: [-1946, 640, 559], draw: 'cut' }, (k) => ({ cz: 40 + k * 60, cut: { ray: 1, el: osc(k, .24, .13) } })),
    B({ lead: '少ない回数でも、ここまで出る', text: '右だけ回数を変えている。「高」14、「最高」24、「極」40。「軽量」では雲を描かない。少ないと縁に粒と段が出て、特に地平の近くで目立つ。', sec: 13, cam: [-2110, 190, -1600], look: [-1946, 520, 559], draw: 'split', knobs: ['csteps'], sweep: { knob: 'csteps', from: 4, to: 40 } }, (k) => ({ cz: 100, split: .5, lab: () => [`本編 ${E.Q.clouds || 14} 歩`, `${Math.round(P.cst)} 歩`], lens: [[.64, .47, .74, '右の拡大']] })),
    B({ lead: '一つの積分に、空気がすべて入る', text: '地平すれすれ（dir.y が 0.012 以下）では雲を打ち切る。15km から雲の層までの霞は積分せず、雲の色を地平の色へ寄せて代用している。', sec: 8, cam: [-2060, 150, -1450], look: [-1946, 640, 559] }, (k) => ({ cz: 100 + k * 60 })),
  ],
  numbers: [['雲の歩数（軽量・高・最高・極）', 'なし・14・24・40', 'PRESETS_Q の clouds'], ['雲の区間', '最長 14,000 m', 'VOL_FS の b'], ['対象', '空の画素、dir.y > 0.012、T > 0.01', 'VOL_FS'], ['打ち切り', 'cT < 0.01', 'VOL_FS'], ['視線側の消散', '密度 × 0.0068 /m', 'VOL_FS の al'], ['解像度', '霧と同じ体積バッファ', 'makeBufs()']],
  code: { file: 'engine.js', title: '霧の後に、同じ L と T で雲を続ける', text: `if(sky&&T>.01&&dir.y>.012){\n  float a=(1500.-uCam.y)/dir.y,\n    b=min((2800.-uCam.y)/dir.y,a+14000.),\n    ds=(b-a)/float(CLOUDS),cT=1.; …\n  for(int i=0;i<CLOUDS;i++){ … cL+=cT*S*(1.-al); cT*=al;\n    if(cT<.01)break; }\n  cL=mix(hor*(1.-cT),cL,far);\n  L+=T*cL; T*=cT;\n}` },
  refs: refs('toft-clouds', 'hillaire15'), limits: '空の画素だけを進めるので、山の前に雲が掛かることも、山頂が雲に隠れることも無い。雲の層より上へカメラを上げる場合も考えていない。空き空間を大股で読み飛ばす処理は無く、雲の無い所でも同じ回数だけ密度を読む。' },

{ id: '6-7', title: '雲の照明', question: '白い綿に見えるのは、どの項のおかげか。', answer: '太陽側への 4 点の減衰、二項の Beer、縁を暗くする項、前方散乱。',
  scene: { t: 11, at: O, cam: [-2128, 200, -1661], look: [-1946, 700, 559], fov: 55, play: true, rate: 1.6, weather: null },
  beats: [
    B({ lead: '光の計算を抜くと、雲は紙になる', text: '太陽光の減衰・深い項・powder 項・位相関数を、すべて切った状態へ移る。形は同じでも、厚みを伝える手がかりが無い。ここから一つずつ戻す。', sec: 9, cam: [-2110, 190, -1600], look: [-1946, 760, 559], draw: 'terms' }, (k) => { const a = 1 - seg(k, .3, .65); return { cz: 40, L: [a, a, a, a], cfar: 1, trm: [a, a, a, a] }; }),
    B({ lead: '太陽の側へ、四歩だけ戻る', text: '雲の中の各点から太陽へ 60・145・400・825m の 4 点を読み、間隔を重みにして足す。exp(−od×0.011) を掛けると、底と奥が暗くなる。', sec: 13, cam: [-2110, 190, -1600], look: [-1946, 760, 559], draw: 'cut' }, (k) => ({ cz: 40, L: [seg(k, .3, .7), 0, 0, 0], cut: { taps: seg(k, 0, .3), h0: 1200, h1: 3100, d0: 3200, az: Math.atan2(U.uSunDir.value.x, U.uSunDir.value.z), t: '断面：太陽の方位で切った雲' } })),
    B({ lead: '奥まで届く光を、もう一項足す', text: '一項だけの Beer は、厚い所が黒く沈む。減衰を約 1/4（0.0028）にした項を 0.28 倍で足し、多重散乱で奥へ届く光の代わりにする。2 オクターブ目に当たる。', sec: 10, cam: [-2110, 190, -1600], look: [-1946, 760, 559], draw: 'terms' }, (k) => ({ cz: 40, split: osc(k, .72, .36), LB: [1, 1, 0, 0], L: [1, 0, 0, 0], trm: [1, 1, 0, 0], cmp: ['二項の Beer', '一項だけ'] })),
    B({ lead: '薄い縁を、少し暗くする', text: '密度の低い所ほど暗くする 1−0.6e^(−7d) を掛ける。powder に当たる項だが、光学的深さではなく、その点の密度から作る式。白飛びしがちな縁に、しわが戻る。', sec: 10, cam: [-2110, 190, -1600], look: [-1946, 780, 559], draw: 'terms' }, (k) => ({ cz: 40, split: osc(k, .72, .36), LB: [1, 1, 1, 0], L: [1, 1, 0, 0], trm: [1, 1, 1, 0], cmp: ['縁を暗くする項あり', 'なし'] })),
    B({ lead: '太陽の近くだけ、強く輝かせる', text: '最後に位相関数。g＝0.72 を 0.60、g＝−0.2 を 0.45 の重みで足す。日に近い雲は縁まで白く光り、反対側は落ち着く。ここまでで本編の雲になる。', sec: 10, cam: [-2110, 190, -1600], look: [-1946, 860, 559], draw: 'terms' }, (k) => ({ cz: 40, split: osc(k, .72, .36), L: [1, 1, 1, 0], trm: [1, 1, 1, 1], cmp: ['全部入り（本編）', '等方の散乱'] })),
    B({ lead: '太陽を動かすと、雲が応える', text: '太陽の高さと方位を動かしている。変えたのは向きだけで、太陽の色は大気の透過率から、影は CSM から、同じフレームの中で付いてくる。', sec: 14, cam: [-2090, 180, -1540], look: [-1946, 760, 559], draw: 'terms', knobs: ['sunEl', 'sunAz'] }, (k) => ({ cz: 40 + k * 60, sun: [mix(155, 235, seg(k, 0, 1)), mix(37, 7, seg(k, .15, .85))], trm: [1, 1, 1, 1] })),
  ],
  numbers: [['太陽側の点', '4 点：60・145・400・825 m', 'VOL_FS の od'], ['減衰', 'e^(−0.011·od) ＋ 0.28·e^(−0.0028·od)', 'VOL_FS'], ['縁の項', '1 − 0.6·e^(−7d)', 'VOL_FS'], ['HG', 'g = 0.72（0.60）、−0.2（0.45）', 'VOL_FS の ph'], ['遠方のなじみ', 'e^(−a/30,000)', 'VOL_FS の far'], ['1 画素の密度の読み（最高）', '最大 24×（3＋4×2）＝ 264 回', 'cloudDens の fine 3・粗 2']],
  code: { file: 'engine.js', title: '雲の一歩の照明', text: `float od=0.;\nfor(int j=0;j<4;j++)\n  od+=cloudDens(p+uSunDir*(60.+float(j)*float(j)*85.),false)*(60.+float(j)*85.);\nvec3 S=uSunCol*ph*2.4\n  *(exp(-od*.011)+.28*exp(-od*.0028))\n  *(1.-.6*exp(-de*7.))\n  +mix(amb,hor,.35)*(.55+.5*sat((p.y-1500.)/1300.));` },
  refs: refs('schneider15', 'oz-volumes'), limits: '視線側の消散（0.0068）と太陽側の消散（0.011・0.0028）は別の係数で、物理的には揃っていない。HG の重みの和は 1.05 で 1 を超える。4 点は等比ではなく、間隔の重みも実際の区間長と一致しない。どれも見た目を優先した値。雲どうしの影は 825m までしか見ない。' },

{ id: '6-8', title: '雲の影', question: '流れる雲の影を、影のマップを増やさずに落とすには。', answer: '地面から太陽へ伸ばした先、高さ 2,050m の密度を一点だけ読む。',
  scene: { t: 8.6, at: O, cam: [-3399, 330, 700], look: [-1900, 0, -700], fov: 50, play: true, rate: 1.6, weather: null },
  beats: [
    B({ lead: '日なたと日かげが、盆地を渡る', text: '雲の影は、描いている雲と同じ密度関数から作る。だから空の雲が流れれば、地面の影も同じ速さで付いてくる。ここでは風の時間を早送りしている。', sec: 10, cam: [-3330, 320, 640], look: [-1900, 0, -700] }, (k) => ({ cz: CZ - 60 + k * 60 })),
    B({ lead: '雲の影だけを、取り出してみる', text: '地面の画素ごとに cloudShadow0 の値だけを出した画。濃さは e^(−2.6d) を 0.55 の割合で混ぜるので、厚い雲の下でも太陽光は 45% より下がらない。', sec: 10, cam: [-3260, 330, 580], look: [-1900, 0, -700], draw: 'split' }, (k) => ({ cz: CZ - 6 + k * 24, shv: seg(k, .1, .3), fog: 1 - seg(k, .1, .3), lab: k > .3 ? ['', '雲の影の項だけ'] : null })),
    B({ lead: '地面から太陽へ、一点だけ', text: '本来は雲の層 1,300m を貫いて積分する所を、中ほどの高さ 2,050m の一点で済ませる。地面でも、霧の一歩ごとでも、増えるのは 3D ノイズ 2 回だけ。', sec: 13, cam: [500, 620, -2700], look: [-1500, 760, 100], fov: 56, ease: 'out', note: '点の関係が画面に収まるように、この画だけ太陽を高さ 42° に上げています。', legend: [['地面の画素', 'hot'], ['雲の中の一点', '#f6f1e6']], draw: 'shadowRay' }, (k) => ({ cz: CZ2, shv: 1 - seg(k, 0, .2), fog: seg(k, 0, .2), srk: seg(k, .4, .85), sun: [120, 42] })),
    B({ lead: '影は、霧の中も通り抜ける', text: '同じ関数を霧の一歩ごとにも掛ける。右は霧だけ影を外した版。霧の帯の明暗が消え、地面の影だけが浮いて見える。', sec: 12, cam: [-3300, 230, 420], look: [-1700, 60, -600], fov: 50, ease: 'out', draw: 'split', knobs: ['shadowK'] }, (k) => ({ cz: CZ - 10 + k * 20, split: osc(k, .7, .3), cfog: 0, lab: ['霧にも雲の影（本編）', '霧には影なし'] })),
    B({ lead: '一枚の密度が、空と地面をつなぐ', text: '一点で代表させるので、雲の厚みや層の上下のずれは影に出ない。演出用の「雲の切れ間」は地面の側にだけ掛かり、霧の側には入っていない。', sec: 8, cam: [-3399, 330, 700], look: [-1900, 60, -700] }, (k) => ({ cz: CZ + 10 + k * 60 })),
  ],
  numbers: [['読む高さ', '2,050 m（層の中央 2,150 m の少し下）', 'cloudShadow0()'], ['濃さ', 'e^(−2.6d) を 0.55 で混ぜる', 'cloudShadow0()・uCloud.y'], ['光の下限', '45%', '1 − 0.55'], ['読む回数', '3D テクスチャ 2 回（fine=false）', 'cloudDens()'], ['掛ける相手', '地面の太陽光と、霧の一歩ごと', 'LIGHT_FS・VOL_FS']],
  code: { file: 'engine.js', title: 'cloudShadow0()', text: `float cloudShadow0(vec3 p,vec3 L){\n  if(uCloud.y<=0.) return 1.;\n  vec3 q=p+L*((2050.-p.y)/max(L.y,.12));\n  return mix(1.,exp(-cloudDens(q,false)*2.6),uCloud.y);\n}` },
  refs: [], limits: '一点だけの読みなので、雲の縦の厚みは影の濃さに反映されない。太陽が低い時は L.y の下限 0.12（約 7°）で距離を切るため、影の位置が実際よりずれる。雲の影は太陽の直接光にだけ掛かり、空からの環境光は暗くならない。' },

{ id: '6-9', title: 'アップサンプルと、この方式の限界', question: '粗い霧を、輪郭からはみ出させずに広げるには。', answer: '奥行きの近いテクセルだけを混ぜる。残る粒は TAA に任せる。',
  scene: { t: 7.9, at: 'fukushima', cam: [-34, 5, 16], look: [30, 4, 0], fov: 38, dof: 0, play: true, rate: 1.2, weather: null },
  beats: [
    B({ lead: '霧の中に立つ、旗と槍', text: '体積バッファは内部解像度の縦横 1/2。細い旗竿や槍の両側で、手前と奥の霧の濃さは大きく違う。ここで単純に引き伸ばすと、輪郭が崩れる。', sec: 8, cam: [-30, 4.6, 14], look: [30, 4, 0] }),
    B({ lead: '引き伸ばすだけだと、輪郭がにじむ', text: '左が本編、右が双線形の拡大。途中から霧の層だけにすると、右は手前の物の形がぼけ、奥の明るい霧が縁の内側へ回り込んでいるのが分かる。', sec: 13, cam: [-28, 4.4, 13], look: [30, 4, 0], draw: 'split', knobs: ['naive'] }, (k) => { const s = osc(k, .34, .52); return { split: s, up: 1, surf: 1 - seg(k, .3, .45) + seg(k, .88, 1), lensW: 56, lab: ['深度つき 4 点（本編）', '双線形の拡大'], lens: [[s, .50, .66, '境界の拡大：左半分が本編', 1.35]] }; }),
    B({ lead: '奥行きの違う隣は、混ぜない', text: '近くの 4 テクセルに、双線形の重みを奥行きの相対差で割った重みを付ける。奥の 1 点は重みがほぼ消え、手前の霧だけで補間される。', sec: 11, cam: [-26, 4.2, 12], look: [30, 4, 0], draw: 'weight' }, (k) => ({ wgt: 1 })),
    B({ lead: 'TAA を外すと、素の粒が出る', text: '霧に専用の時間方向の再利用は無い。毎フレーム変わる IGN のジッターを、画面全体の TAA がまとめて均している。履歴を捨て続けると、この粒が見える。', sec: 11, cam: [-22, 4, 10], look: [30, 4, 0], draw: 'split' }, (k) => ({ notaa: k > .25 && k < .8, lab: ['', k > .25 && k < .8 ? 'TAA の履歴なし（毎フレームの素の画）' : 'TAA あり（本編）'], lens: [[.5, .42, .66, '画素の拡大']] })),
    B({ lead: 'できないことも、はっきりしている', text: '雲の中へは入れず、山に雲は掛からない。粒の収束を TAA に頼るので、速い移動と動く煙では粒か残像が出る。その代わり、霧から雲まで一枚のバッファで済む。', sec: 10, cam: [-60, 34, 30], look: [120, 6, 0] }),
  ],
  numbers: [['読むテクセル', '4（体積）＋4（深度）', 'LIGHT_FS upVol()'], ['奥行きの許容', '相対差 0.02', 'upVol()'], ['TAA の混合率', '0.085（静止時 0.045、速い動きで 0.22 へ）', 'engine.js render()、TAA_FS'], ['履歴のクリップ', '3×3 の平均 ± 1.25σ（YCoCg）', 'TAA_FS'], ['ジッター', 'IGN、64 フレーム周期', 'GLSL の ign()']],
  code: { file: 'engine.js', title: 'upVol()', text: `vec2 f=uv*uVolRes-.5,i=floor(f);f-=i; vec4 s=vec4(0); float w=0.;\nfor(int k=0;k<4;k++){\n  vec2 g=vec2(k&1,k>>1),q=(i+g+.5)/uVolRes;\n  float zz=1./max(1e-7,1.-textureLod(tDepth,q,0.).r);\n  float a=(双線形の重み)/(.02+abs(zz-z)/z)+1e-5;\n  s+=textureLod(tVol,q,0.)*a; w+=a; }\nreturn s/w;` },
  refs: refs('gjoel-upsample', 'gems3-offscreen', 'toft-clouds', 'nubis3'), limits: '低解像度の 4 点だけから補間するので、隣り合う画素の霧は似た値になる。TAA の 3×3 近傍に値の幅が出ず、クリップで履歴が捨てられやすい。4 点の選び方を乱数で散らす改善はまだ入れていない。4 点とも奥行きが違う時（細い槍など）は、正しい霧がどこにも無いので、近い順に混ぜた値になる。体積パスは縮小した深度を作らず、フル解像度の深度をテクセルの中心で一点読むだけなので、細い物は選ばれたり抜けたりし、フレーム間のちらつきは TAA が受け持つ。' },
];

DRAW.terms = (g) => { const t = P.trm; if (!t) return; const n = ['太陽側 4 点の減衰', '奥へ届く二つ目の項', '縁を暗くする項', '前方散乱（HG）'], x = area().x, y = area().y; panel(g, x, y, 250, 132); n.forEach((s, i) => { g.globalAlpha = .35 + .65 * t[i]; dot(g, x + 20, y + 22 + i * 30, 6, t[i] > .5 ? OR : GY); tx(g, s, x + 38, y + 22 + i * 30, { size: 14, bg: 0 }); g.globalAlpha = 1; }); if (P.cmp) divider(g, ...P.cmp); if (P.sun) tx(g, `太陽　高さ ${P.sun[1].toFixed(0)}°　方位 ${P.sun[0].toFixed(0)}°`, x + 12, y + 156, { size: 14, c: OR }); };
DRAW.far = (g) => { const d = Math.min(P.far, 15000); const w = 340, x = area().x + 20, y = area().y + 44; panel(g, x - 20, y - 44, 380, 66); const q = Math.log(d / 60) / Math.log(250); g.fillStyle = 'rgba(255,255,255,.18)'; g.fillRect(x, y, w, 6); g.fillStyle = OR; g.fillRect(x, y, w * clamp(q), 6); dot(g, x + w * clamp(q), y + 3, 6, OR, 1); tx(g, `視点から ${Math.round(d).toLocaleString()} m までを積分`, x, y - 20, { size: 16, bg: 0, c: OR }); };

export default {
  id: 6, title: 'ボリュメトリクス', lead: '朝霧・硝煙・土煙・雲を、一本のレイマーチで描く', chapters,
  setup(kit) {
    K = kit; G = kit.g; U = G.U; E = G.eng; const T3 = G.T3, V = T3.Vector4; for (const u of [VU, LU]) for (const k in u) u[k].value = new V(); nz = U.uNoise.value.image.data; lowMap = U.uTerr.value.image.data;
    Object.assign(E.p.vol.mat.uniforms, VU); Object.assign(E.p.light.mat.uniforms, LU); put({});
    kit.variant('v6vol', 'vol', VOL_EDIT, { defines: { CLOUDS: 24 } }); kit.variant('v6light', 'light', LIGHT_EDIT);
    // 本編が毎フレーム書く値を、この巻の間だけ途中で差し替える（章を出ると外す）
    const C = U.uCloud.value, S = U.uSunDir.value, on = () => { C.set = function (x, y, z, w) { return V.prototype.set.call(this, P.cov ?? x, P.csh ?? y, z + (P.cz || 0), w); }; S.set = function (x, y, z) { if (P.sun) { const a = P.sun[0] * Math.PI / 180, e = P.sun[1] * Math.PI / 180; x = Math.sin(a) * Math.cos(e); y = Math.sin(e); z = -Math.cos(a) * Math.cos(e); } return T3.Vector3.prototype.set.call(this, x, y, z); }; }, off = () => { delete C.set; delete S.set; OV = {}; beatId = ''; put({}); };
    kit.on('beat:6-8:1', () => { CZ = bestDrift(); CZ2 = bestDrift([120, 42]); });
    for (const c of chapters) { kit.on('enter:' + c.id, on); kit.on('leave:' + c.id, off); }
    for (const [n, f] of Object.entries(DRAW)) kit.draw(n, (g, now, dt) => { if (!P) return; if (P.notaa) E.fresh = 1; g.save(); f(g, now, dt); g.restore(); });
    const kn = (n, key, o) => kit.knob(n, { ...o, get: () => OV[key] ?? P?.[key] ?? base()[key], set: (v) => { OV[key] = o.bool ? (o.inv ? (v ? 1 : 0) : v ? 1 : 0) : v; if (P) { P[key] = OV[key]; push(); } } });
    kn('steps', 'steps', { label: '霧の歩数（右側）', min: 4, max: 96, step: 2 }); kn('csteps', 'cst', { label: '雲の歩数（右側）', min: 2, max: 48, step: 2 });
    kn('hg', 'hg', { label: '向きの偏り（0＝等方）', min: 0, max: 1, step: .05 }); kn('sself', 'sself', { label: '自己影（右側）', bool: true }); kn('naive', 'up', { label: '双線形で拡大（右側）', bool: true });
    kit.knob('cover', { label: '雲量', min: .2, max: .8, step: .01, get: () => OV.cov ?? P?.cov ?? U.uCloud.value.x, set: (v) => { OV.cov = v; if (P) P.cov = v; } });
    kit.knob('shadowK', { label: '雲の影の濃さ', min: 0, max: 1, step: .05, get: () => OV.csh ?? P?.csh ?? .55, set: (v) => { OV.csh = v; if (P) P.csh = v; } });
    kit.knob('sunEl', { label: '太陽の高さ', unit: '°', min: 3, max: 60, step: 1, get: () => P?.sun?.[1] ?? 37, set: (v) => { OV.sun = [P?.sun?.[0] ?? 180, v]; if (P) P.sun = OV.sun; } });
    kit.knob('sunAz', { label: '太陽の方位', unit: '°', min: 90, max: 270, step: 2, get: () => P?.sun?.[0] ?? 159, set: (v) => { OV.sun = [v, P?.sun?.[1] ?? 37]; if (P) P.sun = OV.sun; } });
  },
};
