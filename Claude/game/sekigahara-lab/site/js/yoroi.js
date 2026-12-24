// アップになる大将の具足。実物の当世具足（二枚胴・桶側胴・毛引威・素懸威）の作りを、組紐一本ずつの形で組む。
// 画像やモデルのデータは持たず、映る人の分だけその場で組み立てる。塗り・組紐・鎖・金箔の質感は描く側（troops.js の gl>1.05）が受け持つ。
import * as THREE from 'three';
import { B } from './motion.js';
import { loft, chain, st } from './bodies.js';
const { sin, cos, PI, max, min, abs, round, floor } = Math, TAU = PI * 2, mix = (a, b, t) => a + (b - a) * t;
export const CORD = 1.1, CHAIN = 1.2, KOZ = 1.3, URU = 1.4, KIN = 1.5; // 組紐 ／ 鎖と家地 ／ 漆を盛った札 ／ 漆の板 ／ 金の金具
const PIT = .0098, W1 = '#ffffff', AU = '#c89a3e', rnd = (n) => { const s = sin(n * 91.7 + 13.1) * 43758.5453; return s - floor(s); };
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
let seed = 1;
/** 札の一段と威糸。S(u, q, e)、L 幅(m)、vis 上の段に隠れない所が始まる割合、dens 威糸の詰まり（.5以上は毛引、0 は無し） */
function row(T, ps, dens, S, L, b, { vis = .16, last = false, lace = true, t = 0, color = W1, arm = 1, ct = 35 } = {}) {
    const n = max(3, round(L / PIT)), nx = min(260, n * 2); T.add(ps, T.sheet(nx, PF.length - 1, (u, v) => { const [q, e] = PF[round(v * (PF.length - 1))], z = abs(sin(PI * u * n)); return S(u, q > .9 ? q - .022 * (1 - z) : q, e + (q > .5 ? .0007 * z : 0)); }, (u, v) => [u * n, PF[round(v * (PF.length - 1))][0]]), color, b, { arm, gl: KOZ, t }); if (!lace || dens < .02) return;
    const C = [], q = (x) => mix(vis, 1, x), id0 = (seed += 400); // 見えている所を 0〜1 として
    if (dens >= .5) for (let i = 0; i < n; i++) { const r = rnd(id0 + i), u = (i + .5 + (r - .5) * .16) / n, h = rnd(id0 + i + .5); C.push({ u: u - .22 / n, du: .48 + .16 * (h - .5), q0: q(-.10), q1: q(.50), w: PIT * (1.02 + .08 * r), th: .0030 + .0006 * h, up: .0016 + .0012 * r, n: 5, len: 5.2, id: id0 + i }); C.push({ u: u - .50 / n, du: 1.05, q0: q(.635), q1: q(.80), w: PIT * .92, th: .0030, up: .0010 + .0008 * h, n: 3, len: 2.1, id: id0 + i + 150 }); }
    else { const gap = mix(.075, .045, dens * 2), m = max(1, round(L / gap)); for (let j = 0; j < m; j++) { const c = (j + .5) / m, d = .0062 / L; for (const s of [-1, 1]) { const k = id0 + j * 4 + s; C.push({ u: c + s * d, du: .05 * s, q0: q(-.10), q1: q(.52), w: .0104, th: .0034, up: .0022, n: 6, len: 5, id: k }); C.push({ u: c + s * d * 1.25, du: -s * d * 2.5 * L / PIT, q0: q(.60), q1: q(.80), w: .0098, th: .0032, up: s > 0 ? .0030 : .0012, n: 4, len: 3, id: k + 2 }); } } }
    if (last) { for (let i = 0; i < n; i++) C.push({ u: (i + .1) / n, du: .9, q0: q(.86), q1: q(.94), w: PIT * .7, th: .0022, up: .0006, n: 2, len: 1.4, id: id0 + i + 260 }); }
    cordAdd(T, ps, cordSet(C, S, L), b, ct); }

