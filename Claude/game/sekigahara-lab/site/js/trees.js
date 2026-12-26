// 樹木：葉の絵、4種の木の形（杉・赤松・広葉樹・もみじ）、近くの木と、遠くの木の板。
// 遠くの板は近くの木そのものを撮って作り、色・陰・奥行きを同じ式で決めるので、切り替わりで見た目が変わらない。
// 木の位置と本数は world.js の buildTrees が決める。ここでは決めない。
import * as THREE from 'three';
import { weld } from './weld.js';
import { gMaterial, RZ } from './engine.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), ss = (a, b, x) => { x = Math.max(0, Math.min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x); }, mix = (a, b, t) => a + (b - a) * t;

// ───── 葉の絵。2x2 = 杉の枝先 / 松葉の房 / 広葉の小枝 / もみじの小枝。R 明るさ、G・B 葉一枚の傾き、A 抜き ─────
function leafTexture(rand) {
  const S = 512, cv = document.createElement('canvas'); cv.width = cv.height = S * 2; const x = cv.getContext('2d'), r = rand(9);
  const cell = (cx, cy, f) => { x.save(); x.translate(cx * S, cy * S); x.beginPath(); x.rect(3, 3, S - 6, S - 6); x.clip(); f(); x.restore(); };
  const col = (v, a, b) => `rgb(${Math.round(255 * Math.min(1, v))},${Math.round(255 * a)},${Math.round(255 * b)})`, tilt = () => .5 + (r() - .5) * .9; x.lineCap = 'round';
  // 杉：縄のような小枝が軸から左右へ出て、その一本ずつに短い針葉が付く。すき間を残して房に分ける
  cell(0, 0, () => {
    const rope = (px, py, a, L, v) => { const n = Math.max(5, L / 5 | 0), ga = tilt(), gb = tilt(), bend = (r() - .5) * .7; let X = px, Y = py; for (let i = 0; i < n; i++) { const t = i / n, w = 9 * (1 - t * .5); a += bend / n; X += Math.sin(a) * L / n; Y -= Math.cos(a) * L / n; for (const s of [-1, 1]) { const b = a + s * (.55 + .35 * r()); x.strokeStyle = col(v * (.50 + .62 * t + .24 * r()), ga, gb); x.lineWidth = 2.3; x.beginPath(); x.moveTo(X, Y); x.lineTo(X + Math.sin(b) * w, Y - Math.cos(b) * w); x.stroke(); } } };
    x.strokeStyle = col(.22, .5, .5); x.lineWidth = 8; x.beginPath(); x.moveTo(S / 2, S); x.quadraticCurveTo(S * .53, S * .5, S / 2, S * .12); x.stroke();
    for (let pass = 0; pass < 2; pass++) for (let i = 0; i < 24; i++) { const t = (i + r() * .8) / 24, sd = (i + pass) % 2 ? 1 : -1, bx = S * (.5 + .02 * Math.sin(t * 3)), by = S * (.97 - t * .82), L = S * .46 * Math.min(1, .45 + t * 2.2) * Math.pow(1 - t, .36) * (.45 + .62 * r()) + S * .035, a0 = sd * (1.0 - .45 * t + (r() - .5) * .45), v = (pass ? .62 : .34) + .25 * r(); rope(bx, by, a0, L, v); const k = 3 + (r() * 3 | 0); for (let j = 0; j < k; j++) { const u = .25 + .65 * j / k; rope(bx + Math.sin(a0) * L * u, by - Math.cos(a0) * L * u, a0 + (r() - .5) * 1.5 - sd * .25, L * (.30 + .28 * r()), v * (.85 + .4 * r())); } }
    for (let i = 0; i < 6; i++) rope(S / 2 + (r() - .5) * 20, S * .22, (r() - .5) * .9, S * .17, .8);
  });
  // 松：芽ごとに放射状の針。房を散らし、房のあいだは空ける
  cell(1, 0, () => { for (let c = 0; c < 44; c++) { const a = r() * 6.28, d = Math.sqrt(r()) * S * .41, px = S / 2 + Math.cos(a) * d, py = S * .52 + Math.sin(a) * d * .82, v = (c < 18 ? .32 : .58) + .3 * r(), ga = tilt(), gb = tilt(); x.strokeStyle = col(.2, .5, .5); x.lineWidth = 4; x.beginPath(); x.moveTo(px, py); x.lineTo(px + (S / 2 - px) * .3, py + S * .08); x.stroke(); for (let i = 0; i < 34; i++) { const b = -1.57 + (r() - .5) * 4.6, L = S * (.042 + .036 * r()); x.strokeStyle = col(v * (.6 + .55 * r()), ga, gb); x.lineWidth = 2; x.beginPath(); x.moveTo(px, py); x.lineTo(px + Math.cos(b) * L, py + Math.sin(b) * L); x.stroke(); } } });
  // 広葉・もみじ：中心から伸びる小枝の先に葉が集まる。奥の葉を暗く先に描き、手前の葉を後から重ねる
  for (const [cx, big] of [[0, 1], [1, 0]]) cell(cx, 1, () => {
    const leaf = (px, py, a, L, v) => { const ga = tilt(), gb = tilt(); x.save(); x.translate(px, py); x.rotate(a); if (big) { for (const s of [-1, 1]) { x.fillStyle = col(v * (s > 0 ? 1 : .84), ga, gb); x.beginPath(); x.moveTo(0, L); x.quadraticCurveTo(s * L * .78, L * .1, 0, -L); x.closePath(); x.fill(); } } else { x.fillStyle = col(v, ga, gb); x.beginPath(); for (let k = 0; k < 7; k++) { const b = (k - 3) * .62, q = L * (1.25 - Math.abs(k - 3) * .19); x.moveTo(0, L * .3); x.lineTo(Math.sin(b - .2) * q * .5, -Math.cos(b - .2) * q * .5 + L * .3); x.lineTo(Math.sin(b) * q, -Math.cos(b) * q + L * .3); x.lineTo(Math.sin(b + .2) * q * .5, -Math.cos(b + .2) * q * .5 + L * .3); } x.fill(); } x.restore(); };
    const T = []; for (let i = 0; i < 23; i++) { const a = i / 23 * 6.283 + (r() - .5) * .5, d = S * (.17 + .28 * r()); T.push([S / 2 + Math.cos(a) * d, S / 2 + Math.sin(a) * d, a]); } for (let i = 0; i < 7; i++) T.push([S * (.35 + .3 * r()), S * (.35 + .3 * r()), r() * 6.28]);
    for (const [px, py] of T) { x.strokeStyle = col(.2, .5, .5); x.lineWidth = 3.5; x.beginPath(); x.moveTo(S / 2, S / 2); x.quadraticCurveTo(S / 2 + (px - S / 2) * .4, S / 2 + (py - S / 2) * .7, px, py); x.stroke(); }
    for (let pass = 0; pass < 3; pass++) for (const [px, py, a] of T) for (let k = 0; k < 5; k++) { const b = r() * 6.28, d = S * .088 * Math.sqrt(r()) * (pass ? 1 : 1.1); leaf(px + Math.cos(b) * d, py + Math.sin(b) * d, a + 1.57 + (r() - .5) * 2.4, S * (big ? .024 : .024) * (.75 + .5 * r()), [.26, .5, .74][pass] + .26 * r()); }
  });
  const t = new THREE.CanvasTexture(cv); t.anisotropy = 8; return t;
}

