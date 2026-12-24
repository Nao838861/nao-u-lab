// アップになる大将の具足。実物の当世具足（二枚胴・桶側胴・毛引威・素懸威）の作りを、組紐一本ずつの形で組む。
// 画像やモデルのデータは持たず、映る人の分だけその場で組み立てる。塗り・組紐・鎖・金箔の質感は描く側（troops.js の gl>1.05）が受け持つ。
import * as THREE from 'three';
import { B } from './motion.js';
import { loft, chain, st } from './bodies.js';
const { sin, cos, PI, max, min, abs, round, floor } = Math, TAU = PI * 2, mix = (a, b, t) => a + (b - a) * t;
export const CORD = 1.1, CHAIN = 1.2, KOZ = 1.3, URU = 1.4, KIN = 1.5; // 組紐 ／ 鎖と家地 ／ 漆を盛った札 ／ 漆の板 ／ 金の金具
const PIT = .0098, W1 = '#ffffff', rnd = (n) => { const s = sin(n * 91.7 + 13.1) * 43758.5453; return s - floor(s); };
const spine = (x, y) => [B.PEL, B.CHE, st(.90, 1.04, y)];
/** 札の断面 [上からの割合, 外への張り]。裾は厚みを見せて折り返す */
const PF = [[0, 0], [.08, .0030], [.55, .0042], [.90, .0046], [.985, .0040], [1, .0018], [.97, -.0014]];

/** 組紐の束を一つの形にまとめる。C = { u, du, q0, q1, w, th, up, n, id }、S(u, q, e) は札の面 */
function cordSet(C, S, L) {
  const K = 4; let nv = 0, ni = 0; for (const c of C) { nv += (c.n + 1) * (K + 1); ni += c.n * K * 6; } const p = new Float32Array(nv * 3), t = new Float32Array(nv * 2), col = new Float32Array(nv), ix = new Uint32Array(ni); let v = 0, k = 0;
  for (const c of C) { const v0 = v; for (let j = 0; j <= c.n; j++) { const s = j / c.n, q = mix(c.q0, c.q1, s), b = sin(PI * min(1, max(0, s * .94 + .03))) ** .55, uc = c.u + c.du * s * PIT / L;
      for (let i = 0; i <= K; i++, v++) { const a = i / K * PI, e = .0040 + c.up * b + sin(a) * c.th * (.35 + .65 * b); p.set(S(uc - cos(a) * c.w * .5 / L, q, e), v * 3); t[v * 2] = c.id + mix(.02, .98, i / K); t[v * 2 + 1] = s * c.len + rnd(c.id) * 9; col[v] = mix(.30, 1, st(0, .30, s)) * mix(.62, 1, st(1, .84, s)) * mix(.55, 1, sin(a) ** .6); } }
    for (let j = 0; j < c.n; j++) for (let i = 0; i < K; i++) { const a = v0 + j * (K + 1) + i, d = a + K + 1; ix.set([a, d, a + 1, a + 1, d, d + 1], k); k += 6; } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.BufferAttribute(t, 2)); g.setIndex(new THREE.BufferAttribute(ix, 1)); g.computeVertexNormals(); g.userData.ao = col; return g;
}

const cordAdd = (T, ps, g, b, t = 35) => { const ao = g.userData.ao; T.add(ps, g, W1, b, { gl: CORD, t, col: (x, y, z, i) => [ao[i], ao[i], ao[i]] }); };
let seed = 1, KG = KIN, AU = '#c89a3e'; // 縁の金具の光り方と色。人ごとに yoroi() で決める
/** 札の一段と威糸。S(u, q, e)、L 幅(m)、vis 上の段に隠れない所が始まる割合、dens 威糸の詰まり（.5以上は毛引、0 は無し） */
function row(T, ps, dens, S, L, b, { vis = .16, last = false, lace = true, t = 0, color = W1, arm = 1, ct = 35, ita = 0 } = {}) {
    if (ita) { // 板札：一枚の板。段の上に結び、その下に二筋の紐
      const nx = min(260, max(12, round(L / .005))); T.add(ps, T.sheet(nx, PF.length - 1, (u, v) => { const [q, e] = PF[round(v * (PF.length - 1))]; return S(u, q, e); }, (u, v) => [u * L / PIT, PF[round(v * (PF.length - 1))][0]]), '#000', b, { gl: .66, col: itaCol((i) => { const r = floor(i / (nx + 1)); return r >= 3 && r <= 5 ? 1 : 0; }) }); if (!lace || dens < .02) return;
      const C = [], m = max(1, round(L / .036)), id0 = (seed += 400), q = (x) => mix(vis, 1, x); for (let j = 0; j < m; j++) for (const s of [-1, 1]) { const u = (j + .5) / m + s * .0050 / L, id = id0 + j * 4 + s; C.push({ u, du: 0, q0: q(-.12), q1: q(.12), w: .0094, th: .0036, up: .0012, n: 5, len: 1.5, id }); C.push({ u, du: 0, q0: q(.17), q1: q(.72), w: .0080, th: .0030, up: .0008, n: 5, len: 3, id: id + 2 }); } cordAdd(T, ps, cordSet(C, S, L), b, ct); return; }
    const n = max(3, round(L / PIT)), nx = min(260, n * 2); T.add(ps, T.sheet(nx, PF.length - 1, (u, v) => { const [q, e] = PF[round(v * (PF.length - 1))], z = abs(sin(PI * u * n)); return S(u, q > .9 ? q - .022 * (1 - z) : q, e + (q > .5 ? .0007 * z : 0)); }, (u, v) => [u * n, PF[round(v * (PF.length - 1))][0]]), color, b, { arm, gl: KOZ, t }); if (!lace || dens < .02) return;
    const C = [], q = (x) => mix(vis, 1, x), id0 = (seed += 400); // 見えている所を 0〜1 として
    if (dens >= .5) for (let i = 0; i < n; i++) { const r = rnd(id0 + i), u = (i + .5 + (r - .5) * .16) / n, h = rnd(id0 + i + .5); C.push({ u: u - .22 / n, du: .48 + .16 * (h - .5), q0: q(-.10), q1: q(.50), w: PIT * (1.02 + .08 * r), th: .0030 + .0006 * h, up: .0016 + .0012 * r, n: 5, len: 5.2, id: id0 + i }); C.push({ u: u - .50 / n, du: 1.05, q0: q(.635), q1: q(.80), w: PIT * .92, th: .0030, up: .0010 + .0008 * h, n: 3, len: 2.1, id: id0 + i + 150 }); }
    else { const gap = mix(.075, .045, dens * 2), m = max(1, round(L / gap)); for (let j = 0; j < m; j++) { const c = (j + .5) / m, d = .0062 / L; for (const s of [-1, 1]) { const k = id0 + j * 4 + s; C.push({ u: c + s * d, du: .05 * s, q0: q(-.10), q1: q(.52), w: .0104, th: .0034, up: .0022, n: 6, len: 5, id: k }); C.push({ u: c + s * d * 1.25, du: -s * d * 2.5 * L / PIT, q0: q(.60), q1: q(.80), w: .0098, th: .0032, up: s > 0 ? .0030 : .0012, n: 4, len: 3, id: k + 2 }); } } }
    if (last) { for (let i = 0; i < n; i++) C.push({ u: (i + .1) / n, du: .9, q0: q(.86), q1: q(.94), w: PIT * .7, th: .0022, up: .0006, n: 2, len: 1.4, id: id0 + i + 260 }); }
    cordAdd(T, ps, cordSet(C, S, L), b, ct); }