/** T = lords.js の道具 { add, sheet, tube, ball, tassel }、w = 人ごとの表 */
export function yoroi(ps, w, T) {
  const { add, sheet, tube, ball, tassel } = T, dens = w.la?.[1] ?? .5, ke = dens >= .5, R1 = (S, L, b, o) => row(T, ps, dens, S, L, b, o);
  // 太い紐（結び・緒）。uv は太さを単位に
  const rope = (pts, r, c, b, n = 30, close = false) => { const g = tube(pts, r, 9, n, close), uv = g.attributes.uv, cv = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)), close), L = cv.getLength() / (r * 2); for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getY(i) * 3 + 200, uv.getX(i) * L); add(ps, g, c, b, { gl: CORD }); };
  const rivet = (p, r, c, b, gl = KIN) => add(ps, ball(r, 9, 6), c, b, { at: p, gl });
  const arc = (rx, rz, cx, cz, a0, a1, y, h, fl) => (u, q, e) => { const a = mix(a0, a1, u), r = e + fl * q; return [cx + sin(a) * (rx + r), y - h * q, cz + cos(a) * (rz + r)]; };

  // ───── 胴 ─────
  const kind = w.dou ?? (ke ? 'ito' : 'mune'), RX = (y) => .172 + .020 * st(.93, 1.26, y), RZ = (y) => .130 + .020 * st(.92, 1.2, y), rowsY = Array.from({ length: 6 }, (_, i) => 1.330 - i * .070);
  rowsY.forEach((y, i) => { const S = arc(RX(y), RZ(y), 0, .004, -PI, PI, y, .083, .003), L = TAU * .165, laced = kind === 'ito' || (kind === 'mune' && i < 2); if (laced) { R1(S, L, spine, { last: i === 5 }); return; }
    if (kind === 'hotoke') return; // 桶側：横長の板を矧ぎ、鋲で留める
    const P2 = [[0, .0005], [.14, .0030], [.20, .0044], [.60, .0062], [.93, .0058], [.975, .0044], [1, .0010], [.97, -.002]]; add(ps, sheet(96, P2.length - 1, (u, v) => { const [q, e] = P2[round(v * (P2.length - 1))]; return S(u, q, e); }, (u, v) => [u * L, P2[round(v * (P2.length - 1))][0] * .083]), W1, spine, { arm: 1, gl: URU });
    for (let k = 0; k < 14; k++) { const a = (k + .5) / 14; rivet(S(a, .34, .0068), .0042, AU, spine); } });
  if (kind === 'hotoke') add(ps, sheet(110, 34, (u, v) => { const a = (u - .5) * TAU, y = mix(1.338, .905, v), f = .5 + .5 * cos(a), bl = .010 * f * st(1.02, 1.20, y) * st(1.34, 1.27, y) - .004 * st(.97, .93, y); return [sin(a) * (RX(y) + .006 + bl * .4), y, .004 + cos(a) * (RZ(y) + .007 + bl)]; }, (u, v) => [u * 1.04, v * .43]), W1, spine, { arm: 1, gl: URU });
  // 脇の引き合わせ：二枚の胴を合わせる縁と、結びの緒
  for (const s of [1, -1]) { for (const d of [-.05, .05]) add(ps, tube(Array.from({ length: 9 }, (_, i) => { const y = mix(1.325, .915, i / 8), a = s * (PI / 2 + .05) + d; return [sin(a) * (RX(y) + .0095), y, .004 + cos(a) * (RZ(y) + .0095)]; }), .0030, 7, 30), W1, spine, { arm: 1, gl: URU }); }
  // 胸板と押付板：漆の板に金の覆輪、八双の鋲
  for (const f of [1, -1]) { const E = (u) => .030 * (2 * u - 1) ** 2 * (f > 0 ? 1 : .6), P = (u, v, o = 0) => { const a = (u - .5) * 1.75, y = 1.322 + (.062 + E(u)) * v, r = 1 - .10 * v * v; return [sin(a) * (.178 * r + o) * f, y, f * (cos(a) * .134 * r + o) + .002 * f]; };
    add(ps, sheet(40, 10, (u, v) => P(u, v, .0035 * sin(PI * min(1, v * 1.05))), (u, v) => [u * .3, v * .07]), W1, B.CHE, { arm: 1, gl: URU }); const rim = []; for (let i = 0; i <= 5; i++) rim.push(P(0, i / 5 * .97, .002)); for (let i = 1; i < 16; i++) rim.push(P(i / 16, 1, .001)); for (let i = 5; i >= 0; i--) rim.push(P(1, i / 5 * .97, .002)); add(ps, tube(rim, .0036, 9, 90), AU, B.CHE, { gl: KIN }); for (const u of [.12, .5, .88]) rivet(P(u, .28, .0045), .0034, AU, B.CHE); }
  // 肩上と、胴を吊る高紐：二本の組紐を責鞐で留める
  const cc = w.cd?.[0] ?? '#6a5a3c'; for (const s of [1, -1]) {
    add(ps, sheet(7, 22, (u, v) => { const a = PI * v, x = (u - .5) * .054; return [s * (.098 + .012 * sin(a)) + x, 1.373 + .046 * sin(a) + .003 * sin(PI * u), .100 * cos(a) - .004]; }, (u, v) => [u * .054, v * .3]), '#17120f', B.CHE, { gl: URU }); for (const e of [-1, 1]) add(ps, tube(Array.from({ length: 12 }, (_, i) => { const a = PI * i / 11; return [s * (.098 + .012 * sin(a)) + e * .027, 1.374 + .046 * sin(a), .100 * cos(a) - .004]; }), .0028, 6, 30), AU, B.CHE, { gl: KIN });
    for (const e of [-.0085, .0085]) { rope([[s * .098 + e, 1.398, .090], [s * .099 + e, 1.386, .113], [s * .097 + e, 1.364, .1345], [s * .096 + e, 1.352, .1395], [s * .096 + e * .8, 1.345, .1385]], .0040, cc, B.CHE, 22); add(ps, new THREE.TorusGeometry(.0058, .0017, 7, 18), AU, B.CHE, { at: [s * .096 + e, 1.3455, .1405], gl: KIN, rx: -.12 }); }
    add(ps, ball(.0088, 14, 10), '#cbbf9f', B.CHE, { sx: [1.75, .85, .75], at: [s * .097, 1.372, .1345], gl: .5 });
    // 胸の鐶：菊座と輪
    { const y = 1.262, a = s * .56, x = sin(a) * (RX(y) + .012), z = .004 + cos(a) * (RZ(y) + .012), g = sheet(48, 4, (u, v) => { const t = u * TAU, r = .0135 * v * (1 + .10 * abs(sin(t * 8)) * v); return [sin(t) * r, cos(t) * r, .0042 * (1 - v * v)]; }); add(ps, g, AU, B.CHE, { ry: a, at: [x, y, z], gl: KIN }); rivet([x + sin(a) * .005, y, z + cos(a) * .005], .0042, AU, B.CHE); add(ps, new THREE.TorusGeometry(.0125, .0019, 8, 28), AU, B.CHE, { rx: -.16, ry: a, at: [x + sin(a) * .007, y - .0125, z + cos(a) * .007], gl: KIN }); } }
  // 背の総角：菊座の環から下げた、太い組紐の結びと二筋の房
  { const y0 = 1.285, zb = -(RZ(1.28) + .016), c = w.ag ?? w.cd?.[0] ?? '#7a2418'; add(ps, new THREE.TorusGeometry(.015, .0024, 8, 28), AU, B.CHE, { at: [0, y0 + .012, zb - .004], gl: KIN }); rope([[0, y0 + .004, zb - .010], [-.024, y0 - .012, zb - .014], [-.062, y0 + .006, zb - .010], [-.070, y0 - .022, zb - .008], [-.030, y0 - .034, zb - .014], [0, y0 - .026, zb - .018], [.030, y0 - .034, zb - .014], [.070, y0 - .022, zb - .008], [.062, y0 + .006, zb - .010], [.024, y0 - .012, zb - .014]], .0062, c, B.CHE, 90, true);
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
      for (let i = 0; i <= 14; i++) e.push(PT(i / 14, 0, .0004)); for (let i = 1; i < 12; i++) e.push(PT(1, i / 12, .0004)); for (let i = 14; i >= 0; i--) e.push(PT(i / 14, 1, .0004)); for (let i = 11; i > 0; i--) e.push(PT(0, i / 12, .0004)); add(ps, tube(e, .0015, 6, 110, true), AU, b[1] + 1, { gl: KIN });
      for (const [u, v] of [[.5, .12], [.28, .5], [.72, .5], [.5, .86]]) rivet(PT(u, v, .0014), .0021, AU, b[1] + 1); for (const l of [-.0070, .0155]) rope([top(.070, l, .0006), top(.084, l, -.0040), top(.096, l, -.0190), top(.094, l, -.0330)], .0013, cc, b[1] + 1, 12); }
    for (const [y, r] of [[.984, .0585], [.826, .0305]]) rope(Array.from({ length: 12 }, (_, i) => { const a = i / 12 * TAU; return [x + sin(a) * r, y + .002 * sin(a * 2), .002 + cos(a) * (r + .003)]; }), .0024, cc, b[1], 40, true);
    // 袖：冠の板と六段の札
    const k = 6, wd = 1.42, r0 = .124, y0 = 1.385; for (let i = 0; i < k; i++) R1(arc(r0, r0 - .004, s * (.158 + i * .0045), 0, out - wd, out + wd, y0 - i * .046, .058, .007), 2 * wd * r0, b[0], { vis: .21, last: i === k - 1 });
    const CR = (u, v, o = 0) => { const a = out + (u * 2 - 1) * (wd + .03), r = r0 + .003 + .005 * sin(PI * v) + o; return [s * .156 + sin(a) * r, y0 + .024 - .038 * v, cos(a) * r]; }; add(ps, sheet(36, 7, (u, v) => CR(u, v), (u, v) => [u * .35, v * .04]), W1, b[0], { arm: 1, gl: URU }); const rim = []; for (let i = 0; i <= 20; i++) rim.push(CR(i / 20, 0)); for (let i = 1; i < 4; i++) rim.push(CR(1, i / 4)); for (let i = 20; i >= 0; i--) rim.push(CR(i / 20, 1)); for (let i = 3; i > 0; i--) rim.push(CR(0, i / 4)); add(ps, tube(rim, .0029, 8, 130, true), AU, b[0], { gl: KIN }); for (const u of [.1, .3, .5, .7, .9]) rivet(CR(u, .5, .002), .0030, AU, b[0]);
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