// ───── 形。頂点 = 位置, 法線, uv, ak(0 幹 / 1 葉, 揺れ, 奥まった所の暗さ, 枝の番号) ─────
const TB = () => ({ p: [], n: [], u: [], a: [] }), put = (B, ...vs) => { for (const [p, n, u, a] of vs) { B.p.push(...p); B.n.push(...n); B.u.push(...u); B.a.push(...a); } };
const tube = (B, a, b, r0, r1, s = 7, ao = 1, flare = 0) => { const d = V(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize(), q = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d), at = (c, r, i, e) => { const k = i % s, n = V(Math.cos(k / s * 6.283), 0, Math.sin(k / s * 6.283)).applyQuaternion(q), R = r * (1 + e * flare * Math.max(0, Math.sin(k * 2.4 + 1))); return [[c[0] + n.x * R, c[1] + n.y * R, c[2] + n.z * R], n.toArray(), [i / s, c[1] * .3], [0, Math.max(0, c[1]) * .010, ao, 0]]; }; for (let i = 0; i < s; i++) { const A = at(a, r0, i, 1), C = at(a, r0, i + 1, 1), D = at(b, r1, i, 0), E = at(b, r1, i + 1, 0); put(B, A, D, C, C, D, E); } };
// 根張り：地面に近い所で太くなり、斜面でも浮かないよう地中へ伸ばす
const root = (B, r, s, y = 1.0) => { tube(B, [0, -1.35, 0], [0, .25, 0], r * 1.7, r * 1.27, s, .5, .5); tube(B, [0, .25, 0], [0, y, 0], r * 1.27, r, s, .8, .25); };
// 葉の札：軸に沿って2つに折り、先を曲げる。nf 法線、af 暗さ
const card = (B, base, axis, side, L, w, bend, cell, sway, id, nf, af, seg = 2) => { const o = V(...base), at = (s, t) => { const p = o.clone().addScaledVector(axis, L * t).addScaledVector(bend, L * t * t).addScaledVector(side, w * s); return [p.toArray(), nf(p).toArray(), [(cell[0] + .5 + s) * .5, 1 - (cell[1] + 1 - t) * .5], [1, sway, af(p), id]]; }; for (let i = 0; i < seg; i++) { const a = i / seg, b = (i + 1) / seg, q = [at(-.5, a), at(.5, a), at(.5, b), at(-.5, b)]; put(B, q[0], q[1], q[2], q[0], q[2], q[3]); } };
const perp = (d, roll) => { const a = V().crossVectors(Math.abs(d.y) > .95 ? V(1, 0, 0) : V(0, 1, 0), d).normalize(); return a.applyAxisAngle(d, roll); };

