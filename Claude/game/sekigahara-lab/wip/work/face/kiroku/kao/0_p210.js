// 寄りの武将の顔と髪。共通の頭（data/head.bin）を、人ごとの表 KAO で骨格から曲げる。
// 1. 目印の点（LM）に「何 mm 動かすか」を書き、3次元の RBF（核 r ＋ 一次式）で頭全体へなめらかに広げる。目のまわりは固まりのまま動かす。
// 2. 顔の前だけ三角形を 16 倍に細かくし、皺・瞼の線・肌の色は細かい点に描く。描く位置は「曲げる前の座標」で書くので、誰の顔でも同じ部位に乗る。
// 3. 眉・髭・髪は一本ずつの細い帯。生え際は（横の角度, 縦の角度）の折れ線で持つ。
import * as THREE from 'three';
import { B } from './motion.js';
import { st } from './bodies.js';
const { sin, cos, PI, max, min, abs, hypot, atan2, sqrt, exp, sign, floor } = Math, TAU = PI * 2, DEG = 180 / PI, mix = (a, b, t) => a + (b - a) * t, G = (v, c, w) => exp(-(((v - c) / w) ** 2)), noise = (n) => { const s = sin(n * 127.1) * 43758.5453; return s - floor(s); };
const HAIR = .82, C0 = [0, 1.540, -.012], EYE = [.0317, 1.545, .0734];

// ───────────────── 人ごとの表（長さは mm、＋は 広い・長い・前へ） ─────────────────
const BASE = {
  // 輪郭：こめかみ、頬骨の横、頬骨の前、頬、頬の下（−でこける）、えら、えらの高さ（＋で下）、顎の幅、顎の長さ、顎の出、首、額の高さ
  tem: 0, zy: 0, zf: 0, ck: 0, ho: 0, jaw: 0, jh: 0, kw: 0, kl: 0, kp: 0, nk: 0, fh: 0,
  // 眉の骨の出、眉の骨の下がり、目の奥まり、鼻の付け根、鼻筋のこぶ、鼻先の出、鼻先の下がり、鼻の長さ、小鼻
  bo: 0, bd: 0, ed: 0, na: 0, hu: 0, nt: 0, nd: 0, nl: 0, nw: 0,
  // 口：幅の倍率、口角の下がり、上唇・下唇の厚みの倍率、鼻の下の長さ、口もとの出
  mw: 1.04, mc: 0, lu: .56, ll: .72, ph: 0, mp: 0,
  // 目：大きさ、吊り（度）、瞼の下り（0〜1）、間隔、二重の線、涙袋
  es: 1.03, et: 0, eo: .18, ex: 0, lid: .25, bag: .25,
  // 皺：眉間、額、目尻、ほうれい線、口の横、しみ。肌：色の掛け率、赤み、剃り跡
  wg: .4, wf: 0, we: 0, wn: .25, wm: 0, sp: 0, sk: [1, 1, 1], red: .25, stub: .15,
  br: { y: 0, up: 3, ar: 1.5, w: 1, l: 1, n: 1, g: 0 }, // 眉：高さ、外上がり、弧、太さ、長さ、濃さ、白髪
  hr: { g: 0, n: 1 },
};
// mu 口髭 { w 半幅, h 太さ, d 端の下がり, c 端の跳ね, n 濃さ, l 毛の長さ, gap 中央のあき, g 白髪 } ／ go 顎髭 { w, l, n, s 下唇の下, g } ／ fb 頬までの髭 { l, n, up, g }
// hr 髪 { g 白髪, n 量, len もみあげの毛の長さ, loose 項の後れ毛, k 結い方, sak 月代, th/side/top 厚み, band 鉢巻の高さ, wave くせ, sz 髷の大きさ } ／ lc 唇の色 ／ fg 剃り跡の白髪
export const KAO = {
  common: { jaw: 1, ho: -1, wg: .6, wn: .45, bag: .4, bd: 1, br: { w: 1.1, up: 4, y: -1 }, mu: { w: 28, h: 2.8, d: 4, n: .9 }, stub: .3, sk: [1.02, .93, .87] },
  ishida: { tem: -1, zy: -1, jaw: -1, kw: -1, ck: .5, na: 1, nt: 1, ll: .82, wg: .2, wn: .15, bag: .2, br: { up: 2.5, ar: 1.4, w: .9, n: .85 }, mu: { w: 24, h: 1.9, d: 4, n: .5, gap: 2.6, l: 8 }, stub: .10, sk: [1.10, 1.04, .98] },
  sakon: { tem: 1, zy: 1, jaw: 4, jh: 1, kw: 3, kl: 2, kp: 2, ho: -2, bo: 2, bd: 2, ed: 1, hu: 2, nt: 2, nw: 1.5, nl: 1, mc: 3, eo: .22, wg: .9, wf: .6, we: .8, wn: .9, wm: .8, bag: .8, sp: .4, br: { up: 5, w: 1.3, y: -2, g: .14 }, mu: { w: 35, h: 4.8, d: 9, n: 1.8, l: 14, g: .42 }, stub: .30, fg: .5, hr: { g: .36, len: 1.4 }, red: .5, sk: [1.06, .90, .80] },
  gamo: { ck: -1, ho: -2, zf: .5, jaw: .5, bd: 1.5, bo: 1, na: 1, nt: 1.5, hu: .5, wg: .9, we: .2, wn: .5, bag: .5, red: .9, br: { up: 5.5, w: 1.35, y: -1.5, n: 1.2 }, mu: { w: 31, h: 3.6, d: 5.5, n: 1.3, l: 11, gap: 1.4 }, go: { w: 17, l: 14, n: 1.2, s: .8 }, stub: .38, hr: { loose: 1, len: 1.2 }, sk: [1.08, .90, .82] },
  shimazu: { tem: -1.5, zy: .5, zf: 1, ho: -4, ck: -2, jaw: 1, kl: 1, bo: 2, bd: 2, ed: 1.5, hu: 2.2, nt: 1.5, nd: 1, nl: 1, mc: 4, lu: .46, ll: .66, eo: .20, wg: 1, wf: .8, we: 1, wn: 1.1, wm: 1, bag: .9, sp: .6, br: { up: 6, w: 1.35, y: -1.5, g: .86, n: 1.1 }, mu: { w: 27, h: 3.6, d: 8, n: 1.2, l: 13, g: .95 }, go: { w: 15, l: 42, n: 1.4, g: 1, s: .9 }, stub: .22, fg: .9, hr: { g: .85, len: 1.6, loose: .7 }, red: .55, sk: [1.04, .87, .79] },
  toyohisa: { jaw: 3, jh: 1, kw: 2, bd: 1.6, bo: 1, nw: .6, nt: .5, wg: .7, wn: .15, bag: .3, ll: .82, red: .4, br: { up: 3.5, ar: .8, w: 1.3, y: -2, n: 1.15 }, stub: .20, hr: { k: 'arai', band: 26, wave: 2.4, th: 7, side: 7, top: 9, loose: .9, fly: 1.2, sz: .9, ky: 1.662, kz: -.050 }, sk: [1.0, .90, .83] },
  konishi: { tem: -1, zy: -1, ck: -2, ho: -2.5, jaw: -2, kw: -1.5, kl: 3, kp: 1, na: 1, nt: 1.5, hu: 1, nl: 1, eo: .20, wg: .35, wn: .5, bag: .5, br: { up: 2, ar: 2.2, w: .85, n: .9 }, mu: { w: 29, h: 2.5, d: 6.5, n: .8, l: 11, gap: 1.8 }, go: { w: 10, l: 13, n: .7, s: .7 }, stub: .20, hr: { k: 'ushiro', f: -5, c: 1, th: 3.5, side: 6, top: 2, loose: .8, fly: .7, lean: -.5, ky: 1.660, kz: -.045 }, sk: [1.08, 1.0, .92] },
  ukita: { tem: -.5, jaw: .5, kw: -1, ck: .5, na: 1, nt: 1.2, et: 4, es: 1.06, eo: .06, lu: .62, ll: .92, mw: .97, wg: .12, wn: .04, bag: .08, br: { up: 5.5, ar: 1, w: 1, y: -.5 }, stub: 0, hr: { k: 'tate', f: -6, c: 0, th: 5, side: 9, top: 4, loose: .6, fly: .9 }, sk: [1.14, 1.07, 1.01] },
  otani: { ho: -2, bd: 1.5, bo: 1, ed: 1, wg: .8, we: .5, bag: .7, eo: .2, br: { up: 4, w: 1.1, y: -1.5 }, sk: [1.0, .86, .78] },
  yoshiharu: { tem: -.5, jaw: -.5, kw: -1.5, ck: .5, na: .5, nt: 1, es: 1.08, eo: .08, ll: .86, wg: .25, wn: .05, bag: .1, br: { up: 3, ar: 1, w: .9, y: -.5 }, stub: 0, hr: { loose: .5, len: 1.3 }, sk: [1.08, 1.0, .94] },
  wakisaka: { ck: -1, ho: -2, zf: 1, bd: 1.6, bo: 1, nw: .5, nt: 1, wg: .8, we: .4, wn: .5, bag: .5, red: .4, br: { up: 4, w: 1.1, y: -1.5 }, mu: { w: 31, h: 2.7, d: 6, c: .35, n: 1, l: 11, gap: 1.6 }, go: { w: 14, l: 13, n: 1, s: .9 }, stub: .30, sk: [1.02, .93, .86] },
  ogawa: { tem: 1, zy: 1, jaw: 3, ck: 1.5, kw: 3, kl: 1, bd: 1.5, bo: 1.5, ed: .5, hu: 1, nt: 1, nw: 1.5, eo: .26, mc: 2, wg: .8, wf: .6, we: .8, wn: .8, wm: .7, bag: 1, sp: .5, br: { up: 4, w: 1.3, y: -1, g: .35 }, mu: { w: 38, h: 4.8, d: 9, c: .3, n: 1.6, l: 15, g: .62 }, stub: .30, fg: .9, hr: { g: .52, len: 1.5 }, red: .4, sk: [1.08, .92, .84] },
  kobayakawa: { tem: -.5, jaw: -1.5, kw: -2, ck: 1, nl: -1, nw: -.5, es: 1.08, eo: .02, mw: .90, lu: .625, ll: .88, mc: 1, bo: -1.2, wg: .15, wn: .03, bag: .1, red: .3, br: { up: .8, ar: 1.2, w: .85, l: .94, y: .8, n: .85 }, stub: 0, hr: { k: 'tate', sak: [.047, .043, -.050], th: 6, side: 10, top: 5, loose: .6, fly: .5, ky: 1.662, sz: 1.2 }, sk: [1.16, 1.08, 1.02] },
  mori: { jaw: 3.5, kw: 2, ck: 1.5, kl: 1, nw: .8, nt: .8, et: 3, es: 1.05, eo: .12, lu: .84, ll: .88, bd: 1, wg: .4, wn: .08, bag: .1, br: { up: 5, ar: 1.2, w: 1.35, y: -1, n: 1.15 }, stub: .06, hr: { k: 'ushiro', sak: [.044, .042, -.050], th: 6, side: 9, top: 4, loose: 1, fly: 1, ky: 1.664 }, sk: [1.06, .96, .88] },
  kikkawa: { tem: -1, zy: -.5, ck: -.5, ho: -1.2, jaw: -.5, kl: 2, nl: 2, na: 1, nt: 1.4, eo: .30, et: 2, wg: .3, wn: .45, bag: .55, br: { up: 2.5, ar: 1.6, w: .95 }, mu: { w: 30, h: 2.6, d: 7, n: .85, l: 11, gap: 1.6 }, go: { w: 12, l: 11, n: .8, s: .8 }, stub: .22, sk: [1.06, .96, .90] },
  ieyasu: { tem: 2, zy: 2, jaw: 8.5, ck: 4, ho: 2, kw: 5, nk: 4, bd: 1.6, bo: 1.5, nt: 1, nw: 2.6, es: 1, eo: .18, mc: 3, wg: 1, wf: .4, we: .6, wn: .8, bag: .9, red: .45, sp: .3, br: { up: 6, w: 1.5, y: -1.5, n: 1.3 }, mu: { w: 35, h: 4.8, d: 8, n: 1.8, l: 13, g: .14 }, fb: { l: 21, n: 1.2, g: .34 }, stub: .4, hr: { g: .18, len: 1.3 }, sk: [1.06, .92, .85] },
  fukushima: { tem: 1, zy: 2, jaw: 8.5, jh: 1, kw: 4, ck: 1, bo: 2, bd: 2, ed: .5, nw: 1.6, nt: 1, es: 1.06, eo: .04, mc: 3, wg: 1.2, wf: .3, we: .4, wn: .85, bag: .6, red: .5, br: { up: 8, ar: .8, w: 1.45, y: -2.5, n: 1.3 }, mu: { w: 33, h: 4.2, d: 6.5, c: .2, n: 1.4, l: 11, gap: 1.4 }, stub: .32, sk: [1.08, .90, .82] },
  ii: { tem: -.5, ho: -2, ck: -1, kw: -.5, bd: 1.8, bo: 1, na: 1, nt: 1.2, et: 2, wg: .85, wn: .3, bag: .35, br: { up: 6.5, ar: .8, w: 1.15, y: -2 }, mu: { w: 27, h: 2.1, d: 5.5, n: .7, l: 9, gap: 2 }, go: { w: 9, l: 7, n: .55, s: .7 }, stub: .22, hr: { loose: .7, len: 1.2 }, sk: [1.02, .93, .85] },
  kuroda: { ho: -2, ck: -.5, jaw: 1, kp: 2, kl: 1, bd: 2, bo: 1.5, na: 2, hu: 1.5, nt: 2, wg: .8, wn: .3, bag: .3, red: .4, br: { up: 6.5, ar: .8, w: 1.25, y: -2, n: 1.1 }, mu: { w: 32, h: 2.3, d: 3, c: .6, n: .95, l: 11, gap: 1.8 }, go: { w: 20, l: 11, n: 1.1, s: .8 }, stub: .5, hr: { loose: .5, len: 1.2 }, sk: [1.02, .92, .85] },
  todo: { ho: -2, ck: -.5, jaw: 1, kl: 2, bd: 1.2, bo: 1, na: 1, nt: 1.5, wg: .75, wn: .5, bag: .4, br: { up: 5, w: 1.15, y: -1 }, mu: { w: 33, h: 3.0, d: 6, c: .6, n: 1, l: 12, gap: 1.6 }, go: { w: 17, l: 12, n: 1, s: .9 }, stub: .40, sk: [1.06, .94, .87] },
  honda: { ho: -1.8, jaw: 2, kw: 1, kl: 1, zf: 1, bd: 1.5, bo: 1.5, hu: .8, nt: 1, wg: .8, wf: .4, we: .6, wn: .75, wm: .4, bag: .7, sp: .3, br: { up: 3.5, w: 1.15, y: -1, g: .04 }, mu: { w: 35, h: 3, d: 6.5, c: .5, n: 1.1, l: 13, g: .24 }, go: { w: 16, l: 9, n: .7, g: .30, s: .8 }, stub: .30, fg: .25, hr: { g: .20, len: 1.4, loose: .5 }, sk: [1.04, .92, .84] },
};
const face = (id) => { const k = KAO[id] ?? KAO.common, o = { ...BASE, ...k }; for (const q of ['br', 'hr']) o[q] = { ...BASE[q], ...(k[q] ?? {}) }; return o; };