/** T = lords.js の道具 { add, sheet, tube, ball, tassel }、w = 人ごとの表 */
export function yoroi(ps, w, T) {
  const { add, sheet, tube, ball, tassel } = T, dens = w.la?.[1] ?? .5, ke = dens >= .5, R1 = (S, L, b, o) => row(T, ps, dens, S, L, b, { ita: w.kyo, ...o });
  AU = w.kyo ? '#5d4a31' : '#c89a3e'; KG = w.kyo ? .66 : KIN; if (w.kyo) kata(ps, w, T, (y) => .172 + .020 * st(.93, 1.26, y), (y) => .130 + .020 * st(.92, 1.2, y));
  // 太い紐（結び・緒）。uv は太さを単位に
  const rope = (pts, r, c, b, n = 30, close = false) => { const g = tube(pts, r, 9, n, close), uv = g.attributes.uv, cv = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)), close), L = cv.getLength() / (r * 2); for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getY(i) * 3 + 200, uv.getX(i) * L); add(ps, g, c, b, { gl: CORD }); };
  const rivet = (p, r, c, b, gl = KG) => add(ps, ball(r, 9, 6), c, b, { at: p, gl });
  const arc = (rx, rz, cx, cz, a0, a1, y, h, fl) => (u, q, e) => { const a = mix(a0, a1, u), r = e + fl * q; return [cx + sin(a) * (rx + r), y - h * q, cz + cos(a) * (rz + r)]; };

  // ───── 胴 ─────
  const kind = w.dou ?? (ke ? 'ito' : 'mune'), RX = (y) => .172 + .020 * st(.93, 1.26, y), RZ = (y) => .130 + .020 * st(.92, 1.2, y), rn = w.kyo ? 14 : 6, rowsY = Array.from({ length: rn }, (_, i) => 1.330 - i * (w.kyo ? .030 : .070));
  rowsY.forEach((y, i) => { const S = arc(RX(y), RZ(y), 0, .004, -PI, PI, y, w.kyo ? .040 : .083, .003), L = TAU * .165, laced = kind === 'ito' || (kind === 'mune' && i < (w.kyo ? rn : 2)); if (laced) { R1(S, L, spine, { last: i === rn - 1 }); return; }
    if (kind === 'hotoke') return; // 桶側：横長の板を矧ぎ、鋲で留める
    const P2 = [[0, .0005], [.14, .0030], [.20, .0044], [.60, .0062], [.93, .0058], [.975, .0044], [1, .0010], [.97, -.002]]; add(ps, sheet(96, P2.length - 1, (u, v) => { const [q, e] = P2[round(v * (P2.length - 1))]; return S(u, q, e); }, (u, v) => [u * L, P2[round(v * (P2.length - 1))][0] * .083]), W1, spine, { arm: 1, gl: URU });
    for (let k = 0; k < 14; k++) { const a = (k + .5) / 14; rivet(S(a, .34, .0068), .0042, AU, spine); } });
  if (kind === 'hotoke') add(ps, sheet(110, 34, (u, v) => { const a = (u - .5) * TAU, y = mix(1.338, .905, v), f = .5 + .5 * cos(a), bl = .010 * f * st(1.02, 1.20, y) * st(1.34, 1.27, y) - .004 * st(.97, .93, y); return [sin(a) * (RX(y) + .006 + bl * .4), y, .004 + cos(a) * (RZ(y) + .007 + bl)]; }, (u, v) => [u * 1.04, v * .43]), W1, spine, { arm: 1, gl: URU });
  // 脇の引き合わせ：二枚の胴を合わせる縁と、結びの緒
  for (const s of [1, -1]) { for (const d of [-.05, .05]) add(ps, tube(Array.from({ length: 9 }, (_, i) => { const y = mix(1.325, .915, i / 8), a = s * (PI / 2 + .05) + d; return [sin(a) * (RX(y) + .0095), y, .004 + cos(a) * (RZ(y) + .0095)]; }), .0030, 7, 30), W1, spine, { arm: 1, gl: URU }); }
  // 胸板と押付板：漆の板に金の覆輪、八双の鋲
  for (const f of w.kyo ? [-1] : [1, -1]) { const E = (u) => .030 * (2 * u - 1) ** 2 * (f > 0 ? 1 : .6), P = (u, v, o = 0) => { const a = (u - .5) * 1.75, y = 1.322 + (.062 + E(u)) * v, r = 1 - .10 * v * v; return [sin(a) * (.178 * r + o) * f, y, f * (cos(a) * .134 * r + o) + .002 * f]; };
    add(ps, sheet(40, 10, (u, v) => P(u, v, .0035 * sin(PI * min(1, v * 1.05))), (u, v) => [u * .3, v * .07]), W1, B.CHE, { arm: 1, gl: URU }); const rim = []; for (let i = 0; i <= 5; i++) rim.push(P(0, i / 5 * .97, .002)); for (let i = 1; i < 16; i++) rim.push(P(i / 16, 1, .001)); for (let i = 5; i >= 0; i--) rim.push(P(1, i / 5 * .97, .002)); add(ps, tube(rim, .0036, 9, 90), AU, B.CHE, { gl: KG }); for (const u of [.12, .5, .88]) rivet(P(u, .28, .0045), .0034, AU, B.CHE); }
  // 肩上と、胴を吊る高紐：二本の組紐を責鞐で留める
  const cc = w.cd?.[0] ?? '#6a5a3c'; if (!w.kyo) for (const s of [1, -1]) {
    add(ps, sheet(7, 22, (u, v) => { const a = PI * v, x = (u - .5) * .054; return [s * (.098 + .012 * sin(a)) + x, 1.373 + .046 * sin(a) + .003 * sin(PI * u), .100 * cos(a) - .004]; }, (u, v) => [u * .054, v * .3]), '#17120f', B.CHE, { gl: URU }); for (const e of [-1, 1]) add(ps, tube(Array.from({ length: 12 }, (_, i) => { const a = PI * i / 11; return [s * (.098 + .012 * sin(a)) + e * .027, 1.374 + .046 * sin(a), .100 * cos(a) - .004]; }), .0028, 6, 30), AU, B.CHE, { gl: KG });
    for (const e of [-.0085, .0085]) { rope([[s * .098 + e, 1.398, .090], [s * .099 + e, 1.386, .113], [s * .097 + e, 1.364, .1345], [s * .096 + e, 1.352, .1395], [s * .096 + e * .8, 1.345, .1385]], .0040, cc, B.CHE, 22); add(ps, new THREE.TorusGeometry(.0058, .0017, 7, 18), AU, B.CHE, { at: [s * .096 + e, 1.3455, .1405], gl: KG, rx: -.12 }); }
    add(ps, ball(.0088, 14, 10), '#cbbf9f', B.CHE, { sx: [1.75, .85, .75], at: [s * .097, 1.372, .1345], gl: .5 });
    // 胸の鐶：菊座と輪
    { const y = 1.262, a = s * .56, x = sin(a) * (RX(y) + .012), z = .004 + cos(a) * (RZ(y) + .012), g = sheet(48, 4, (u, v) => { const t = u * TAU, r = .0135 * v * (1 + .10 * abs(sin(t * 8)) * v); return [sin(t) * r, cos(t) * r, .0042 * (1 - v * v)]; }); add(ps, g, AU, B.CHE, { ry: a, at: [x, y, z], gl: KG }); rivet([x + sin(a) * .005, y, z + cos(a) * .005], .0042, AU, B.CHE); add(ps, new THREE.TorusGeometry(.0125, .0019, 8, 28), AU, B.CHE, { rx: -.16, ry: a, at: [x + sin(a) * .007, y - .0125, z + cos(a) * .007], gl: KG }); } }
  // 背の総角：菊座の環から下げた、太い組紐の結びと二筋の房
  { const y0 = 1.285, zb = -(RZ(1.28) + .016), c = w.ag ?? w.cd?.[0] ?? '#7a2418'; add(ps, new THREE.TorusGeometry(.015, .0024, 8, 28), AU, B.CHE, { at: [0, y0 + .012, zb - .004], gl: KG }); rope([[0, y0 + .004, zb - .010], [-.024, y0 - .012, zb - .014], [-.062, y0 + .006, zb - .010], [-.070, y0 - .022, zb - .008], [-.030, y0 - .034, zb - .014], [0, y0 - .026, zb - .018], [.030, y0 - .034, zb - .014], [.070, y0 - .022, zb - .008], [.062, y0 + .006, zb - .010], [.024, y0 - .012, zb - .014]], .0062, c, B.CHE, 90, true);
    add(ps, ball(.0125, 14, 10), c, B.CHE, { sx: [1.25, 1, .7], at: [0, y0 - .024, zb - .018], gl: CORD }); for (const s of [-1, 1]) { rope([[s * .006, y0 - .030, zb - .016], [s * .018, y0 - .085, zb - .018], [s * .022, y0 - .150, zb - .016]], .0060, c, B.CHE, 24); tassel(ps, [s * .022, y0 - .152, zb - .016], c, .062, B.CHE); } }

  // ───── 袖・籠手 ─────
  for (const s of [1, -1]) { const b = s > 0 ? [3, 4] : [6, 7], x = s * .20, out = s * PI / 2, C = chain([B.CHE, ...b], [1.365, 1.05], .06);
    // 家地の筒：肘と脇に寄る皺。上から鎖を編み付ける
    const R = [[1.392, .036, .050, .80], [1.372, .058, .066, .87], [1.33, .067, .073, .98], [1.24, .064, .069, 1], [1.12, .060, .064, 1], [1.05, .059, .063, 1], [.98, .054, .058, 1], [.90, .043, .048, 1], [.850, .0305, .0375, 1], [.818, .0265, .0335, 1]];
    add(ps, sheet(44, 60, (u, v) => { const t = v * (R.length - 1), i = min(R.length - 2, floor(t)), k = t - i, q = R[i].map((c, j) => mix(c, R[i + 1][j], k)), a = u * TAU, y = q[0], el = st(.11, 0, abs(y - 1.05)), f = 1 + .030 * sin(a * 3 + y * 52 + s) + .022 * sin(a * 5 - y * 88) + el * .060 * sin(y * 175 + 1.4 * cos(a)) * (.5 + .5 * cos(a)); return [x * q[3] + sin(a) * q[1] * f, y, .002 + cos(a) * q[2] * f]; }, (u, v) => [u * .40, v * .56]), W1, C, { t: 36, gl: CHAIN });
    for (let i = 0; i < 6; i++) { const a = out + (i - 2.5) * .36, y0 = 1.232 - .02 * (i % 2); add(ps, sheet(4, 7, (u, v) => { const y = y0 - .062 * v, e = .0035 * (1 - (2 * u - 1) ** 2) * sin(PI * min(1, v * 1.1 + .02)) ** .3, r = .070, ww = (u - .5) * .15; return [x + sin(a + ww) * (r + e), y, cos(a + ww) * (r + e + .004)]; }, (u, v) => [u * .012, v * .06]), W1, b[0], { arm: 1, gl: URU }); }
    { const P = [[1.075, 0, .012], [1.055, .7, .012], [1.030, 1, .009], [1.005, .7, .006], [.988, 0, .002]]; add(ps, sheet(26, 12, (u, v) => { const a = out - s * .55 + (u - .5) * 1.15, y = mix(1.086, .990, v), k = sin(PI * v) ** .5 * sin(PI * u) ** .35, r = .063 + .013 * k + .0014 * cos(u * PI * 14) * k; return [x + sin(a) * r, y, cos(a) * (r + .003)]; }, (u, v) => [u * .07, v * .09]), W1, b[1], { arm: 1, gl: URU }); } // 肘金
    for (let i = 0; i < 9; i++) { const a = out + (i - 4) * .285; add(ps, sheet(5, 12, (u, v) => { const y = .980 - .158 * v, r = .0585 - .0262 * v, ww = (u - .5) * .215, e = .0042 * (1 - (2 * u - 1) ** 2) * min(1, sin(PI * v) * 5); return [x + sin(a + ww) * (r + e), y, cos(a + ww) * (r + e + .003)]; }, (u, v) => [u * .013, v * .16]), W1, b[1], { arm: 1, gl: URU }); for (const y of [.970, .832]) rivet([x + sin(a) * (y > .9 ? .0625 : .0395), y, cos(a) * (y > .9 ? .0655 : .0425)], .0021, AU, b[1]); }
    // 手甲：甲に沿う一枚板。先は指の付け根までで丸く、縁を取り、中指に掛け紐を通す
    { const top = (D, L, o = 0) => [x + s * (mix(.0205, .0430, st(-.005, .074, D)) + .0034 - .012 * (L / .040) ** 2 * (.7 + .3 * st(0, .06, D)) + o), .79 - D, L - .001], W = (q) => mix(.0285, .0385, st(0, .75, q)) * (1 - .16 * st(.75, 1, q)), PT = (u, v, o) => { const l = (u * 2 - 1) * W(v), D = -.020 + v * (.099 - .016 * (u * 2 - 1) ** 2); return top(D, l, o + .0026 * sin(PI * u) ** .5 * sin(PI * v) ** .5); }, e = []; add(ps, sheet(22, 18, (u, v) => PT(u, v, 0), (u, v) => [u * .07, v * .09]), W1, b[1] + 1, { arm: 1, gl: URU });
      for (let i = 0; i <= 14; i++) e.push(PT(i / 14, 0, .0004)); for (let i = 1; i < 12; i++) e.push(PT(1, i / 12, .0004)); for (let i = 14; i >= 0; i--) e.push(PT(i / 14, 1, .0004)); for (let i = 11; i > 0; i--) e.push(PT(0, i / 12, .0004)); add(ps, tube(e, .0015, 6, 110, true), AU, b[1] + 1, { gl: KG });
      for (const [u, v] of [[.5, .12], [.28, .5], [.72, .5], [.5, .86]]) rivet(PT(u, v, .0014), .0021, AU, b[1] + 1); for (const l of [-.0070, .0155]) rope([top(.070, l, .0006), top(.084, l, -.0040), top(.096, l, -.0190), top(.094, l, -.0330)], .0013, cc, b[1] + 1, 12); }
    for (const [y, r] of [[.984, .0585], [.826, .0305]]) rope(Array.from({ length: 12 }, (_, i) => { const a = i / 12 * TAU; return [x + sin(a) * r, y + .002 * sin(a * 2), .002 + cos(a) * (r + .003)]; }), .0024, cc, b[1], 40, true);
    // 袖：冠の板と六段の札
    const k = 6, wd = 1.42, r0 = .124, y0 = 1.385; for (let i = 0; i < k; i++) R1(arc(r0, r0 - .004, s * (.158 + i * .0045), 0, out - wd, out + wd, y0 - i * .046, .058, .007), 2 * wd * r0, b[0], { vis: .21, last: i === k - 1 });
    const CR = (u, v, o = 0) => { const a = out + (u * 2 - 1) * (wd + .03), r = r0 + .003 + .005 * sin(PI * v) + o; return [s * .156 + sin(a) * r, y0 + .024 - .038 * v, cos(a) * r]; }; add(ps, sheet(36, 7, (u, v) => CR(u, v), (u, v) => [u * .35, v * .04]), W1, b[0], { arm: 1, gl: URU }); const rim = []; for (let i = 0; i <= 20; i++) rim.push(CR(i / 20, 0)); for (let i = 1; i < 4; i++) rim.push(CR(1, i / 4)); for (let i = 20; i >= 0; i--) rim.push(CR(i / 20, 1)); for (let i = 3; i > 0; i--) rim.push(CR(0, i / 4)); add(ps, tube(rim, .0029, 8, 130, true), AU, b[0], { gl: KG }); for (const u of [.1, .3, .5, .7, .9]) rivet(CR(u, .5, .002), .0030, AU, b[0]);
    for (const u of [.30, .5, .70]) { const p = CR(u, .1, .004), z = p[2]; rope([[p[0], p[1] - .004, z], [p[0] - s * .012, 1.424, z * .86], [s * .150, 1.424, z * .72], [s * .118, 1.412, z * .62]], .0036, cc, (X) => [B.CHE, b[0], st(.125, .165, abs(X))], 20); add(ps, ball(.0062, 10, 8), cc, b[0], { at: [p[0] - s * .010, 1.421, z * .88], gl: CORD }); } }

  // ───── 草摺・佩楯 ─────
  { const n = 96, C = []; for (let i = 0; i < n; i++) C.push({ u: (i + .5) / n, du: .1, q0: 0, q1: 1, w: .0106, th: .0034, up: .0010, n: 3, len: 7, id: 9000 + i }); cordAdd(T, ps, cordSet(C, (u, q, e) => { const a = u * TAU, r = e + .012 * q; return [sin(a) * (.181 + r), .940 - .062 * q, .003 + cos(a) * (.138 + r)]; }, TAU * .165), B.PEL); } // 揺糸
  const N = 7; for (let i = 0; i < N; i++) { const a = i / N * TAU + .45, hw = PI / N * .93, cz = cos(a), bn = (x, y) => [B.PEL, x > 0 ? 9 : 12, st(.90, .60, y) * .55 * (cz > -.3 ? 1 : .35)]; for (let k = 0; k < 5; k++) { const e = hw * (1 + k * .006); R1(arc(.190 + k * .013, .147 + k * .013, 0, 0, a - e, a + e, .892 - k * .047, .058, .007), 2 * e * (.17 + k * .013), bn, { vis: .19, last: k === 4 }); } }
  for (const s of [1, -1]) { const x = s * .095, C = chain(s > 0 ? [9, 10, 11] : [12, 13, 14], [.465, .085], .06); for (let k = 0; k < 5; k++) R1(arc(.119, .134, x, .002, s * .35 - 1.25, s * .35 + 1.25, .775 - k * .046, .056, .003), 2.5 * .125, C, { vis: .18, lace: false }); }
}