// 杉：下枝の落ちた幹に、長さのまちまちな枝の塊が上へ行くほど立って付く。塊のあいだに幹と空がのぞく
const sugi = (rand) => { const B = TB(), r = rand(21), H = 13, y0 = 3.1, N = 52, R = (t) => 2.35 * Math.pow(1 - t, .74) * (.66 + .34 * ss(0, .2, t)) + .22; root(B, .27, 8); tube(B, [0, 1, 0], [0, H * .5, 0], .27, .17, 8, .8); tube(B, [0, H * .5, 0], [0, H * .97, 0], .17, .03, 5, .5);
  for (let k = 0; k < 6; k++) { const a = k * 2.1 + r(), y = 1.9 + k * .32, l = .45 + .7 * r(); tube(B, [0, y, 0], [Math.cos(a) * l, y - .12 + .2 * r(), Math.sin(a) * l], .032, .010, 3, .7); } // 枯れ枝
  for (let i = 0; i < N; i++) { const t = (i + .5 * r()) / N, a = i * 2.39996 + (r() - .5) * .7, y = y0 + t * (H - y0 - .7), L = R(t) * (.60 + .54 * r()) * (1 + .16 * Math.sin(a + .7) + .10 * Math.sin(a * 2 + y * 1.3)), e = mix(-.12, 1.05, Math.pow(t, 1.2)) + (r() - .5) * .55 + .10, ax = V(Math.cos(a) * Math.cos(e), Math.sin(e), Math.sin(a) * Math.cos(e)), id = (i + 1) / (N + 2), c = V(0, y, 0).addScaledVector(ax, L * .62).add(V(0, -.22, 0)), up = V(0, mix(.16, -.05, t), 0);
    const nf = (p) => { const h = V(p.x, 0, p.z); h.multiplyScalar(1 / Math.max(.3, h.length())); return h.multiplyScalar(.55).add(p.clone().sub(c).multiplyScalar(1.1 / Math.max(.45, L * .5))).add(V(0, .34, 0)).normalize(); }, af = (p) => mix(.24, 1, ss(.12, .92, Math.hypot(p.x, p.z) / R(t))) * mix(.72, 1, ss(-.55, .3, p.y - c.y)) * mix(.74, 1, ss(0, .5, t));
    const w = L * .60 + .40, b0 = [ax.x * L * .10, y + ax.y * L * .10, ax.z * L * .10], roll = (r() - .5) * .8; card(B, b0, ax, perp(ax, roll), L * .96, w, up, [0, 0], .05 + t * .10, id, nf, af); card(B, b0, ax, perp(ax, roll + 1.05 + .5 * r()), L * (.7 + .3 * r()), w * .85, up, [0, 0], .05 + t * .10, id, nf, af);
    for (const s of i % 2 ? [-1, 1] : [-.9, .1, 1]) { const d = ax.clone().applyAxisAngle(V(0, 1, 0), s * (.5 + .4 * r())).add(V(0, (r() - .5) * .9, 0)).normalize(), q = V(0, y, 0).addScaledVector(ax, L * (.28 + .2 * r())); card(B, q.toArray(), d, perp(d, s * .6 + (r() - .5) * 1.6), L * (.45 + .3 * r()) + .22, w * .74, up, [0, 0], .06 + t * .10, id, nf, af); } }
  const nt = (p) => V(p.x * 1.4, .5, p.z * 1.4).normalize(); for (let k = 0; k < 3; k++) { const s = V(Math.cos(k * 1.05), 0, Math.sin(k * 1.05)); card(B, [0, H - 1.75, 0], V(0, 1, 0), s, 1.85, .95, V(0, 0, 0), [0, 0], .16, .97, nt, (p) => mix(.6, 1, ss(H - 1.7, H - .6, p.y))); } return B; };