// ───────────────── 骨格 ─────────────────
// 目印：[x, y, z（null なら前から表面を引く）, 動かす量(mm)]。x>0 は左右に写す
const LM = (k) => [
  [0, 1.661, -.02, [0, 0, 0]], [0, 1.640, .058, [0, k.fh * .5, -1]], [0, 1.622, null, [0, k.fh * .3, -1.0]], [0, 1.595, null, [0, 0, .5]], [.036, 1.605, null, [0, 0, 0]],
  [0, 1.566, null, [0, -k.bd * .6, 2.0 + k.bo]], [0, 1.5495, null, [0, 0, 4.4 + k.na]], [0, 1.530, null, [0, 0, 6.2 + k.na * .6 + k.hu + k.nt * .25]], [0, 1.5055, null, [0, -3.4 - k.nd - k.nl * .6, 3.4 + k.nt]], [0, 1.4915, null, [0, -2.0 - k.nl, 1.0 + k.nt * .35 + k.mp * .4]],
  [.0085, 1.535, null, [-1.2, 0, 2.6 + k.na * .4]], [.0170, 1.4995, null, [-2.2 + k.nw, -1.2 - k.nl * .8, .8 + k.nt * .2]],
  [0, 1.4775, null, [0, -3.4 - k.nl * .8 - k.ph, -3.2 + k.mp]], [0, 1.4670, null, [0, -3.0 - k.nl * .7 - k.ph, -2.8 + k.mp]], [0, 1.4600, null, [0, -2.8 - k.nl * .7 - k.ph, -3.4 + k.mp]], [.0265, 1.4665, null, [.6, -2.2 - k.nl * .7 - k.ph, -.6 + k.mp * .5]],
  [0, 1.4490, null, [0, -2.6 - k.nl * .6 - k.ph * .8 - k.kl * .3, .6 + k.mp * .3 + k.kp * .4]], [0, 1.4370, null, [0, -3 - k.kl * .8 - k.ph * .4, 5.4 + k.kp]], [0, 1.4240, .078, [0, -4.0 - k.kl, 5.2 + k.kp]], [0, 1.4180, .052, [0, -.5 - k.kl * .5, 0]],
  [.0220, 1.4330, .078, [-3.6 + k.kw, -3.4 - k.kl * .9, 3.6 + k.kp * .8]], [.0350, 1.4420, .062, [-4.8 + k.kw * .7 + k.jaw * .4, -2.2 - k.kl * .6, 1.6]],
  [.0120, 1.5630, null, [0, -1.0 - k.bd, 2.6 + k.bo]], [.0300, 1.5660, null, [0, -1.4 - k.bd, 3.0 + k.bo]], [.0480, 1.5610, null, [0, -1.0 - k.bd * .7, 2.4 + k.bo * .8]], [.0660, 1.5760, .034, [-5.0 + k.tem, 0, 0]], [.0700, 1.6050, .010, [-2.6 + k.tem * .5, 0, 0]],
  [.0460, 1.5210, null, [0, 0, .6 + k.zf]], [.0660, 1.5270, .030, [-3.4 + k.zy, 0, k.zf * .5]], [.0740, 1.5370, -.002, [-3.6 + k.zy * .8, 0, 0]],
  [.0300, 1.5080, null, [0, 0, -.4 + k.zf * .3]], [.0290, 1.4870, null, [-.6, -k.nl * .5, -.8 + k.ck * .3 + k.mp * .3]], [.0450, 1.4980, null, [-2.0 + k.ck * .4, 0, -2.4 + k.ck + k.ho * .4]], [.0640, 1.4990, .028, [-6.2 + k.zy * .4 + k.ck * .7 + k.ho * .5, 0, -1.0]], [.0520, 1.4760, .050, [-6.4 + k.ck + k.ho + k.jaw * .3, 0, -1.8 + k.ck * .5 + k.ho * .5]],
  [.0660, 1.4800, .002, [-6.6 + k.jaw * .8 + k.ck * .3, 0, 0]], [.0600, 1.4610, .010, [-5.8 + k.jaw, -k.jh, 0]], [.0480, 1.4460, .040, [-6.0 + k.jaw * .8 + k.kw * .2, -.8 - k.jh * .4 - k.kl * .2, 0]],
  [.0830, 1.5300, -.018, [-3.8 + k.zy * .6, 0, 0]], [.0720, 1.5900, -.045, [-1.5, 0, 0]], [0, 1.5800, -.124, [0, 0, 0]], [.0600, 1.5200, -.085, [0, 0, 0]], [0, 1.4700, -.082, [0, 0, 0]], [.0550, 1.4400, -.030, [-3.5 + k.nk, 0, 0]], [.0560, 1.4000, -.030, [-1.5 + k.nk * .6, 0, 0]], [0, 1.4000, .030, [0, 0, 0]], [0, 1.3800, -.095, [0, 0, 0]], [.0640, 1.3750, -.030, [0, 0, 0]], [.0300, 1.4080, .036, [-1.0 + k.nk * .4, 0, 0]],
];
/** 核 r の RBF ＋ 一次式。目印の動きを返す関数を作る */
function field(L) {
  const n = L.length, N = n + 4, A = Array.from({ length: N }, () => new Float64Array(N + 3)); for (let i = 0; i < n; i++) { for (let j = 0; j < n; j++) A[i][j] = hypot(L[i][0] - L[j][0], L[i][1] - L[j][1], L[i][2] - L[j][2]); A[i][i] = -.0008; A[i][n] = A[n][i] = 1; for (let d = 0; d < 3; d++) { A[i][n + 1 + d] = A[n + 1 + d][i] = L[i][d]; A[i][N + d] = L[i][3][d]; } }
  for (let c = 0; c < N; c++) { let p = c; for (let r = c + 1; r < N; r++) if (abs(A[r][c]) > abs(A[p][c])) p = r; [A[c], A[p]] = [A[p], A[c]]; const v = A[c][c]; for (let r = c + 1; r < N; r++) { const f = A[r][c] / v; if (!f) continue; for (let k = c; k < N + 3; k++) A[r][k] -= f * A[c][k]; } }
  const W = Array.from({ length: N }, () => [0, 0, 0]); for (let r = N - 1; r >= 0; r--) for (let d = 0; d < 3; d++) { let s = A[r][N + d]; for (let k = r + 1; k < N; k++) s -= A[r][k] * W[k][d]; W[r][d] = s / A[r][r]; }
  const X = new Float64Array(n * 3), Q = new Float64Array(n * 3); for (let i = 0; i < n; i++) for (let d = 0; d < 3; d++) { X[i * 3 + d] = L[i][d]; Q[i * 3 + d] = W[i][d]; }
  return (x, y, z, o) => { let a = W[n][0] + x * W[n + 1][0] + y * W[n + 2][0] + z * W[n + 3][0], b = W[n][1] + x * W[n + 1][1] + y * W[n + 2][1] + z * W[n + 3][1], c = W[n][2] + x * W[n + 1][2] + y * W[n + 2][2] + z * W[n + 3][2]; for (let i = 0; i < n * 3; i += 3) { const u = x - X[i], v = y - X[i + 1], w = z - X[i + 2], r = sqrt(u * u + v * v + w * w); a += r * Q[i]; b += r * Q[i + 1]; c += r * Q[i + 2]; } o[0] = a; o[1] = b; o[2] = c; return o; };
}
/** 曲げる前の点 → 曲げた後の点 */
function warper(k, R0, T) {
  const L = []; for (const [x, y, z, d] of LM(k)) { const p = z === null ? T.onFace(R0, x, y) : T.onSkin(R0, x, y, z), q = d.map((v) => v / 1000); L.push([...p, q]); if (x > 0) L.push([-p[0], p[1], p[2], [-q[0], q[1], q[2]]]); }
  const F = field(L), t = [0, 0, 0], eD = [k.ex / 1000, 0, (-.4 - k.ed) / 1000], an = k.et / DEG, ca = cos(an), sa = sin(an), e0 = F(EYE[0], EYE[1], .088, [0, 0, 0]); e0[2] = min(e0[2], .0015); // 目の玉は、まわりの動きに付いていく
  return (x, y, z, o = [0, 0, 0]) => { F(x, y, z, t); const s = x < 0 ? -1 : 1; o[0] = x + t[0]; o[1] = y + t[1]; o[2] = z + t[2];
    if (z > .03) { const X = abs(x), m = G(X, 0, .034) * st(1.4460, 1.4560, y) * st(1.4900, 1.4800, y), v = y - 1.4664; o[1] += m * v * ((v > 0 ? k.lu : k.ll) - 1) * st(.030, .022, X) - (k.mc * .8 - .8) / 1000 * G(X, .0275, .010) * G(y, 1.4665, .011) - .0007 * G(X, 0, .010) * G(y, 1.4680, .005); o[0] += s * X * (k.mw - 1) * m; } // 唇の厚みと幅、口角
    const dx = x * s - EYE[0], dy = y - EYE[1], w = z > .052 ? st(.0245, .0150, hypot(dx, dy * 1.12)) : 0; if (w > 0) { const u = dx * k.es, v = dy * k.es, r = [s * (EYE[0] + u * ca - v * sa + e0[0] + eD[0]), EYE[1] + u * sa + v * ca + e0[1], EYE[2] + (z - EYE[2]) * k.es + e0[2] + eD[2]]; for (let d = 0; d < 3; d++) o[d] = mix(o[d], r[d], w); }
    return o; };
}