/** 兜の錣。五段の札を威す（座標は縮める前） */
export function shikoro(ps, w, T, { CY, CZ, W, H }) {
  const sh = w.h.sh, dens = sh.lace ? (w.la?.[1] ?? .5) : 0;
  for (let i = 0; i < 5; i++) row(T, ps, dens, (u, v, e) => { const a = mix(1 + i * .015, TAU - 1 - i * .015, u), r = e + .017 * W * v; return [sin(a) * (.127 + i * .0185 * W + r), CY - .008 - i * .030 - .040 * v, CZ - .002 + cos(a) * (.136 + i * .0165 * W + r)]; }, (TAU - 2) * (.131 + i * .0175 * W), H, { vis: .25, last: i === 4, color: sh.c, arm: 0, ct: sh.lace === 2 ? 37 : 35 });
}

// ───────────────── 肖像の線へ合わせた兜 ─────────────────
// D = lords.js の表（mm・度）。形は左右対称に解いてあり、D.pose は肖像の角度に合わせる時だけの向き（window.__AWASE、本編では 0）
export function fitKabuto(ps, w, hi, T, D, HEA) {
  const { add, sheet, tube, ball } = T, v = D.v, R = PI / 180, Q = (a, b) => hi ? a : b, IR = .66, MT = .94, po = globalThis.__AWASE ? D.pose : { rx: D.pose.rx, ry: 0, rz: 0, tx: 0, yw: 0, x0: 0 };
  const [ca, sa, cb, sb, cc, sc] = [cos(po.rx * R), sin(po.rx * R), cos(po.ry * R), sin(po.ry * R), cos(po.rz * R), sin(po.rz * R)];
  /** 頭の座標（mm、y は 1.5 m から）→ kabuto() の中の座標。最後に掛かる縮みを先に戻しておく */
  const W3 = ([x, y, z]) => { y -= 60; let a = x * cc - y * sc, b = x * sc + y * cc, c = z; [b, c] = [b * ca - c * sa, b * sa + c * ca]; [a, c] = [a * cb + c * sb, -a * sb + c * cb]; return [(a + po.tx) / 940, 1.44 + (1.5 + (b + 60) / 1000 - 1.462) / .93, c / 940]; };
  const h3 = (x, y, z) => rnd(x * 17.3 + y * 57.9 + z * 113.1), ns = (x, y, z) => { const i = floor(x), j = floor(y), k = floor(z), f = x - i, g = y - j, h = z - k, s = (t) => t * t * (3 - 2 * t), L = (a, b, t) => a + (b - a) * t, [p, q, r] = [s(f), s(g), s(h)]; return L(L(L(h3(i, j, k), h3(i + 1, j, k), p), L(h3(i, j + 1, k), h3(i + 1, j + 1, k), p), q), L(L(h3(i, j, k + 1), h3(i + 1, j, k + 1), p), L(h3(i, j + 1, k + 1), h3(i + 1, j + 1, k + 1), p), q), r); };
  const fb = (x, y, z, f) => .55 * ns(x * f, y * f, z * f) + .3 * ns(x * f * 2.3, y * f * 2.3, z * f * 2.3) + .15 * ns(x * f * 5.1, y * f * 5.1, z * f * 5.1);
  /** 錆：地の色と錆の色を、模様の濃さで混ぜる */
  const rust = (a, b, f = 90, lo = .42, hi2 = .66, k = null) => (x, y, z, i) => { const m = fb(x, y, z, f), q = st(lo, hi2, m) * (k ? k(i) : 1), d = .78 + .44 * ns(x * 700, y * 700, z * 700); return [0, 1, 2].map((j) => mix(a[j], b[j], q) * d); };
  const Hx = (s) => [1, 3, 5].map((i) => (parseInt(s.slice(i, i + 2), 16) / 255) ** 2.2), put = (g, c, o = {}) => { g.userData.part = part; return add(ps, g, '#000', HEA, { gl: IR, ...o, ...(typeof c === 'function' ? { col: c } : { col: () => c }) }); };
  const S = (nu, nv, f, uv, cl) => sheet(nu, nv, (a, b) => W3(f(a, b)), uv, cl), TB = (p, r, s, n, cl) => tube(p.map(W3), r / 1000, s, n, cl), BL = (p, r, sx) => { const g = ball(r / 1000, Q(10, 6), Q(7, 4)); if (sx) g.scale(...sx); const q = W3(p); g.translate(...q); return g; };
  let part = 1;
  // 鉢：断面は超楕円、62間の筋
  const N = 62, base = Hx('#51493a'), rs = Hx('#5e4429'), dk = Hx('#3a332a'), pr = (t) => { const a = t * PI / 2; return [max(0, cos(a)) ** (2 / v.e) * (1 + v.f * sin(2 * a) * .15), sin(a) ** (2 / v.e)]; };
  const nu = N * Q(8, 1), nv = Q(34, 9), bw = (a, t, o = 0) => { const [r, y] = pr(t); return [sin(a) * (v.a * r + o), v.y0 + v.h * y, v.cz + cos(a) * (v.b * r + o)]; }, rib = (u) => { const q = abs(((u * N) % 1 + 1) % 1 - .5) * 2; return Math.exp(-(((1 - q) / .22) ** 2)); };
  put(S(nu, nv, (u, t) => { const r = pr(t)[0]; return bw(u * TAU, t, hi ? 2.4 * rib(u) * min(1, r / .22) - .6 * min(1, r / .22) : 0); }, null, 1), rust(base, rs, 210, .36, .66, hi ? (i) => .15 + .75 * (1 - rib((i % (nu + 1)) / nu)) : null));
  // 四天の鋲と、響の穴の座
  if (hi) for (const a of [-.42, .42, 1.25, -1.25, 2.4, -2.4]) for (const t of [.50, .60]) { put(BL(bw(a, t, 2.2), 2.1), dk); }
  // 天辺の金物：座、括れ、玉縁の二段
  part = 2; const top = v.y0 + v.h, ax = (r, y) => (a) => [sin(a) * r, top + y, v.cz + cos(a) * r], brz = rust(Hx('#54452f'), Hx('#7d633d'), 260), rev = (L, n = Q(48, 14)) => put(S(n, L.length - 1, (u, t) => { const [r, y] = L[round(t * (L.length - 1))]; return ax(r, y)(u * TAU); }, null, 1), brz);
  rev([[27.5, -5.5], [28.2, -4], [27, -2.6], [22, -.4], [15.5, 2.2], [15.5, 3.4], [12.4, 4.2], [12.0, 6], [12.8, 8.6], [13.6, 11], [9, 11.4], [0, 11]]);
  if (hi) for (const [n, r, y, q] of [[26, 13.4, 11.2, 1.55], [26, 13.0, 7.6, 1.35], [30, 15.6, 2.6, .9]]) for (let i = 0; i < n; i++) put(BL(ax(r, y)(i / n * TAU), q), brz);
  // 腰巻と眉庇
  part = 3; const ring = (o, y) => Array.from({ length: Q(72, 20) }, (_, i) => { const a = i / Q(72, 20) * TAU; return [sin(a) * (v.a + o), v.y0 + y, v.cz + cos(a) * (v.b + o)]; });
  put(TB(ring(1.6, .5), 2.0, Q(7, 4), Q(160, 40), true), brz); const A = v.A * R, bo = (a) => v.o0 + v.o1 * cos(a), bd = (a) => v.d0 + v.d1 * cos(a);
  const br = (u, t) => { const a = (u - .5) * 2 * A, o = mix(1, bo(a), t) + 1.6 * sin(PI * t); return [sin(a) * (v.a + o), v.y0 - bd(a) * t, v.cz + cos(a) * (v.b + o)]; }; put(S(Q(110, 24), Q(12, 3), br), rust(Hx('#4d463b'), Hx('#8a6236'), 260, .48, .60)); put(TB(Array.from({ length: 40 }, (_, i) => br(i / 39, 1)), 1.3, Q(7, 4), Q(120, 24)), rust(Hx('#5c4b36'), Hx('#94774c'), 260));
  // 錣：六段の板札。段の境ごとに素懸の結びを置く
  part = 4; const NR = 6, fr = (k, s) => (v.fa0 + (v.fa1 - v.fa0) * k + s * (globalThis.__AWASE ? v.fs : 0) * k) * R, sk = (k, a, o) => { const m = 1 + k * (v.q2 * cos(2 * a) + v.q3 * cos(3 * a)), q = k + v.sc * k * (1 - k) / 100, X = v.a + v.oa + (v.Wa - v.a - v.oa) * q, Z = v.b + v.oa + (v.Wb - v.b - v.oa) * q; return [sin(a) * (X * m + o) + (globalThis.__AWASE ? v.x2 * k : 0), v.y0 + (v.wy - v.y0) * k + k * (v.wt * (cos(a) + .3) + v.t2 * cos(2 * a) + v.t3 * cos(3 * a) + v.t4 * cos(4 * a) + (globalThis.__AWASE ? v.u1 * sin(a) : 0)), v.cz + (v.wz - v.cz) * k + cos(a) * (Z * m + o)]; }, kk = (i) => { const k = i / NR; return k + v.g * k * (1 - k); }, PL = [[0, -2.6], [.10, -.6], [.35, .3], [.6, .55], [.74, .6], [.86, .6], [.94, .6], [.985, .2], [1, -1.0], [.96, -2.4]], iron = rust(Hx('#474644'), Hx('#6b5238'), 260, .56, .70);
  for (let i = 0; i < NR; i++) { const k0 = kk(i) - (i ? .022 : 0), k1 = kk(i + 1), P = (u, q, e) => { const k = mix(k0, k1, q), a = mix(fr(k, 1), TAU - fr(k, -1), u); return sk(k, a, e); };
    put(S(Q(200, 40), PL.length - 1, (u, t) => { const [q, e] = PL[round(t * (PL.length - 1))]; return P(u, q, e); }), hi ? (x, y, z, n) => { const c = iron(x, y, z, n), row_ = floor(n / 201), e = row_ >= 5 && row_ <= 8 ? st(.42, .56, fb(x + 3, y, z, 420)) : 0, b = [.26, .15, .06]; return c.map((q, j) => mix(q, b[j], e * .8)); } : iron, { gl: IR });
    part = 9; for (const s of [0, 1]) put(TB([0, .25, .5, .75, .97].map((q) => P(s, q, .2)), 1.25, Q(6, 4), Q(10, 3)), rust(Hx('#6a4e34'), Hx('#a3805a'), 200)); part = 4;
    if (hi && i < NR) { const C = [], Lm = (TAU - 2) * mix(v.a, v.Wa, kk(i)) / 1000, m = 9, id0 = (seed += 90); for (let j = 0; j < m; j++) { const u = (j + .36) / m, d = .0036 / Lm; for (const s of [-1, 1]) { const id = id0 + j * 4 + s; C.push({ u: u + s * d, du: .05 * s, q0: -.34, q1: .02, w: .0078, th: .0036, up: .0012, n: 6, len: 1.6, id }); C.push({ u: u + s * d + .0035 / Lm, du: .12 * s, q0: -.02, q1: .36, w: .0076, th: .0034, up: .0008, n: 6, len: 1.6, id: id + 2 }); } } { const g = cordSet(C, (u, q, e) => W3(P(u, q, (e - .0032) * 1000)), Lm); g.userData.part = 8; const ao = g.userData.ao; add(ps, g, W1, HEA, { gl: CORD, col: (x, y, z, i) => [.034, .038, .066].map((q) => q * (.35 + .9 * ao[i])) }); } } }
  // 吹返：根元の細い葉形の板
  part = 5; const f = D.fuk, lac = rust(Hx('#231d1a'), Hx('#6a4a2c'), 240, .66, .74); for (const s of [1, -1]) { const pt = (u, t) => { const q = [0, 1, 2].map((i) => { const c = 'xyz'[i]; return (1 - t) ** 2 * f['s' + c] + 2 * t * (1 - t) * f['m' + c] + t * t * f['e' + c]; }), wi = [f.w0, f.w1, f.w2, f.w3, f.w4], x = min(3.9999, t * 4), i = floor(x); let wd = mix(wi[i], wi[i + 1], x - i); if (t > .8) wd = f.w4 + (f.w3 - f.w4) * Math.sqrt(max(0, 1 - ((t - .75) / .25) ** 2)); const a = (f.ya + (f.yb - f.ya) * t) * R; return [s * (q[0] + sin(a) * wd * u), q[1] + sin(f.p * R) * wd * u, q[2] + cos(a) * wd * u + 3.5 * (1 - u * u)]; };
    put(S(Q(16, 5), Q(26, 7), (u, t) => pt(u * 2 - 1, t)), lac, { gl: IR }); put(TB([...Array.from({ length: 17 }, (_, i) => pt(-1, i / 16)), ...[-.5, 0, .5].map((u) => pt(u, 1)), ...Array.from({ length: 17 }, (_, i) => pt(1, 1 - i / 16))], 1.25, Q(6, 4), Q(90, 20)), rust(Hx('#4a3628'), Hx('#9a7048'), 260)); }
  // 前立：透かし彫りの台と燭台
  part = 6; const d = D.dai, yw = po.yw * R, pl = (X, Y, dz = 0) => { const Z = d.k * X * X + d.s * (Y - 70) + dz; return [po.x0 + X * cos(yw) + Z * sin(yw), Y, d.z0 - X * sin(yw) + Z * cos(yw)]; }, cu = rust(Hx('#64563f'), Hx('#7a6547'), 300), dark = rust(Hx('#413930'), Hx('#4d4031'), 260), mi = (q) => [-q[0], q[1]], LN = (L, dz, r, s, n, c = cu, cl) => put(TB(L.map((p) => pl(p[0], p[1], dz)), r, s, n, cl), c), th = 1.6;
  const no = d.o.length, ni = d.i.length; LN(d.o, th, 1.55, Q(7, 4), Q(120, 24)); LN(d.i, th, 1.45, Q(7, 4), Q(90, 20)); for (const m of [(q) => q, mi]) for (const [a, b] of [[d.o[no - 1], d.V], [d.V, d.i[0]]]) LN([m(a), m([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]), m(b)], th, 1.3, Q(6, 4), Q(8, 2));
  if (!hi) put(S(28, 3, (u, t) => { const a = d.o[round(u * (no - 1))], b = d.i[round((1 - u) * (ni - 1))]; return pl(mix(a[0], b[0], t), mix(a[1], b[1], t)); }), dark); else {
    // 花：花びら16〜22枚の丸い盛り上がり。唐草：巻いた管と、先の玉
    for (const [x, y, r] of D.fl) { const n = r > 5 ? 20 : 14; put(S(n * 6, 7, (u, t) => { const a = u * TAU, p = abs(cos(a * n / 2)), q = r * t * (1 - .10 * (1 - p) * t); return pl(x + sin(a) * q, y + cos(a) * q, 2.8 + 2.3 * sin(PI * min(1, .3 + t * .7)) * (.72 + .28 * p) - (t > .99 ? 2 : 0)); }, null, 1), cu); put(BL(pl(x, y, 5.0), r * .23, [1, 1, .7]), cu); }
    D.sp.forEach(([x, y, r], i) => { const s = i % 2 ? 1 : -1, a0 = rnd(i + 5) * TAU, L = Array.from({ length: 15 }, (_, j) => { const q = j / 14, a = a0 + s * q * 6.0, k = r * (1.10 - .74 * q); return [x + sin(a) * k, y + cos(a) * k]; }); put(TB(L.map((p, j) => pl(p[0], p[1], 1.6 + 1.6 * j / 14)), max(.75, r * .30), 6, 24), cu); put(BL(pl(L[14][0], L[14][1], 3.4), r * .28), cu); const b = a0 + 2.1; put(BL(pl(x + sin(b) * r, y + cos(b) * r, 2.2), r * .30, [1, 1, .7]), cu); }); }
  part = 7; const lm = D.la, cx = D.cx, zo = -7; put(S(Q(40, 12), lm.length - 1, (u, t) => { const [y, r] = lm[round(t * (lm.length - 1))], a = u * TAU, p = pl(cx + sin(a) * r, y, zo); p[2] += cos(a) * r * .62; return p; }, null, 1), dark); LN(D.hd, zo, 2.7, Q(9, 4), Q(44, 10), dark); LN(D.su, zo, 2.0, Q(8, 4), Q(10, 3), dark); if (hi) { put(BL(pl(...D.hd[8], zo), 2.4), dark); put(BL(pl(...D.su[2], zo), 2.3), dark); }
}