// 赤松：曲がった赤い幹と、平たく広がる葉の棚
const matsu = (rand) => { const B = TB(), r = rand(33), H = 10, P = (y) => { const t = y / H; return V(Math.sin(t * 4.2) * .62 * t + t * .35, y, Math.cos(t * 5.1 + 1) * .5 * t); }; root(B, .28, 8); let y = 1, rr = .28; for (let i = 0; i < 6; i++) { const y1 = 1 + (i + 1) * 1.38, r1 = .28 * (1 - (i + 1) * .125), a = i ? P(y) : V(0, y, 0), b = P(y1); tube(B, a.toArray(), b.toArray(), rr, r1, i < 3 ? 8 : 6, .85); y = y1; rr = r1; }
  const N = 15; for (let i = 0; i < N; i++) { const t = i / (N - 1), yy = H * (.44 + .53 * t), a = i * 2.39996 + .4, R = i === N - 1 ? 0 : (1 - t * .72) * 2.75 * (.72 + .42 * r()), k = P(yy - .9 - .5 * r()), c = P(yy).add(V(Math.cos(a) * R, 0, Math.sin(a) * R)), pr = mix(1.35, .95, t) * (.85 + .3 * r()), id = (i + 1) / (N + 1), m = k.clone().lerp(c, .55).add(V(0, .22, 0)); tube(B, k.toArray(), m.toArray(), .10, .065, 5, .6); tube(B, m.toArray(), c.toArray(), .065, .03, 4, .5);
    const nf = (p) => V((p.x - c.x) * .8, .55 + (p.y - c.y) * .9, (p.z - c.z) * .8).normalize(), af = (p) => mix(.34, 1, ss(-.45, .55, p.y - c.y)) * mix(.62, 1, ss(.3, 2.6, Math.hypot(p.x, p.z) + t * 2.2));
    for (let j = 0; j < 11; j++) { const b = j * 2.39996 + i, q = Math.sqrt((j + .5) / 11), o = V(Math.cos(b), 0, Math.sin(b)), ax = o.clone().multiplyScalar(.35 + q * .75).add(V(0, .75 - q * .35 + (r() - .5) * .3, 0)).normalize(), w = 1.28 * (.85 + .3 * r()); card(B, [c.x + o.x * q * pr - ax.x * w * .35, c.y + (1 - q * q) * .32 - ax.y * w * .35, c.z + o.z * q * pr - ax.z * w * .35], ax, perp(ax, r() * 3.14), w, w, V(0, 0, 0), [1, 0], .10 + .04 * t, id, nf, af, 1); } }
  return B; };

// 広葉樹・もみじ：太枝の先ごとに葉の塊を作り、塊どうしのあいだに陰を残す
const koyo = (rand, momiji) => { const B = TB(), r = rand(momiji ? 51 : 44), H = momiji ? 7 : 9.5, ctr = V(momiji ? .2 : -.15, H * .61, .1), Rx = H * (momiji ? .40 : .375), Ry = H * (momiji ? .30 : .35), fk = V(.12, H * (momiji ? .22 : .32), .05), tr = momiji ? .17 : .27; root(B, tr, 8, .8); tube(B, [0, .8, 0], fk.toArray(), tr, tr * .8, 8, .85); tube(B, fk.toArray(), [ctr.x, ctr.y + Ry * .4, ctr.z], tr * .7, .05, 6, .45);
  let limb = null; const N = momiji ? 15 : 19; for (let i = 0; i < N; i++) { const yy = 1 - 1.62 * (i + .5) / N, a = i * 2.39996 + (r() - .5) * .6, q = Math.sqrt(1 - yy * yy), D = V(Math.cos(a) * q, yy, Math.sin(a) * q), k = .46 + .42 * r() * (1 + .25 * Math.cos(a - 1)), c = ctr.clone().add(V(D.x * Rx * k * 1.12, Ry * (D.y * k * 1.02 + (r() - .5) * .22), D.z * Rx * k * 1.12)), lr = Rx * (.27 + .20 * r()), ly = lr * (momiji ? .55 : .74), id = (i + 1) / (N + 1);
    if (i % 3 === 1 && i < 16) { const s0 = fk.clone().lerp(ctr, .55 * i / N), m = s0.clone().lerp(c, .5).add(V((r() - .5) * .3, -.05 * H * q, (r() - .5) * .3)); tube(B, s0.toArray(), m.toArray(), tr * .40, tr * .22, 5, .55); tube(B, m.toArray(), c.toArray(), tr * .22, .02, 4, .45); limb = m; } else if (limb) tube(B, limb.toArray(), c.toArray(), tr * .15, .015, 3, .4); // 太枝は5本ほど。残りは途中から分かれる
    const nf = (p) => { const l = p.clone().sub(c); l.y /= ly / lr; l.multiplyScalar(.85 / lr); return l.addScaledVector(D, .42).add(V(0, .26, 0)).normalize(); }, af = (p) => { const o = p.clone().sub(ctr); return mix(.34, 1, ss(.25, .9, Math.hypot(o.x / Rx, o.y / Ry, o.z / Rx) + .25 * o.y / Ry)) * mix(.42, 1, ss(-ly * .9, ly * .55, p.y - c.y)); };
    const n = momiji ? 9 : 10; for (let j = 0; j < n; j++) { const h = 1 - 1.75 * (j + .5) / n, b = j * 2.39996 + i * 1.7, g = Math.sqrt(1 - h * h), o = V(Math.cos(b) * g, h, Math.sin(b) * g); if (o.dot(D) < -.62) continue; const f = o.clone().add(V(r() - .5, (r() - .5) * .8, r() - .5).multiplyScalar(1.15)).normalize(), ax = perp(f, r() * 6.283), sd = V().crossVectors(f, ax).normalize(), w = (.35 + lr * .80) * (.85 + .4 * r()), e = .78 + .40 * r(); card(B, [c.x + o.x * lr * e - ax.x * w * .5, c.y + o.y * ly * e - ax.y * w * .5, c.z + o.z * lr * e - ax.z * w * .5], ax, sd, w, w, V(0, 0, 0), [momiji ? 1 : 0, 1], .12, id, nf, af, 1); } }
  return B; };