// ───────────────── 細かい面 ─────────────────
/** 選んだ三角形の辺を二つに割る。隣は割れた辺の数だけ割り、すき間を作らない */
function refine(n, ix, pick) {
  const E = new Map(), pr = [], out = [], key = (a, b) => a < b ? a * 1e6 + b : b * 1e6 + a, cut = (a, b) => { const k = key(a, b); if (!E.has(k)) { E.set(k, n + pr.length / 2); pr.push(a, b); } };
  for (let t = 0; t < ix.length; t += 3) if (pick(ix[t], ix[t + 1], ix[t + 2])) { cut(ix[t], ix[t + 1]); cut(ix[t + 1], ix[t + 2]); cut(ix[t + 2], ix[t]); }
  for (let t = 0; t < ix.length; t += 3) { let a = ix[t], b = ix[t + 1], c = ix[t + 2], e = [E.get(key(a, b)), E.get(key(b, c)), E.get(key(c, a))]; const m = e.filter((v) => v !== undefined).length; if (!m) { out.push(a, b, c); continue; } if (m === 3) { out.push(a, e[0], e[2], e[0], b, e[1], e[2], e[1], c, e[0], e[1], e[2]); continue; }
    while (m === 1 ? e[0] === undefined : e[2] !== undefined) { [a, b, c] = [b, c, a]; e = [e[1], e[2], e[0]]; } if (m === 1) out.push(a, e[0], c, e[0], b, c); else out.push(a, e[0], c, e[0], e[1], c, e[0], b, e[1]); }
  return { n: n + pr.length / 2, pr, ix: out };
}
const normalsOf = (p, ix) => { const n = new Float32Array(p.length); for (let t = 0; t < ix.length; t += 3) { const a = ix[t] * 3, b = ix[t + 1] * 3, c = ix[t + 2] * 3, ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2], vx = p[c] - p[a], vy = p[c + 1] - p[a + 1], vz = p[c + 2] - p[a + 2], x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; for (const i of [a, b, c]) { n[i] += x; n[i + 1] += y; n[i + 2] += z; } } for (let i = 0; i < n.length; i += 3) { const l = hypot(n[i], n[i + 1], n[i + 2]) || 1; n[i] /= l; n[i + 1] /= l; n[i + 2] /= l; } return n; };
const grow = (a, w, pr) => { const n = a.length, o = new Float32Array(n + pr.length / 2 * w); o.set(a); for (let i = 0, k = n; i < pr.length; i += 2) for (let d = 0; d < w; d++) o[k++] = (a[pr[i] * w + d] + a[pr[i + 1] * w + d]) / 2; return o; };
/** 辺の真ん中を、両端の法線に沿って丸くふくらませる（PN 三角形の辺と同じ考え） */
const growP = (p, N, pr) => { const o = grow(p, 3, pr); for (let i = 0, k = p.length; i < pr.length; i += 2, k += 3) { const a = pr[i] * 3, b = pr[i + 1] * 3, dx = p[b] - p[a], dy = p[b + 1] - p[a + 1], dz = p[b + 2] - p[a + 2], u = dx * N[a] + dy * N[a + 1] + dz * N[a + 2], v = dx * N[b] + dy * N[b + 1] + dz * N[b + 2]; for (let d = 0; d < 3; d++) o[k + d] += (v * N[b + d] - u * N[a + d]) / 8; } return o; };
/** 全員で共有する下ごしらえ：肌だけの頂点、細かく割る順番 */
function prepare(H, T) {
  if (H._kao) return H._kao; const g = H.head, n = g.attributes.position.count, A = g.attributes.a0.array, I = g.index.array, pickV = (f) => { const map = new Int32Array(n).fill(-1), keep = [], ix = []; for (let i = 0; i < n; i++) if (f(A[i * 4 + 2], A[i * 4 + 3])) { map[i] = keep.length; keep.push(i); } for (let t = 0; t < I.length; t += 3) if (map[I[t]] >= 0) ix.push(map[I[t]], map[I[t + 1]], map[I[t + 2]]); return { keep, ix }; };
  const take = (keep, k, w) => { const a = g.attributes[k].array, o = new Float32Array(keep.length * w); keep.forEach((i, j) => { for (let d = 0; d < w; d++) o[j * w + d] = a[i * w + d]; }); return o; };
  const S = pickV((k) => k === 1), Y = pickV((k, gl) => k === 0 && gl > .1), p = take(S.keep, 'position', 3), R0 = T.surfaceOf(p, S.ix), inn = new Float32Array(S.keep.length); for (let i = 0; i < inn.length; i++) { const x = p[i * 3] - C0[0], y = p[i * 3 + 1] - C0[1], z = p[i * 3 + 2] - C0[2], r = hypot(x, y, z); inn[i] = z > -.03 && abs(p[i * 3]) < .07 && r < R0(atan2(x, z), Math.asin(y / r)) - .0065 ? 1 : 0; }
  const ctr = (q) => (a, b, c, d) => (q[a * 3 + d] + q[b * 3 + d] + q[c * 3 + d]) / 3, m0 = ctr(p), r1 = refine(S.keep.length, S.ix, (a, b, c) => !(inn[a] && inn[b] && inn[c]) && (m0(a, b, c, 1) > 1.424 || m0(a, b, c, 2) > .02)), p1 = grow(p, 3, r1.pr), i1 = grow(inn, 1, r1.pr), m1 = ctr(p1);
  const r2 = refine(r1.n, r1.ix, (a, b, c) => !(i1[a] && i1[b] && i1[c]) && m1(a, b, c, 2) > .030 && m1(a, b, c, 1) > 1.428 && m1(a, b, c, 1) < 1.612), all = (k, w) => grow(grow(take(S.keep, k, w), w, r1.pr), w, r2.pr);
  // 口の動きを髭へ渡すための格子（曲げる前の x, y → 叫びの動き）
  const m4 = take(S.keep, 'm4', 3), GX = 40, GY = 48, jaw = new Float32Array(GX * GY * 3), jz = new Float32Array(GX * GY).fill(-9); for (let i = 0; i < inn.length; i++) { if (inn[i] || p[i * 3 + 2] < .02) continue; const x0 = floor((p[i * 3] + .08) / .004), y0 = floor((p[i * 3 + 1] - 1.38) / .004); for (let a = -1; a <= 2; a++) for (let b = -1; b <= 2; b++) { const x = x0 + a, y = y0 + b; if (x < 0 || y < 0 || x >= GX || y >= GY) continue; const w = -hypot(p[i * 3] + .08 - x * .004, p[i * 3 + 1] - 1.38 - y * .004); if (w > jz[y * GX + x]) { jz[y * GX + x] = w; jaw.set(m4.subarray(i * 3, i * 3 + 3), (y * GX + x) * 3); } } }
  const yell = (x, y) => { const a = max(0, min(GX - 1, Math.round((x + .08) / .004))), b = max(0, min(GY - 1, Math.round((y - 1.38) / .004))), i = (b * GX + a) * 3; return [jaw[i], jaw[i + 1], jaw[i + 2]]; };
  return H._kao = { S, Y, p, R0, r1, r2, q: grow(p1, 3, r2.pr), inn: grow(i1, 1, r2.pr), ix: r2.ix, c: all('color', 3), bn: all('bn', 3), m4: all('m4', 3), m5: all('m5', 3), sm5: take(S.keep, 'm5', 3), yell, nb: null, nz: Float32Array.from({ length: r2.n + 9 }, (_, i) => noise(i)), eye: { p: take(Y.keep, 'position', 3), c: take(Y.keep, 'color', 3), bn: take(Y.keep, 'bn', 3), a: take(Y.keep, 'a0', 4), m4: take(Y.keep, 'm4', 3), ix: Y.ix } };
}