/** 胸元を開けた襟：肌、白い襟、錦の襟。lords.js の collar() から左近だけが使う */
export function eri(ps, w, T, CHE) {
  const { add, sheet } = T, cr = (L, t) => { const n = L.length - 1, x = min(n - 1e-6, t * n), i = floor(x), u = x - i, a = L[max(0, i - 1)], b = L[i], c = L[i + 1], d = L[min(n, i + 2)]; return [0, 1, 2].map((k) => .5 * (2 * b[k] + (c[k] - a[k]) * u + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * u * u + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * u ** 3)); };
  const A = [[0, 1.440, -.070], [.062, 1.436, -.010], [.056, 1.408, .058], [.030, 1.368, .112], [-.006, 1.322, .146]], Bq = [[0, 1.433, -.082], [.073, 1.429, -.012], [.070, 1.400, .062], [.045, 1.358, .116], [.012, 1.312, .147]], Cq = [[0, 1.424, -.098], [.104, 1.404, -.012], [.112, 1.378, .058], [.104, 1.345, .104], [.092, 1.308, .136]];
  const nz = (x, y) => { const i = floor(x), j = floor(y), f = x - i, g = y - j, h = (a, b) => rnd(a * 13.1 + b * 71.7), s = (t) => t * t * (3 - 2 * t); return mix(mix(h(i, j), h(i + 1, j), s(f)), mix(h(i, j + 1), h(i + 1, j + 1), s(f)), s(g)); };
  add(ps, sheet(16, 24, (u, v) => { const t = mix(.18, 1, v), p = cr(A, t), q = 2 * u - 1; return [p[0] * q * 1.02, p[1] - .002 + .012 * (1 - v) ** 2, p[2] - .006 - .022 * (1 - v) ** 2 + .010 * (1 - q * q) * (1 - v)]; }), '#000', CHE, { gl: .3, col: (x, y, z) => { const k = .95 - .22 * st(.014, .002, abs(abs(x) - .016)) * st(1.36, 1.40, y); return [.128 * k, .064 * k, .034 * k]; } });
  const pu = [.046, .019, .027], or = [.185, .080, .024]; for (const s of [1, -1]) { const o = s > 0 ? .0035 : 0, band = (P, Q, m, th) => (u, v) => { const a = cr(P, v), b = cr(Q, v), k = th * sin(PI * min(1, max(0, u))) + o * v + .0012 * sin(v * 37 + u * 5); return [s * mix(a[0], b[0], u), mix(a[1], b[1], u) + k * .5, mix(a[2], b[2], u) + k]; };
    add(ps, sheet(8, 60, band(A, Bq, 0, .0045), (u, v) => [u * .03, v * .3 + s]), '#000', CHE, { gl: .71, col: (x, y, z) => { const k = .80 + .28 * nz(x * 500, y * 130); return [.42 * k, .335 * k, .235 * k]; } });
    add(ps, sheet(70, 130, band(Bq, Cq, 0, .0065), (u, v) => [u * .08, v * .3 + s]), '#000', CHE, { gl: .73, col: (x, y, z) => { const n = nz(x * 170 + 9, (y + z) * 170) * .55 + nz(x * 420, (y - z) * 420) * .45, k = st(.52, .60, n) * (.5 + .5 * st(.35, .65, nz(x * 40, y * 40 + 5))); return pu.map((q, i) => mix(q, or[i], k)); } }); }
}
/** 古びた鉄の板札の色。e = 縁の擦れ */
const itaCol = (edge) => (x, y, z, i) => { const h = (a, b, c) => { const q = floor(a), r = floor(b), s = floor(c), f = a - q, g = b - r, k = c - s; return mix(mix(mix(rnd(q * 3 + r * 57 + s * 113), rnd(q * 3 + 3 + r * 57 + s * 113), f), mix(rnd(q * 3 + r * 57 + 57 + s * 113), rnd(q * 3 + 3 + r * 57 + 57 + s * 113), f), g), mix(mix(rnd(q * 3 + r * 57 + s * 113 + 113), rnd(q * 3 + 3 + r * 57 + s * 113 + 113), f), mix(rnd(q * 3 + r * 57 + 57 + s * 113 + 113), rnd(q * 3 + 3 + r * 57 + 57 + s * 113 + 113), f), g), k); }, n = .6 * h(x * 260, y * 260, z * 260) + .4 * h(x * 620, y * 620, z * 620), w = max(st(.62, .74, n), (edge ? edge(i) : 0) * st(.34, .50, n)); return [.052, .048, .042].map((c, j) => mix(c * (.8 + .4 * n), [.20, .115, .048][j], w * .85)); };
/** 肩上：板札に素懸の結び。古びた縁 */
function kata(ps, w, T, RX, RZ) {
  const { add, sheet, tube } = T; for (const s of [1, -1]) { const L = [[.100, 1.324, .1375], [.114, 1.368, .108], [.114, 1.408, .052], [.108, 1.418, -.010], [.104, 1.385, -.095]], P = (u, v, e = 0) => { const n = 4, x = min(n - 1e-6, v * n), i = floor(x), k = x - i, a = L[max(0, i - 1)], b = L[i], c = L[i + 1], d = L[min(n, i + 2)], q = [0, 1, 2].map((j) => .5 * (2 * b[j] + (c[j] - a[j]) * k + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * k * k + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * k ** 3)), up = st(0, .45, v) * st(1.2, .8, v), h = .003 * sin(PI * u) + e; return [s * (q[0] + (u - .5) * .036), q[1] + h * mix(.35, 1, up), q[2] + h * mix(1, .2, up)]; };
    add(ps, sheet(12, 60, (u, v) => P(u, v, .004), (u, v) => [u * .036, v * .3]), '#000', B.CHE, { gl: .66, col: itaCol(0) }); for (const e of [0, 1]) add(ps, tube(Array.from({ length: 24 }, (_, i) => P(e, i / 23, .004)), .0019, 6, 60), AU, B.CHE, { gl: KG });
    const C = [], id0 = (seed += 60); for (let i = 0; i < 8; i++) for (const c of [.5]) for (const d of [-1, 1]) C.push({ u: c + d * .13, du: 0, q0: .06 + i * .115, q1: .06 + i * .115 + .075, w: .0080, th: .0024, up: .0004, n: 5, len: 2.2, id: id0 + i * 4 + d + c * 3 }); cordAdd(T, ps, cordSet(C, (u, q, e) => P(u, q, e + .003), .036), B.CHE); }
  const a0 = .62, F = (u, o = 0) => { const a = (u * 2 - 1) * a0; return [sin(a) * (RX(1.33) + .004 + o), 1.330 - .007 * (2 * u - 1) ** 2, .004 + cos(a) * (RZ(1.33) + .004 + o)]; }; add(ps, tube(Array.from({ length: 40 }, (_, i) => F(i / 39)), .0034, 8, 100), AU, B.CHE, { gl: KG });
}