export function makeTrees({ W, TU, rand, gl }) {
  const toGeo = (B) => { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(B.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(B.n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(B.u, 2)); g.setAttribute('ak', new THREE.Float32BufferAttribute(B.a, 4)); return weld(g); };
  const KINDS = [() => sugi(rand), () => matsu(rand), () => koyo(rand, false), () => koyo(rand, true)];
  W.veil = { value: new THREE.Vector4() }; // 寄りで、カメラと相手のあいだの枝葉を払う (相手の位置, 1で有効)
  const treeU = { uVeil: W.veil, tTree: { value: null }, tLeaf: { value: leafTexture(rand) }, tGrain: TU.tGrain, uLodD: { value: 100 } };
  // 近い木と遠い板で共通：一本ごとの傾き、葉と幹の色、切り替えの重なり
  const COMMON = `
  vec2 leanOf(float id,float k){ float a=fract(id*.61803)*6.2832,m=fract(id*.38197+.31); return vec2(cos(a),sin(a))*m*m*(k<.5?.045:k<1.5?.13:.085); }
  vec3 barkOf(float k){ return k<.5?vec3(.098,.074,.058):k<1.5?vec3(.150,.088,.058):vec3(.104,.094,.080); }
  vec3 leafCol(vec3 c,float g,float tone){ return c*g*mix(vec3(1.13,1.01,.80),vec3(.89,.99,1.12),tone); }\n`;
  const LODW = '3.';
  const VS = COMMON + `
  in vec4 ak; in float iid; uniform sampler2D tTree; uniform float uTime,uLodD; uniform vec2 uWind; uniform sampler3D uNoise; uniform vec3 uCam; uniform vec4 uVeil; out vec3 tn,tc,tl,tw; out vec2 tuv; out float ta; flat out float tk,tf;
  void main(){ int i=int(iid)*2; ivec2 q=ivec2(i%2048,i/2048); vec4 a=texelFetch(tTree,q,0),b=texelFetch(tTree,q+ivec2(1,0),0); float c=cos(b.x),s=sin(b.x); vec3 P=position;
    if(ak.w>0.){ float h=fract(ak.w*37.7+iid*.75488); if(b.w<.5) P.xz*=.80+.42*h; else P.xz*=.88+.26*h, P.y+=(h-.5)*.35; } // 枝の塊ごとに伸び縮みさせ、同じ形の木を並べない
    vec3 v=P*vec3(a.w,a.w*b.y,a.w); v.xz=mat2(c,s,-s,c)*v.xz; vec3 n=normal; n.xz=mat2(c,s,-s,c)*n.xz; v.xz+=leanOf(iid,b.w)*max(v.y,0.);
    float g=textureLod(uNoise,vec3((a.xz-uWind*uTime*4.)/120.,.5),0.).r-.35; float ph=a.x*.7+position.y; v.xz+=normalize(uWind)*(g*1.4+sin(uTime*1.7+ph)*.22+sin(uTime*5.1+ph*3.+position.x*4.)*.05*step(.5,ak.x))*ak.y*a.w*1.5;
    float p=b.z; tc=vec3(mod(p,256.),mod(floor(p/256.),256.),floor(p/65536.))/255.; tc*=tc; if(ak.x<.5) tc=barkOf(b.w)*(b.w>.5&&b.w<1.5?mix(vec3(.62,.72,.80),vec3(1.15,1.,.9),smoothstep(1.,5.,position.y)):vec3(1)); tn=n; tuv=uv; tk=ak.x; ta=ak.z; tl=position; tf=(uLodD+${LODW}-distance(uCam,a.xyz))/${LODW}; vec3 w=a.xyz+v; tw=w; emit(w,w);
    if(uVeil.w>.5){ vec2 s=uCam.xz-uVeil.xz,e=a.xz-uVeil.xz; float k=clamp(dot(e,s)/max(dot(s,s),.01),0.,1.); if(length(e)<5.6||length(e-s*k)<2.6) gl_Position=vec4(9.,9.,9.,1.); } /* 話す武将のすぐそばの木は、寄りの間だけ除く */ }`;
  const LEAFCUT = COMMON + 'in vec3 tn,tc,tl,tw; in vec2 tuv; in float ta; flat in float tk,tf; uniform sampler2D tLeaf,tGrain; uniform vec3 uCam; uniform vec2 uRes; uniform float uFrame; uniform vec4 uVeil;\n';
  const treeMat = gMaterial({ vs: VS, uniforms: treeU, side: THREE.DoubleSide, cut: LEAFCUT + '#define CUT if(tk>.5&&texture(tLeaf,tuv).a<.40) discard;\n',
    fs: LEAFCUT + `void main(){ if(tf<1.&&ign(gl_FragCoord.xy,uFrame)>=tf) discard; vec3 n=normalize(tn); if(tk<.5){ if(uVeil.w>.5){ vec3 s=uVeil.xyz-uCam,e=tw-uCam; float k=clamp(dot(e,s)/dot(s,s),0.,1.); if(k<.92&&length(e-s*k)<mix(2.2,1.,k)) discard; }
        float b=texture(tGrain,tuv*vec2(3.,.22)).g,f=texture(tGrain,tuv*vec2(5.,.9)+b*.05).r,m=texture(tGrain,tl.xz*.4+tl.y*.23).b; vec3 dx=dFdx(tw),dy=dFdy(tw),r1=cross(dy,n),r2=cross(n,dx); float h=(b*.7+f*.3)*.05,det=dot(dx,r1); vec3 gr=sign(det)*(dFdx(h)*r1+dFdy(h)*r2); n=normalize(abs(det)*n-gr*(1.-smoothstep(12.,45.,distance(tw,uCam)))); if(any(isnan(n)))n=normalize(tn);
        vec3 c=tc*(.25+1.15*b+.45*f)*ta; c=mix(c,vec3(.060,.072,.034)*(.6+.8*f),smoothstep(.50,.72,m+.22*smoothstep(1.6,.1,tl.y))*.6); gbuf(c,n,.95,0.,0.,0.); return; }
      if(uVeil.w>.5){ vec3 s=uVeil.xyz-uCam,e=tw-uCam; float k=clamp(dot(e,s)/dot(s,s),0.,1.); if(length(e-s*k)<mix(2.6,1.25,k)+.5*texture(tGrain,tl.xy*.3).b) discard; }
      vec4 t=texture(tLeaf,tuv); float lod=max(length(dFdx(tuv)),length(dFdy(tuv)))*1024.; if(t.a<mix(.42,.27,sat(log2(max(lod,1.))*.28))) discard; vec3 q=t.rgb/max(t.a,.2);
      gbuf(leafCol(tc,(.30+1.10*q.r)*ta,q.g),normalize(n+vec3(q.g-.5,(q.g+q.b-1.)*.35,q.b-.5)*1.25),2.82,0.,.55,0.); }` });

  // ───── 中景・遠景の木：近くの木を16方向×4仰角から撮り、明るさ・法線・奥行きを持つ板にして立てる ─────
  const IA = 16, IE = [.04, .51, .98, 1.45], TW = 144, TH = 208, SSA = 4, impU = { ...treeU, tImpA: { value: null }, tImpB: { value: null }, uImp: { value: KINDS.map(() => new THREE.Vector4()) } };
  function bakeTrees(r) {
    const w = IA * TW, h = 16 * TH, mk = () => { const t = new THREE.WebGLRenderTarget(w, h, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false }); t.texture.colorSpace = THREE.NoColorSpace; return t; }, T = [mk(), mk()], big = new THREE.WebGLRenderTarget(TW * SSA, TH * SSA, { generateMipmaps: true, minFilter: THREE.LinearMipmapNearestFilter, magFilter: THREE.LinearFilter }); big.texture.colorSpace = THREE.NoColorSpace;
    const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, .1, 60), sc = new THREE.Scene();
    const m = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, side: THREE.DoubleSide, uniforms: { tLeaf: treeU.tLeaf, tGrain: treeU.tGrain, uMode: { value: 0 }, uR: { value: 1 } }, vertexShader: 'in vec4 ak; out vec3 vn; out vec2 vuv; out float va,vz; flat out float k; void main(){ vn=normal; vuv=uv; k=ak.x; va=ak.z; vec4 e=viewMatrix*vec4(position,1.); vz=e.z+30.; gl_Position=projectionMatrix*e; }',
      fragmentShader: `precision highp float; in vec3 vn; in vec2 vuv; in float va,vz; flat in float k; uniform sampler2D tLeaf,tGrain; uniform int uMode; uniform float uR; out vec4 o; void main(){ vec3 n=normalize(vn); float g=1.,leaf=0.,tone=.5; if(k>.5){ vec4 t=texture(tLeaf,vuv); if(t.a<.40) discard; vec3 q=t.rgb/max(t.a,.2); g=(.30+1.10*q.r)*va; leaf=1.; tone=q.g; n=normalize(n+vec3(q.g-.5,(q.g+q.b-1.)*.35,q.b-.5)*1.25); } else g=(.25+1.15*texture(tGrain,vuv*vec2(3.,.22)).g+.45*.5)*va;
        if(uMode==0) o=vec4(g*.6,leaf,tone,1.); else o=vec4(n*.5+.5,clamp(.5+.5*vz/uR,0.,1.)); }` });
    const down = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false, uniforms: { t: { value: big.texture } }, vertexShader: 'out vec2 u; void main(){ u=position.xy*.5+.5; gl_Position=vec4(position.xy,0.,1.); }', fragmentShader: `precision highp float; in vec2 u; uniform sampler2D t; out vec4 o; void main(){ o=textureLod(t,u,${Math.log2(SSA).toFixed(1)}); }` }), fs = new THREE.Scene(), tri = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)), down); tri.frustumCulled = false; fs.add(tri);
    const old = r.getRenderTarget(), ac = r.autoClear, cc = r.getClearColor(new THREE.Color()).clone(), ca = r.getClearAlpha(); r.autoClear = false; r.setClearColor(0, 0); T.forEach((t) => { r.setRenderTarget(t); r.clear(); t.texture.generateMipmaps = false; });
    KINDS.forEach((f, k) => { const g = toGeo(f()), P = g.attributes.position; g.instanceCount = 1; const q = new THREE.Mesh(g, m); q.frustumCulled = false; sc.add(q);
      // 種類ごとに、どの向きから見ても収まる枠を測る（細い杉に広い枠を使うと、絵が粗くなる）
      let top = 0, rad = 0; for (let i = 0; i < P.count; i++) { top = Math.max(top, P.getY(i)); rad = Math.max(rad, Math.hypot(P.getX(i), P.getZ(i))); } const cy = (top - .9) / 2; let hh = 0; for (let i = 0; i < P.count; i++) { const y = Math.abs(P.getY(i) - cy), o = Math.hypot(P.getX(i), P.getZ(i)); for (const e of IE) hh = Math.max(hh, y * Math.cos(e) + o * Math.sin(e)); } const hw = rad * 1.02, R = Math.max(rad, 1) * 1.05, HV = hh * 1.01; impU.uImp.value[k].set(hw, HV, cy, R); m.uniforms.uR.value = R;
      cam.left = -hw; cam.right = hw; cam.top = HV; cam.bottom = -HV; cam.updateProjectionMatrix();
      IE.forEach((el, e) => { for (let a = 0; a < IA; a++) { const y = a / IA * 6.283185; cam.position.set(Math.sin(y) * Math.cos(el) * 30, cy + Math.sin(el) * 30, Math.cos(y) * Math.cos(el) * 30); cam.lookAt(0, cy, 0); cam.updateMatrixWorld(); if (k === 3 && e === 3 && a === IA - 1) T.forEach((t) => { t.texture.generateMipmaps = true; }); T.forEach((t, md) => { m.uniforms.uMode.value = md; r.setRenderTarget(big); r.clear(); r.render(sc, cam); t.viewport.set(a * TW, (k * 4 + e) * TH, TW, TH); t.scissor.copy(t.viewport); t.scissorTest = true; r.setRenderTarget(t); r.render(fs, cam); }); } }); sc.remove(q); g.dispose(); });
    T.forEach((t) => { t.viewport.set(0, 0, w, h); t.scissorTest = false; }); r.setRenderTarget(old); r.autoClear = ac; r.setClearColor(cc, ca); m.dispose(); down.dispose(); big.dispose(); impU.tImpA.value = T[0].texture; impU.tImpB.value = T[1].texture;
  }
  const IMPCUT = COMMON + `in vec2 iuv; in float ivz; flat in vec4 ib,ip; flat in vec3 itc; flat in vec2 irot; uniform sampler2D tImpA,tImpB; uniform float uFrame; vec4 impA(out vec2 uv,out float lod){ vec2 S=vec2(${TW}.,${TH}.); lod=clamp(.5*log2(max(dot(dFdx(iuv)*S,dFdx(iuv)*S),dot(dFdy(iuv)*S,dFdy(iuv)*S))),0.,4.5); vec2 e=.6*exp2(max(0.,lod-.5))/S; uv=(ib.xy+clamp(iuv,e,1.-e))/vec2(${IA}.,16.); return textureLod(tImpA,uv,max(0.,lod-.5)); } bool impCut(float a,float lod){ return a<mix(.44,.22,clamp(lod*.35,0.,1.)); }
  // 板の上に、撮った時の奥行きを戻す。幹・枝の前後が付き、影と接地の陰が立体になる
  // 板はいちばん手前の深さで立て、画素ごとに奥へ下げるだけにする（隠れた画素を描く前に捨てられる）
  #ifdef DEPTH_GE
  #ifdef USE_REVERSED_DEPTH_BUFFER
  layout(depth_less) out float gl_FragDepth;
  #else
  layout(depth_greater) out float gl_FragDepth;
  #endif
  #endif
  void impDepth(float d){ float z=ivz+d; float q=(ip.x*z+ip.y)/(ip.z*z+1.+ip.z);
  #ifdef USE_REVERSED_DEPTH_BUFFER
  gl_FragDepth=clamp(q,0.,1.);
  #else
  gl_FragDepth=clamp(.5+.5*q,0.,1.);
  #endif
  }\n`;
  let impMat = gMaterial({ uniforms: impU, side: THREE.DoubleSide, vs: COMMON + `
  in float iid; uniform sampler2D tTree; uniform float uTime,uLodD; uniform vec2 uWind; uniform sampler3D uNoise; uniform vec3 uCam,uSunDir; uniform vec4 uImp[4]; out vec2 iuv; out float ivz; flat out vec4 ib,ip; flat out vec3 itc; flat out vec2 irot;
  void main(){ int i=int(iid)*2; ivec2 q=ivec2(i%2048,i/2048); vec4 a=texelFetch(tTree,q,0),b=texelFetch(tTree,q+ivec2(1,0),0),I=uImp[int(b.w)]; float c=cos(b.x),s=sin(b.x); vec3 ctr=a.xyz+vec3(0.,I.z*a.w*b.y,0.);
    #ifdef SHADOW
    vec3 d=normalize(uSunDir);
    #else
    vec3 d=normalize(uCam-ctr);
    #endif
    vec3 L=vec3(c*d.x+s*d.z,d.y,c*d.z-s*d.x); // 木の向きへ戻す
    float h1=fract(sin(iid*12.9898)*43758.5453),h2=fract(h1*57.31),az=atan(L.x,L.z)/6.283185*${IA}.; float ai=mod(floor(az+h1*.7+.15),${IA}.),el=asin(clamp(L.y,-1.,1.)),ef=(el-.04)/.47; float ei=clamp(floor(ef+h2*.8+.1),0.,3.); float E=.04+.47*ei,y=ai/${IA}.*6.283185;
    vec3 D=vec3(sin(y)*cos(E),sin(E),cos(y)*cos(E)),R=vec3(cos(y),0.,-sin(y)),Y=cross(D,R); vec2 p=position.xy; vec3 v=R*p.x*I.x+Y*p.y*I.y; v=vec3(v.x*a.w,v.y*a.w*b.y,v.z*a.w); v.xz=mat2(c,s,-s,c)*v.xz; v.xz+=leanOf(iid,b.w)*max(v.y+I.z*a.w*b.y,0.);
    float g=textureLod(uNoise,vec3((a.xz-uWind*uTime*4.)/120.,.5),0.).r-.35; v.xz+=normalize(uWind)*(g*1.4+sin(uTime*1.7+a.x*.7)*.22)*.10*a.w*(p.y+1.);
    float t=b.z; itc=vec3(mod(t,256.),mod(floor(t/256.),256.),floor(t/65536.))/255.; itc*=itc; iuv=p*.5+.5; ib=vec4(ai,b.w*4.+ei,b.w,(distance(uCam,a.xyz)-uLodD)/${LODW}); irot=vec2(c,s); vec3 w=ctr+v; emit(w,w); ivz=(viewMatrix*vec4(w,1.)).z; ip=vec4(projectionMatrix[2][2],projectionMatrix[3][2],projectionMatrix[2][3],I.w*a.w);
    #ifndef SHADOW
    { float z=ivz+ip.w,W=ip.z*z+1.+ip.z;
    #ifdef USE_REVERSED_DEPTH_BUFFER
    if(W>.01) gl_Position.z=min(1.,(ip.x*z+ip.y)/W)*gl_Position.w;
    #else
    if(W>.01) gl_Position.z=max(-1.,(ip.x*z+ip.y)/W)*gl_Position.w;
    #endif
    }
    #endif
    }`,
    cut: IMPCUT + '#define CUT vec2 uv; float lod; vec4 A=impA(uv,lod); if(impCut(A.a,lod)) discard;\n',
    fs: IMPCUT + `void main(){ if(ib.w<1.&&ign(gl_FragCoord.xy,uFrame)<1.-ib.w) discard; vec2 uv; float lod; vec4 A=impA(uv,lod); if(impCut(A.a,lod)) discard; float k=1./max(A.a,.05); vec4 q=textureLod(tImpB,uv,max(0.,lod-.5))*k; vec3 n=q.rgb*2.-1.; n.xz=mat2(irot.x,irot.y,-irot.y,irot.x)*n.xz; n=normalize(n+vec3(0.,.04,0.)); float g=A.r*k/.6,leaf=step(.5,A.g*k); impDepth((q.a*2.-1.)*ip.w); gbuf(mix(barkOf(ib.z)*g,leafCol(itc,g,A.b*k),leaf),n,leaf>.5?2.82:.95,0.,leaf*.55,0.); }` });
  if (gl?.getExtension('EXT_conservative_depth')) { const pre = 'precision highp float; precision highp int; precision highp sampler2D; precision highp sampler3D; uniform mat4 viewMatrix;\n'; const m = new THREE.RawShaderMaterial({ defines: RZ.on ? { USE_REVERSED_DEPTH_BUFFER: '' } : {} /* Raw には three が印を付けない */, glslVersion: THREE.GLSL3, side: impMat.side, uniforms: impMat.uniforms, vertexShader: pre + 'uniform mat4 modelMatrix,projectionMatrix; in vec3 position;\n' + impMat.vertexShader, fragmentShader: '#extension GL_EXT_conservative_depth : require\n#define DEPTH_GE\n' + pre + impMat.fragmentShader }); m.userData.shadow = impMat.userData.shadow; impMat = m; }
  const impQuad = () => { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); return g; };
  return { treeU, treeMat, impMat, impQuad, bakeTrees, toGeo, KINDS, lodBand: +LODW };
}