// ───────────────── 生え際 ─────────────────
// （横の角度, 縦の角度）の折れ線。0 = 正面、90 = 耳の上
const LINE = [[0, 43], [15, 43], [28, 40.5], [37, 34], [43, 26], [50, 18], [57, 10], [61, 0], [64, -11], [72, -12], [77, 2], [84, 13], [96, 14], [107, 4], [114, -10], [126, -24], [150, -31], [180, -32]];
/** 生え際からの距離（度、内側が＋）。hr.f 正面の下がり、hr.c 額の角の後退、hr.t こめかみの前後、hr.s もみあげの長さ、hr.sak 月代 [前の半幅, 後ろの半幅, 後ろの端 z] */
function hairline(k) { const h = k.hr, L = LINE.map(([a, e]) => [a + (h.t ?? 0) * G(a, 45, 14), e + (h.f ?? 0) * G(a, 0, 22) + (h.c ?? 0) * G(a, 27, 10) + (h.s ?? 0) * G(a, 68, 7)]);
  return (x, y, z) => { const dx = x - C0[0], dy = y - C0[1], dz = z - C0[2], r = hypot(dx, dy, dz) || 1, az = abs(atan2(dx, dz)) * DEG, el = Math.asin(dy / r) * DEG, cs = max(.25, cos(el / DEG)); let b = 1e9, eb = 0; for (let i = 0; i < L.length - 1; i++) { const [a0, e0] = L[i], [a1, e1] = L[i + 1], u = (a1 - a0) * cs, v = e1 - e0, p = (az - a0) * cs, q = el - e0, t = max(0, min(1, (p * u + q * v) / (u * u + v * v))); b = min(b, hypot(p - u * t, q - v * t)); if (az >= a0 && az <= a1) eb = mix(e0, e1, (az - a0) / (a1 - a0)); } let d = el > eb ? b : -b;
    if (h.sak) { const w = mix(h.sak[1], h.sak[0], st(-.05, .06, z)), s = min(w - abs(x), z - h.sak[2], y - 1.585); d = min(d, -s * 520); } return d; }; }

const neckW = (y, z) => st(1.445, 1.395, y + .075 * st(.018, .052, z)); // 0 = 頭の骨、1 = 胸の骨

// ───────────────── 顔の面と色 ─────────────────
const Y1 = (y) => (y - 1.5) * 1000;
export const hue = (g, r) => { const w = min(1, max(0, g * 1.15 + (r - .5) * .60 * (g > .05 && g < .97 ? 1 : 0))), a = .013 + .060 * r * r; return [mix(a * 1.30, .25, w), mix(a, .232, w), mix(a * .78, .205, w)]; };
/** 骨格だけ（面 R と曲げ方 W）。中ほどの距離の兜や髪はこれだけで合わせられる */
export function boneOf(H, id, T) {
  const k = face(id), K = prepare(H, T), W = warper(k, K.R0, T), dist = hairline(k), n0 = K.p.length / 3, p0 = new Float32Array(n0 * 3), o = [0, 0, 0], sq = max(0, k.eo - .05); for (let i = 0; i < n0; i++) { W(K.p[i * 3] + K.sm5[i * 3] * sq, K.p[i * 3 + 1] + K.sm5[i * 3 + 1] * sq, K.p[i * 3 + 2] + K.sm5[i * 3 + 2] * sq, o); p0.set(o, i * 3); }
  return { k, K, W, dist, p0, R: T.surfaceOf(p0, K.S.ix), g: null }; }
/** 生え際からの距離は1段目の点で求め、2段目は間を取る */
function growD(K, dist) { const m = K.r1.n, a = new Float32Array(m); for (let i = 0; i < m; i++) { const x = K.q[i * 3], y = K.q[i * 3 + 1], z = K.q[i * 3 + 2]; a[i] = z > .03 && abs(x) < .040 && y < 1.580 || y < 1.44 ? -30 : dist(x, y, z); } return grow(a, 1, K.r2.pr); }
/** 寄りの顔：骨格に、細かい面・皺・色を足す */
export function buildFace(H, id, T, bone) {
  const { k, K, W, dist, p0, R } = bone, sq = max(0, k.eo - .05), o = [0, 0, 0]; if (!K.nb) { K.nb = 1; const u = max(...K.bn.slice(0, 3000).filter((v, i) => i % 3 === 2)) > 1.5 ? 255 : 1; for (let i = 0; i < K.bn.length / 3; i++) K.bn[i * 3 + 2] = u * neckW(K.q[i * 3 + 1], K.q[i * 3 + 2]); } const N0 = normalsOf(p0, K.S.ix), p1 = growP(p0, N0, K.r1.pr), N1 = normalsOf(p1, K.r1.ix), p = growP(p1, N1, K.r2.pr), Nn = normalsOf(p, K.ix), n = p.length / 3, c = new Float32Array(n * 3), a0 = new Float32Array(n * 4), m5 = new Float32Array(n * 3), hsD = hue(k.hr.g, .5).map((a) => a * .75); // R：布・兜・髪が沿う、皺のない面
  // 皺：[点の並び(mm。x は中心から、y は 1.500 から), 太さ, 深さ, 色の濃さ]
  const wr = [], add = (pts, wd, dp, ck) => { if (dp > .02 || ck > .02) { const xs = pts.map((q) => q[0]), ys = pts.map((q) => q[1]); const e = wd * 4.4; wr.push([pts, wd, dp, ck, min(...xs) - e, max(...xs) + e, min(...ys) - e, max(...ys) + e]); } };
  add([[17, 52.5], [22, 56.2], [31, 57.8], [40, 56.0], [47, 50.5]], 1.0, .75 * k.lid, .40 * k.lid); // 二重の線
  add([[18.5, 36.5], [25, 31.5], [34, 30.5], [43, 34.5]], 1.7, .9 * k.bag, .26 * k.bag); add([[20, 40.0], [27, 36.2], [35, 35.8], [43, 39.0]], 1.0, .4 * k.bag, .14 * k.bag); add([[15.5, 40], [20, 32], [27, 26.5]], 2.0, .7 * k.bag, .12 * k.bag);
  add([[18.5, 1.5], [23.5, -4], [28.5, -13], [32, -22], [34, -29]], 1.9, 1.5 * k.wn, .34 * k.wn); add([[30, -37], [32, -45], [31, -53]], 1.6, 1.1 * k.wm, .26 * k.wm); add([[40, -14], [43, -26], [42, -38]], 1.8, .7 * k.wm, .10 * k.wm);
  add([[5.2, 55], [6.0, 62], [6.8, 70], [8.4, 78]], 1.6, 1.2 * k.wg, .30 * k.wg); add([[9.5, 63], [11.5, 69], [14, 73]], 2.0, .5 * k.wg, .10 * k.wg); add([[0, 51.8], [6, 51.0], [10, 52.5]], 1.2, .7 * k.wg, .20 * k.wg);
  for (const [i, y] of [[0, 82], [1, 90.5], [2, 99]]) add([[0, y - 1.2], [12, y + .4], [25, y + 1.8], [38, y - 1], [47, y - 5]], 1.35, .8 * k.wf * (1 - i * .12), .24 * k.wf);
  for (const [y, dy] of [[47, 6], [44, 0], [41, -7]]) add([[50.5, y], [55, y + dy * .45], [60, y + dy]], 1.1, .6 * k.we, .22 * k.we);
  add([[0, -51.5], [9, -51], [17, -48.5]], 2.2, .9, .10); add([[3.2, -11], [3.6, -17], [4.4, -22]], 1.5, .20, .03); // 顎の上のくぼみ、人中
  const near = (q, X, Y) => { let b = 1e9, e = 1; for (let i = 0; i < q.length - 1; i++) { const x0 = q[i][0], y0 = q[i][1], u = q[i + 1][0] - x0, v = q[i + 1][1] - y0, t = max(0, min(1, ((X - x0) * u + (Y - y0) * v) / (u * u + v * v))), d = hypot(X - x0 - u * t, Y - y0 - v * t); if (d < b) { b = d; const s = (i + t) / (q.length - 1); e = min(1, min(s, 1 - s) * 5 + .25); } } return [b, e]; };
  const sk = k.sk, base = [.230, .130, .078], bw = k.br, brow = browPath(k), sh = new Float32Array(n);
  for (let i = 0; i < n; i++) { const x = K.q[i * 3], y = K.q[i * 3 + 1], z = K.q[i * 3 + 2], X = abs(x) * 1000, Y = Y1(y), front = K.inn[i] < .5 && z > .030; let dsp = 0, dk = 0;
    if (front) { for (const [q, wd, dp, ck, x0, x1, y0, y1] of wr) { if (X < x0 || X > x1 || Y < y0 || Y > y1) continue; const [d, e] = near(q, X, Y); dsp += (-dp * G(d, 0, wd) + dp * .42 * G(d, wd * 2.1, wd * 1.3)) * e; dk += ck * G(d, 0, wd * .95) * e; } dsp += (K.nz[i] - .5) * .06; const f = dsp / 1000 * st(.030, .045, z); for (let d = 0; d < 3; d++) p[i * 3 + d] += Nn[i * 3 + d] * f; }
    sh[i] = dk; a0[i * 4 + 3] = .25; for (let d = 0; d < 3; d++) m5[i * 3 + d] = K.m5[i * 3 + d] * (1 - sq) * k.es; }
  const q = [0, 0, 0], mul = (a, t) => { for (let d = 0; d < 3; d++) q[d] *= 1 - a * t[d]; }, cover = (u, col) => { if (u > 0) for (let d = 0; d < 3; d++) q[d] = mix(q[d], col[d], u); }, hB = hue(k.fg ?? k.hr.g, .8).map((a) => a * .8 + .035), hM = hue(k.mu?.g ?? 0, .5), hG = hue(k.go?.g ?? 0, .5), hF = hue(k.fb?.g ?? 0, .5), hE = hue(bw.g, .5), lc = k.lc ?? [1.0, .80, .80], lipC = [.215 * lc[0], .092 * lc[1], .070 * lc[2]];
  const D = growD(K, dist);
  const uv = new Float32Array(n * 2); let lidMax = 1e-6; for (let i = 0; i < n; i++) if (K.q[i * 3 + 2] > .05) lidMax = max(lidMax, -K.m5[i * 3 + 1]);
  for (let i = 0; i < n; i++) { const x = K.q[i * 3], y = K.q[i * 3 + 1], z = K.q[i * 3 + 2], X = abs(x), Xm = X * 1000, Y = Y1(y), f = st(.020, .042, z) * st(1.446, 1.460, y) * st(1.608, 1.588, y), v = .985 + .03 * K.nz[i]; for (let d = 0; d < 3; d++) q[d] = mix(base[d] * v, mix(K.c[i * 3 + d], base[d], .80), f) * sk[d] * .80;
    const lid = max(0, -K.m5[i * 3 + 1]) / lidMax; if (z > .05) { mul(.80 * st(.74, .95, lid), [1, 1, 1]); mul(.16 * G(X, .0317, .020) * G(y, 1.5535, .0045), [.8, .95, 1]); } mul(.18 * st(1.440, 1.410, y), [1, 1, 1]);
    if (z > .03) { mul(min(.72, sh[i]), [.72, .95, 1]);
      q[0] *= 1 + k.red * (.10 * G(X, .043, .020) * G(y, 1.512, .018) + .22 * G(X, 0, .012) * G(y, 1.506, .012)); mul(k.red * .20 * G(X, .043, .016) * G(y, 1.512, .015), [0, 1, 1]);
      mul((.10 + .10 * k.bag) * G(X, .030, .014) * G(y, 1.5305, .0045), [.7, .95, .9]); mul(.10 * G(X, .052, .013) * G(y, 1.485, .016), [.8, .95, 1]); // 目の下、頬の陰
      if (k.sp) for (let j = 0; j < 16; j++) { const px = (noise(j * 7 + 3) - .5) * .11, py = 1.487 + noise(j * 5 + 11) * .115; mul(k.sp * .32 * G(hypot(x - px, y - py), 0, .0012 + .0026 * noise(j + 40)), [.55, .85, 1]); }
      // 髭の下地と剃り跡、唇、眉の下地
      const lip = st(1.4555, 1.4590, y) * st(1.4800, 1.4745, y) * st(.0265, .0200, X) * (z > .072 ? 1 : 0), ja = st(1.500, 1.484, y - .030 * st(.045, .070, X)) * st(1.415, 1.432, y) * st(-.005, .02, z), ml = st(1.492, 1.488, y) * st(.036, .028, X) * st(1.474, 1.479, y); cover(k.stub * .55 * max(ja * .8, ml) * (.8 + .5 * K.nz[i + 9]) * (1 - lip), hB);
      if (k.mu) cover(min(.34, k.mu.n * .24) * musMask(k.mu, Xm, Y) * (1 - lip), hM); if (k.go) cover(min(.5, k.go.n * .36) * goMask(k.go, Xm, Y) * (1 - lip), hG); if (k.fb) cover(.62 * fbMask(k.fb, Xm, Y, z) * (1 - lip), hF);
      { const [t, d, h] = brow(X); if (t > -.06 && t < 1.04) cover(min(.42, .34 * bw.n) * st(h * 1.15, h * .2, abs(y - d)) * st(-.06, .16, t) * st(1.04, .9, t), hE); }
      uv[i * 2] = lip; uv[i * 2 + 1] = min(1, max(k.stub * max(ja * .8, ml), k.mu ? k.mu.n * musMask(k.mu, Xm, Y) : 0, k.go ? k.go.n * goMask(k.go, Xm, Y) : 0, k.fb ? fbMask(k.fb, Xm, Y, z) : 0)) * (1 - lip); { const fl = max(G(X, .043, .018) * G(y, 1.512, .017), G(X, 0, .013) * G(y, 1.506, .012)); if (fl > uv[i * 2 + 1]) uv[i * 2 + 1] = -fl; } cover(.50 * lip, lipC); mul(.55 * G(y, 1.4662, .0011) * st(.0285, .024, X) * (z > .066 ? 1 : 0), [.9, 1, 1]); }
    if (X > .0745 && y > 1.488 && y < 1.572 && z < .03) uv[i * 2] = -st(.0745, .078, X); // 部位の印：uv.x ＋唇 −耳、uv.y ＋髭と剃り跡 −頬と鼻の赤み
    const d = z > .03 && X < .040 && y < 1.580 || y < 1.44 ? -30 : D[i], hn = d < -9 ? 0 : (noise(floor(atan2(x, y - 1.5) * 90)) - .5) * 2.2; cover(.90 * st(-1.0, 3.2, d + hn) * (K.inn[i] < .5 ? 1 : 0), hsD); if (k.hr.sak) cover(.20 * st(1.598, 1.612, y) * st(-1, -4, d), [.13, .135, .14]); // 剃った月代の青み
    c.set(q, i * 3); }
  // 目の玉：瞼の影を上側に落とす
  const E = K.eye, ne = E.p.length / 3, ep = new Float32Array(ne * 3), ec = new Float32Array(ne * 3), ea = new Float32Array(ne * 4); for (let i = 0; i < ne; i++) { W(E.p[i * 3], E.p[i * 3 + 1], E.p[i * 3 + 2], o); ep.set(o, i * 3); const X = abs(E.p[i * 3]), y = E.p[i * 3 + 1], sd = (1 - .55 * st(1.5455, 1.5495, y)) * (1 - .35 * st(.010, .0145, abs(X - EYE[0]))) * (k.ew ?? .86); for (let d = 0; d < 3; d++) ec[i * 3 + d] = E.c[i * 3 + d] * sd; ea[i * 4 + 3] = E.a[i * 4 + 3]; }
  const mk = (P, ix, C, A0, bn, M4, M5, U) => { const g = new THREE.BufferGeometry(), at = (k2, a, s) => g.setAttribute(k2, new THREE.BufferAttribute(a, s)); at('position', P, 3); g.setIndex(ix); at('normal', normalsOf(P, ix), 3); at('color', C, 3); at('a0', A0, 4); at('bn', bn, 3); at('uv', U ?? new Float32Array(P.length / 3 * 2), 2); at('m4', M4, 3); at('m5', M5, 3); return g; };
  return { g: [mk(p, K.ix, c, a0, K.bn, K.m4, m5, uv), mk(ep, E.ix, ec, ea, E.bn, E.m4, new Float32Array(ne * 3))], R, k, W, K, dist };
}

// ───────────────── 眉と髭の形（曲げる前の座標、mm） ─────────────────
const browPath = (k) => { const b = k.br, L = .041 * b.l; return (X) => { const t = (X - .0092) / L, u = max(0, min(1, t)); return [t, 1.5562 + (b.y * 1.2 + b.up * 1.15 * u + b.ar * .8 * sin(PI * min(1, u * 1.12)) - 4 * max(0, u - .74)) / 1000, .0042 * b.w * (u < .2 ? .60 + 2.0 * u : 1 - .74 * ((u - .2) / .8) ** 1.4)]; }; };
const musY = (m, X) => { const t = X / m.w; return -14.8 - (2.0 + m.d * 1.35) * max(0, t) ** 1.5 + (m.c ?? 0) * max(0, t - .72) ** 2 * 12; }, musMask = (m, X, Y) => { const t = X / m.w; return t > 1.05 ? 0 : st(m.h * 1.3, m.h * .1, abs(Y - musY(m, X))) * st(1.05, .85, t) * st((m.gap ?? 1) * .4, (m.gap ?? 1) * 1.4 + .6, X); };
const goMask = (b, X, Y) => max(st(b.w * 1.45, b.w * .6, X) * st(-49, -60, Y) * st(-92, -80, Y), (b.s ?? .5) * st(6, 2.5, X) * st(-44, -47, Y) * st(-56, -51, Y) * .2);
const fbMask = (b, X, Y, z) => { const top = -34 + (b.up ?? 0) + 38 * st(28, 64, X); return st(top + 7, top - 9, Y) * st(-102, -90, Y) * st(-.012, .006, z) * (X < 27 && Y > -52 + 8 * st(12, 26, X) ? .15 : 1); };

/** 細い帯をまとめて作る。L = [[点の並び], 太さ, 色, 口の動き?] */
function strands(L, b, add, ps, end = .15, root = 0) {
  let N = 0, F = 0; for (const q of L) { N += q[0].length * 2; F += (q[0].length - 1) * 6; } if (!N) return; const p = new Float32Array(N * 3), c = new Float32Array(N * 3), t = new Float32Array(N * 2), nn = new Float32Array(N * 3), m4 = new Float32Array(N * 3), ix = new Uint32Array(F); let k = 0, f = 0;
  for (const [pts, w, col, m] of L) { const n = pts.length, kk = noise(k + 1) * 9; for (let i = 0; i < n; i++) { const a = pts[max(0, i - 1)], e = pts[min(n - 1, i + 1)], q = pts[i], dx = e[0] - a[0], dy = e[1] - a[1], dz = e[2] - a[2], ox = q[0], oy = (q[1] - 1.53) * .55, oz = q[2] + .012; let sx = dy * oz - dz * oy, sy = dz * ox - dx * oz, sz = dx * oy - dy * ox; const u = i / (n - 1), l = hypot(sx, sy, sz) || 1, h = w * (1 - (1 - end) * u * u) / 2 / l, r = hypot(ox, oy, oz) || 1, e2 = .68 + .34 * u, tip = root ? root + (1 - root) * st(0, .22, u) : 1; sx *= h * tip; sy *= h * tip; sz *= h * tip;
      for (const s of [-1, 1]) { const j = k * 3; p[j] = q[0] + sx * s; p[j + 1] = q[1] + sy * s; p[j + 2] = q[2] + sz * s; nn[j] = ox / r; nn[j + 1] = oy / r + .22; nn[j + 2] = oz / r; for (let d = 0; d < 3; d++) c[j + d] = col[d] * e2; if (m) { m4[j] = m[0]; m4[j + 1] = m[1]; m4[j + 2] = m[2]; } t[k * 2] = kk; t[k * 2 + 1] = 2; if (i < n - 1 && s < 0) { ix[f++] = k; ix[f++] = k + 1; ix[f++] = k + 2; ix[f++] = k + 1; ix[f++] = k + 3; ix[f++] = k + 2; } k++; } } }
  const g = new THREE.BufferGeometry(), at = (q, a, s) => g.setAttribute(q, new THREE.BufferAttribute(a, s)); at('position', p, 3); at('normal', nn, 3); at('uv', t, 2); at('m4', m4, 3); g.setIndex(new THREE.BufferAttribute(ix, 1)); add(ps, g, '#000', b, { gl: HAIR, col: (x, y, z, i) => [c[i * 3], c[i * 3 + 1], c[i * 3 + 2]] }); }
const BN = (x, y, z = 0) => [B.HEA, B.CHE, neckW(y, z)];

/** 眉・口髭・顎髭・もみあげ・兜の下の髪 */
export function faceHair(ps, F, T, helm) {
  const { k, W, K, R, dist } = F, L = [], rn = ((i) => () => noise(i++ * 1.618))(1), onF = (x, y, o) => { const q = W(...T.onFace(K.R0, x, y)), dx = q[0], dy = (q[1] - C0[1]) * .5, dz = q[2] - C0[2], r = hypot(dx, dy, dz); return [q[0] + dx / r * o, q[1] + dy / r * o, q[2] + dz / r * o]; }, arc = (a, e, h) => [a, [(a[0] + e[0]) / 2, (a[1] + e[1]) / 2 + h * .2, (a[2] + e[2]) / 2 + h], e];
  { const b = k.br, P = browPath(k); for (const s of [-1, 1]) for (let i = 0; i < 760 * b.n; i++) { const t = rn(), X = .0092 + .041 * b.l * t, [, y, h] = P(X), v = (rn() + rn() + rn() - 1.5) * h * 1.15, l = (.0060 + .0050 * rn()) * (1 - .25 * t), up = mix(1.0, -.30, min(1, t * 1.7)) - v / h * .45, e = X + l * mix(.55, .96, min(1, t * 2.2)); L.push([arc(onF(s * X, y + v, .0004), onF(s * e, y + v + l * up * .62 + (P(e)[1] - y) * .9, .0011), .0007), .00034, hue(b.g, rn()), 0]); } }
  if (k.mu) { const m = k.mu, g = m.g ?? 0; for (const s of [-1, 1]) for (let i = 0; i < 760 * m.n; i++) { const t = rn() ** .8, gap = (m.gap ?? 1) * .7, X = gap + (m.w - gap) * .98 * t, v = (rn() + rn() - 1) * m.h * (1.55 - .70 * t), Y = musY(m, X) + v, l = (m.l ?? 9) * (.6 + .7 * rn()), t2 = X + l * mix(.35, .92, min(1, t * 1.5)), Y2 = mix(Y - l * .75, musY(m, t2) + v * .55 - l * .10, mix(.35, .95, min(1, t * 1.4))), root = onF(s * X / 1000, 1.5 + Y / 1000, .0004), far = max(0, t2 - m.w) / 10, xe = min(t2, 46), e = onF(s * xe / 1000, 1.5 + max(-60, Y2) / 1000, .0022 + .0016 * m.n + far * .002); if (t2 > 46) e[0] += s * (t2 - 46) / 1000; L.push([arc(root, e, .0016 + .0008 * m.n), .00036, hue(g, rn()), K.yell(s * X / 1000, 1.5 + Y / 1000)]); } }
  if (k.go) { const b = k.go, g = b.g ?? 0; for (let i = 0; i < 1700 * b.n; i++) { const soul = rn() < .035 * (b.s ?? .5), u = rn() * 1.25 + rn() * .75 - 1, X = soul ? u * 4 : u * b.w * 1.3, Y = soul ? -45.5 - 5 * rn() : mix(-52 - 5 * abs(u), -80, rn() ** .95), a = onF(X / 1000, 1.5 + Y / 1000, .0003), l = (soul ? 3.5 : (b.l > 20 ? b.l : b.l * .72) * (1 - .45 * u * u) * mix(.45, 1.15, rn()) * mix(.55, 1, st(-50, -66, Y))) / 1000, sl = min(1, l / .04), e = [a[0] * (1 - .22 * sl) + (rn() - .5) * .003, a[1] - l * .96, a[2] + .0022 + l * .10 * (1 - sl) + (rn() - .5) * .003]; L.push([[a, [(a[0] + e[0]) / 2, (a[1] + e[1]) / 2, max(a[2], e[2]) + .0012 + l * .10], e], .00042, hue(g, rn()), K.yell(X / 1000, 1.5 + Y / 1000)]); } }
  if (k.fb) { const b = k.fb, g = b.g ?? 0; for (let i = 0; i < 6200 * b.n; i++) { const s = rn() < .5 ? -1 : 1, an = rn() ** .85 * 1.36, y = mix(1.400, 1.512, rn()), q0 = T.onSkin(K.R0, s * sin(an) * .09, y, cos(an) * .09 - .012); if (fbMask(b, abs(q0[0]) * 1000, Y1(q0[1]), q0[2]) < rn()) continue; const a = W(...q0), nx = a[0], nz = a[2] + .012, r = hypot(nx, nz), l = b.l / 1000 * mix(.5, 1.1, rn()) * mix(1, .45, st(.5, 1.25, an)) * mix(.45, 1, st(1.500, 1.455, y)), e = [a[0] + nx / r * l * .22 + (rn() - .5) * .003, a[1] - l * .92, a[2] + nz / r * l * .26 + (rn() - .5) * .003], h = .0014 + l * .08; L.push([[a, [(a[0] + e[0]) / 2 + nx / r * h, (a[1] + e[1]) / 2, (a[2] + e[2]) / 2 + nz / r * h], e], .00055, hue(g * mix(.55, 1.25, st(1.47, 1.43, y)), rn()), K.yell(q0[0], q0[1])]); } }
  // もみあげと、兜の下に見えるこめかみの髪
  { const h = k.hr, N = 1500 * (h.n ?? 1); for (let i = 0; i < N; i++) { const s = rn() < .5 ? -1 : 1, az = mix(34, helm ? 82 : 76, rn()) / DEG, el = mix(-14, helm ? 36 : 20, rn()) / DEG, r0 = K.R0(s * az, el), q0 = [s * sin(az) * cos(el) * r0, C0[1] + sin(el) * r0, C0[2] + cos(az) * cos(el) * r0], d = dist(...q0); if (d < .2 + 2.2 * rn() * rn() || (!helm && d > 8)) continue; const l = mix(.010, .024, rn()) * (h.len ?? 1), a = W(...q0), bk = mix(.15, .75, st(.0, .5, el)), e = W(...T.onSkin(K.R0, q0[0] + s * .001, q0[1] - l * (1 - bk * .5), q0[2] - l * bk)), up = .0012 + .0022 * rn(); L.push([[[a[0] - s * .0004, a[1], a[2]], [(a[0] + e[0]) / 2 + s * up, (a[1] + e[1]) / 2, (a[2] + e[2]) / 2 + up * .4], [e[0] + s * up * .8, e[1], e[2]]], .00085, hue(h.g, rn()), 0]); } }
  // 項と耳の後ろへ落ちる毛
  if (k.hr.loose) for (let i = 0; i < 260 * k.hr.loose; i++) { const s = rn() < .5 ? -1 : 1, az = s * mix(96, 178, rn()) / DEG, el = mix(-28, -4, rn()) / DEG, r = R(az, el), a = [sin(az) * cos(el) * r, C0[1] + sin(el) * r, C0[2] + cos(az) * cos(el) * r], l = mix(.018, .045, rn()), e = [a[0] * (1 + .06 * rn()) + (rn() - .5) * .008, a[1] - l, a[2] + mix(-.004, .010, rn())]; L.push([[a, [mix(a[0], e[0], .5) * 1.04, mix(a[1], e[1], .5), mix(a[2], e[2], .5) - .003], e], .0009, hue(k.hr.g, rn()), 0]); }
  strands(L, BN, T.add, ps); }

/** 結った髪。hr.k: tate 茶筅に立てる／ushiro 後ろへ寝かせる／arai 荒く結ぶ */
export function hairdo(ps, F, T) {
  const { k, K, R, dist } = F, h = k.hr, g = h.g, rn = ((i) => () => noise(i++ * 2.399 + 5))(1), kn = [h.kx ?? 0, h.ky ?? 1.655, h.kz ?? -.058], kd = (() => { const d = [kn[0], kn[1] - C0[1], kn[2] - C0[2]], l = hypot(...d); return d.map((v) => v / l); })();
  // 髪の厚み：横（side）は耳の上でふくらみ、鉢巻（band = 縦の角度）の所では押さえる
  const vol = (az, el, d) => { const e = el * DEG, v = ((h.th ?? 5) + (h.side ?? 8) * G(abs(az) * DEG, 92, 40) * G(e, 14, 26) + (h.top ?? 0) * st(35, 70, e)) / 1000 * st(0, h.ed ?? 24, d); return h.band ? min(v, mix(.030, .0075, G(e, h.band, 12))) : v; };
  const at = (d, o) => { const q = hypot(...d), az = atan2(d[0], d[2]), el = Math.asin(d[1] / q), r = R(az, el), r0 = K.R0(az, el), x = d[0] / q, y = d[1] / q, z = d[2] / q, D = dist(x * r0, C0[1] + y * r0, C0[2] + z * r0), v = vol(az, el, D), rr = r + v * o + (o ? (h.wave ?? 0) * sin(az * 17 + el * 9) * .0012 * st(0, 14, D) : 0); return { p: [C0[0] + x * rr, C0[1] + y * rr, C0[2] + z * rr], D, v, r }; };
  { const U = 120, V = 64, p = new Float32Array((U + 1) * (V + 1) * 3), uv = new Float32Array((U + 1) * (V + 1) * 2), ix = []; let j = 0; for (let b = 0; b <= V; b++) for (let a = 0; a <= U; a++, j++) { const az = (a / U - .5) * TAU, el = mix(-.62, PI / 2 - .001, b / V), d = [sin(az) * cos(el), sin(el), cos(az) * cos(el)], q = at(d, .80), s = 1 - st(5.5, 2.5, q.D) * .006 / hypot(q.p[0], q.p[1] - C0[1], q.p[2] - C0[2]); p.set([q.p[0] * s, C0[1] + (q.p[1] - C0[1]) * s, C0[2] + (q.p[2] - C0[2]) * s], j * 3); uv.set([atan2(d[0], d[1] * .56 + d[2] * .83) * 9, 1], j * 2); if (a < U && b < V) ix.push(j, j + 1, j + U + 1, j + 1, j + U + 2, j + U + 1); }
    const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.BufferAttribute(p, 3)); q.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); q.setIndex(ix); q.computeVertexNormals(); T.add(ps, q, '#000', BN, { gl: HAIR, col: () => hue(g, .25).map((v) => v * .8) }); } // 毛の下の暗い地
  const L = [], n = 8600 * (h.n ?? 1); for (let i = 0; i < n; i++) { const edge = rn() < .66, az = (rn() - .5) * TAU, el = mix(-32, 88, rn()) / DEG, d = [sin(az) * cos(el), sin(el), cos(az) * cos(el)], a0 = at(d, 0); if (a0.D < -.4 + 2.8 * rn() * rn() || (edge && a0.D > 9)) continue; const go = mix(.35, 1.0, rn()) * (a0.D < 8 ? 1 : .8), ly = mix(.72, 1.10, rn()), pts = [], m = 7, jit = (rn() - .5) * .05 * (1 + (h.wave ?? 0)), sg = sign(d[0]) || 1;
    for (let q = 0; q <= m; q++) { const t = q / m * go, u = t * t * (3 - 2 * t) * .35 + t * .65, low = st(.25, -.25, d[1]) * sin(PI * min(1, t * 1.1)) * .18, e = [mix(d[0], kd[0], u) + jit * sin(PI * t) * d[2] + sg * low * .55, mix(d[1], kd[1], u) - low * .55 * (d[1] < .1 ? 1 : 0), mix(d[2], kd[2], u) - jit * sin(PI * t) * d[0] - low * .5], w = at(e, ly); if (q && w.D < -1.2) break; const rr = w.r + .0005 + w.v * ly * st(0, .22, t), l = hypot(...e); pts.push([C0[0] + e[0] / l * rr, C0[1] + e[1] / l * rr, C0[2] + e[2] / l * rr]); } if (pts.length > 2) L.push([pts, a0.D < 5 ? .0007 : mix(.0009, .0014, rn()), hue(g, rn() * .95), 0]); }
  for (let i = 0; i < 90 * (h.fly ?? .5); i++) { const s = rn() < .5 ? -1 : 1, az = s * mix(88, 165, rn()) / DEG, el = mix(-20, 45, rn()) / DEG, a = at([sin(az) * cos(el), sin(el), cos(az) * cos(el)], 1); if (a.D < 1) continue; const l = mix(.018, .050, rn()), p = a.p, e = [p[0] + s * mix(0, .012, rn()), p[1] - l * mix(.3, 1, rn()), p[2] - l * mix(-.1, .7, rn())]; L.push([[p, [mix(p[0], e[0], .5) + s * .005, mix(p[1], e[1], .4), mix(p[2], e[2], .5)], e], .0006, hue(g, rn()), 0]); } // おくれ毛
  strands(L, BN, T.add, ps, .5, .2); mage(ps, k, kn, T); }

function mage(ps, k, kn, T) {
  const h = k.hr, g = h.g, L = [], rn = ((i) => () => noise(i++ * 3.77 + 1))(1), kind = h.k, sz = h.sz ?? 1, tie = [kn[0], kn[1] + .010 * sz, kn[2] - .002], r0 = .0085 * sz, [ty, tz] = kind === 'tate' ? [.96, -.28] : [.80, -.60]; // 結び目の向き
  for (let i = 0; i < 900; i++) { const a = rn() * TAU, r = sqrt(rn()), cx = cos(a) * r, cy = sin(a) * r, pts = [[tie[0] + cx * r0 * 1.9, tie[1] - .017 * sz + cy * r0 * .3, tie[2] + cy * r0 * 1.9 + .003], [tie[0] + cx * r0, tie[1] - cy * r0 * tz, tie[2] + cy * r0 * ty]], len = mix(.86, 1.08, rn());
    if (kind === 'tate') { for (const t of [.35, .7, 1]) pts.push([tie[0] + cx * mix(r0, .034 * sz, t ** .8), tie[1] + .050 * sz * len * t * (1 - .22 * abs(cx) * t), tie[2] - .012 * t * sz + cy * mix(r0, .011 * sz, t) - .004 * t * abs(cx)]); }
    else if (kind === 'ushiro') { for (const [t, y, z, w] of [[.22, .012, -.010, 1.25], [.5, .017, -.034, 1.5], [.78, .015, -.058, 1.75], [1, .010, -.076, 1.9]]) pts.push([tie[0] + cx * r0 * w * 1.15 + (h.lean ?? 0) * t * .03, tie[1] + y * sz * len + cy * r0 * mix(1, .75, t), tie[2] + z * sz * len + cy * r0 * .25]); }
    else { const da = rn() - .5; for (const t of [.35, .7, 1]) pts.push([tie[0] + cx * mix(r0, .020 * sz, t) + da * .006, tie[1] + .034 * sz * len * mix(.5, 1, rn()) * sin(t * 1.9) + cy * .004, tie[2] - .024 * t * sz + cy * r0 + da * .004]); }
    L.push([pts, .0013, hue(g, rn() * .95), 0]); }
  strands(L, B.HEA, T.add, ps, .45);
  for (let i = 0; i < (kind === 'arai' ? 2 : 4); i++) { const u = (i - 1.5) * .0026; T.add(ps, new THREE.TorusGeometry(r0 * 1.10, .0017, 7, 22), h.cord ?? '#b5a78a', B.HEA, { rx: atan2(-ty, tz), at: [tie[0], tie[1] + u * ty, tie[2] + u * tz], gl: .71 }); } }
