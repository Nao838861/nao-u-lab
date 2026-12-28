// 組み上がった武将（lords.js の lordKit の戻り値）に、表情を掛ける。写しだけで使う
//   1. ATE の 3 か所を写しの kao.js に当てる
//   2. o = tsukeru(lordKit, H, id, saihai)   … 同じ人を 2 回組み、2 回目で「どの頂点が、肌のどの頂点に付いているか」を調べる
//   3. ATE_TROOPS の 2 か所を写しの troops.js に当てる（動きを hy という頂点の属性で受け取る）
//   4. 毎コマ ugokasu(o, BS, { 4: 1.3, 9: .9, J: .2, B: -.1, gx: 10 })  … o.geo の hy（動き）と normal を書き替える。BS = basis(H._kao)
// position は書き替えない。肌の図・唇・鼻の穴・まぶたの色は position で引いているので、書き替えると色が肌の上を滑る（まぶたが紫になる、鼻の下に黒い点が出る）
import { blend } from './hyojo.mjs';
export const ATE = [
  ["const fm = mk(p, K.ix, c, a0, K.bn, K.m4, m5, uv);", "if (globalThis.__HID) __HID.hada(p, K, k, W); const fm = mk(p, K.ix, c, a0, K.bn, globalThis.__HID ? __HID.ban(n) : K.m4, m5, uv);"],
  ["const mk = (P, ix, C, A0, bn, M4, M5, U) => {", "if (globalThis.__HID) __HID.me = { n0: E.n0, ne, ew, ep, c: E.c, ec, ebi, RV: RB && RV, sc: k.es * (k.ee ?? 1), q0: Math.asin(k.iq / 1000 / (k.es * (k.ee ?? 1)) / EYR) }; const mk = (P, ix, C, A0, bn, M4, M5, U) => {"],
  ["function strands(L, b, add, ps, end = .15, root = 0, lid) {", "function strands(L, b, add, ps, end = .15, root = 0, lid) { if (globalThis.__HID) for (const l of L) l[3] = __HID.ne(l[0][0]);"],
];
export const ATE_TROOPS = [
  ["in vec3 m0,m1,m2,m3,m4,m5; flat out", "in vec3 m0,m1,m2,m3,m4,m5,hy; flat out"],
  ["p+=m5*bk; if(type==7) n=", "p+=m5*bk; if(type==7) p+=hy; if(type==7) n="],
];
export function tsukeru(lordKit, H, id, saihai, geo = lordKit(id, H, true, saihai)) {
  let P, KK, info; const ce = .004, gd = new Map(), ci = (v) => Math.floor((v + .5) / ce), key = (a, b, c) => a + b * 400 + c * 160000;
  globalThis.__HID = {
    hada(p, K, k, W) { P = p; KK = K; info = [-1, 1].map((s) => ({ C: [...W(s * .0317, 1.545, .0734, [0, 0, 0], true)], R: .01125 * k.es * (k.ee ?? 1) }));
      const at = (x, y) => { let b = 9, j = 0; for (let i = 0; i < p.length / 3; i++) { if (K.inn[i] > .5 || K.q[i * 3 + 2] < .05) continue; const d = Math.hypot(K.q[i * 3] - x, K.q[i * 3 + 1] - y); if (d < b) { b = d; j = i; } } return j * 3; }; // 目頭と目尻の真ん中と、眼球の中心のずれ（人ごとに最大 5 mm）。視線を点へ向ける時に、黒目がまぶたの開きの片側へ寄らないように足す
      for (const [j, o] of info.entries()) { const s = j ? 1 : -1, a = at(s * .0195, 1.5425), b = at(s * .046, 1.5445); o.dx = (p[a] + p[b]) / 2 - o.C[0] - s * .00105; o.dy = (p[a + 1] + p[b + 1]) / 2 - o.C[1] + .0015; } for (let i = 0; i < p.length / 3; i++) { if (p[i * 3 + 2] < 0 || K.inn[i] > .5) continue; const q = key(ci(p[i * 3]), ci(p[i * 3 + 1] - 1.5), ci(p[i * 3 + 2])); (gd.get(q) ?? gd.set(q, []).get(q)).push(i); } },
    ban(n) { const o = new Float32Array(n * 3); for (let i = 0; i < n; i++) o[i * 3] = o[i * 3 + 1] = o[i * 3 + 2] = i + 1; return o; }, // 肌：自分の番号（0 は「肌に付いていない」）
    ne(q) { const a = ci(q[0]), b = ci(q[1] - 1.5), c = ci(q[2]), N = []; for (let x = -1; x < 2; x++) for (let y = -1; y < 2; y++) for (let z = -1; z < 2; z++) for (const i of gd.get(key(a + x, b + y, c + z)) ?? []) N.push([(P[i * 3] - q[0]) ** 2 + (P[i * 3 + 1] - q[1]) ** 2 + (P[i * 3 + 2] - q[2]) ** 2, i]); if (!N.length) return 0; N.sort((u, v) => u[0] - v[0]); return [0, 1, 2].map((j) => N[Math.min(j, N.length - 1)][1] + 1); }, // 毛：根元に近い肌の 3 点
  };
  const g2 = lordKit(id, H, true, saihai), A = geo.attributes, id3 = Int32Array.from(g2.attributes.m4.array, (v) => Math.round(v)), ME = globalThis.__HID.me; globalThis.__HID = null; if (g2.attributes.position.count !== A.position.count) throw new Error('2 回の組み立てで頂点の数が違う'); g2.dispose();
  const P0 = Float32Array.from(A.position.array), N0 = Float32Array.from(A.normal.array), m4 = Float32Array.from(A.m4.array), m5 = Float32Array.from(A.m5.array), n = P0.length / 3, act = [], eye = [], a0 = A.a0.array; let base = -1;
  for (let i = 0; i < n; i++) { const s = id3[i * 3] > 0 && id3[i * 3] === id3[i * 3 + 1] && id3[i * 3] === id3[i * 3 + 2]; if (s && base < 0 && id3[i * 3] === 1 && id3[i * 3 + 3] === 2 && id3[i * 3 + 6] === 3) base = i; if (id3[i * 3] > 0 || m4[i * 3] || m4[i * 3 + 1] || m4[i * 3 + 2] || m5[i * 3 + 1]) act.push(i); }
  // 眼球の点の並び：肌の後ろに、口の中の部品 → 右目 → 左目 の順で付いている
  let eb = -1; { const q = ME.n0 * 3, t = (i) => i >= 0 && i + ME.ne <= n && [0, 1, 2, 9, 10, 11, 300, 301, 302].every((d) => Math.abs(P0[i * 3 + q + d] - ME.ep[q + d]) < 1e-5); if (t(base + KK.q.length / 3)) eb = base + KK.q.length / 3; else for (let i = 0; i < n && eb < 0; i++) if (t(i)) eb = i; if (eb < 0) throw new Error('眼球の点が見つからない ' + id); }
  const per = (ME.ne - ME.n0) / 2; for (let i = ME.n0; i < ME.ne; i++) eye.push(eb + i, i < ME.n0 + per ? 0 : 1, i);
  // 眼球ごとの、いま向いている方向（肖像に合わせてあり、左右で違う）。眼球の最初の点が黒目の真ん中
  for (const [j, o] of info.entries()) { const i = (ME.n0 + j * per) * 3, d = [0, 1, 2].map((e) => ME.ew[i + e] - o.C[e]); o.yw = Math.atan2(d[0], d[2]); o.pt = Math.atan2(d[1], Math.hypot(d[0], d[2])); o.d = d.map((v) => v / Math.hypot(...d)); }
  // 叫びとまばたきは、ここで足し込むので、シェーダーの側では動かさない
  A.m4.array.fill(0); A.m5.array.fill(0); A.m3.array.fill(0); for (const k of ['m3', 'm4', 'm5']) A[k].needsUpdate = true;
  const ue = []; for (let i = 0; i < n; i++) if (id3[i * 3] === 0 && Math.abs(a0[i * 4 + 3] - .30) < .01 && !m4[i * 3 + 1] && !m4[i * 3 + 2] && Math.abs(P0[i * 3]) < .034 && Math.abs(P0[i * 3 + 1] - 1.465) < .035 && P0[i * 3 + 2] > .03) ue.push(i); // 上の歯と歯ぐき
  const cs = (() => { for (let i = ME.n0; i < ME.ne; i++) if (ME.ec[i * 3] > .1) return A.color.array[(eb + i) * 3] / ME.ec[i * 3]; return 1; })(); // 色の配列の目盛り（小数なら 1）
  geo.setAttribute('hy', new A.position.constructor(new Float32Array(n * 3), 3));
  return { geo, ME, cs, P: Float32Array.from(P0), ue, P0, N0, m4, m5, id3, act, eye, info, base, ix: KK.ix, nh: KK.q.length / 3, D: new Float32Array(KK.q.length), n0: null };
}
const men = (P, b, n, ix, N) => { N.fill(0); for (let t = 0; t < ix.length; t += 3) { const i = (ix[t] + b) * 3, j = (ix[t + 1] + b) * 3, k = (ix[t + 2] + b) * 3, ux = P[j] - P[i], uy = P[j + 1] - P[i + 1], uz = P[j + 2] - P[i + 2], vx = P[k] - P[i], vy = P[k + 1] - P[i + 1], vz = P[k + 2] - P[i + 2], x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; for (let e = 0; e < 3; e++) { const q = ix[t + e] * 3; N[q] += x; N[q + 1] += y; N[q + 2] += z; } } for (let i = 0; i < n; i++) { const l = Math.hypot(N[i * 3], N[i * 3 + 1], N[i * 3 + 2]) || 1; N[i * 3] /= l; N[i * 3 + 1] /= l; N[i * 3 + 2] /= l; } return N; };
export function ugokasu(o, BS, w) {
  const { geo, P, P0, N0, m4, m5, id3, act, eye, info, D } = o, HY = geo.attributes.hy.array, N = geo.attributes.normal.array, B = w.B ?? 0, jw = (w.J ?? 0) + (w.Y ?? 0); blend(BS, w, D);
  // 見開く時（B が負）は、上まぶたのように下へ閉じる点だけを逆へ動かす。閉じる時に奥へ退く下まぶたの点まで逆へ動かすと、段になって出る
  o.m5u ??= m5.map((v, i) => { const e = i - i % 3, l = Math.hypot(m5[e], m5[e + 1], m5[e + 2]), t = Math.min(1, Math.max(0, -m5[e + 1] / (l || 1) / .5)); return v * t * t * (3 - 2 * t); });
  if (B < 0 && !o.ge) { o.ge = 1; const M = o.m5u, h0 = o.base * 3, h1 = h0 + o.nh * 3; for (const i of act) { const e = i * 3; if (e >= h0 && e < h1 || id3[e] <= 0 || !m5[e + 1]) continue; const r = [0, 1, 2].map((q) => h0 + (id3[e + q] - 1) * 3), v = [0, 1, 2].map((d) => (M[r[0] + d] + M[r[1] + d] + M[r[2] + d]) / 3), j = P0[e] > 0 ? 1 : 0, u = [0, 1, 2].map((d) => P0[e + d] - info[j].C[d]), l = Math.hypot(...u); for (let d = 0; d < 3; d++) M[e + d] = (v[d] + m5[e + d]) / 2 - u[d] / l * .0018; } } // まつ毛は、根元の肌の動きへ半分寄せて、少し外へ出す（まぶたに埋まると、縁に黒い点が並ぶ）
  const MB = B < 0 ? o.m5u : m5;
  for (const i of act) { const a = (id3[i * 3] - 1) * 3, b = (id3[i * 3 + 1] - 1) * 3, c = (id3[i * 3 + 2] - 1) * 3; for (let d = 0; d < 3; d++) P[i * 3 + d] = P0[i * 3 + d] + (a >= 0 ? (D[a + d] + D[b + d] + D[c + d]) / 3 : m4[i * 3 + d] * jw) + MB[i * 3 + d] * B; } // 顎紐・歯は、元の叫びの動きを顎の開きの分だけ
  // 上の歯：笑って上唇が上がる時に、歯も少し上へ動かして、歯ぐきの上と両脇にすき間を見せない
  const lr = (k) => w[k] ?? ((w['L' + k] ?? 0) + (w['R' + k] ?? 0)) / 2, op = Math.min(1, (w.J ?? 0) / .35), up = (2.4 * lr(12) + 3.2 * lr(10)) * op / 1000, yk = 1 + .09 * lr(12) * op; for (const i of o.ue) { P[i * 3] = P0[i * 3] * yk; P[i * 3 + 1] = P0[i * 3 + 1] + up; }
  // 視線：gx,gy は元の向きに足す角度。w.me = [x, y, z] を渡すと、左右の目がそれぞれその点（頭の座標、m。position と同じ座標）を向く。w.mk = 効き 0〜1。横 40 度・縦 22 度まで
  const D2 = Math.PI / 180, li = (v, m) => Math.max(-m, Math.min(m, v)) * D2, RT = info.map((e) => { let yw = e.yw / D2, pt = e.pt / D2; if (w.me) { const d = [0, 1, 2].map((q) => w.me[q] - e.C[q]), k = w.mk ?? 1, as = (v, z) => Math.asin(Math.max(-.68, Math.min(.68, v + Math.max(-.6, Math.min(.6, z / e.R))))) / D2, l = Math.hypot(...d); yw += (as(d[0] / Math.hypot(d[0], d[2]), e.dx) - yw) * k; pt += (as(d[1] / l, e.dy) - pt) * k; yw = li(yw, 40) / D2; pt = li(pt, 22) / D2; } const a = (yw + (w.gx ?? 0)) * D2, b = (pt + (w.gy ?? 0)) * D2, [c0, s0, c1, s1] = [Math.cos(e.yw), Math.sin(e.yw), Math.cos(b - e.pt), Math.sin(b - e.pt)], ca = Math.cos(a), sa = Math.sin(a); return (x, y, z) => { const X = x * c0 - z * s0, Z = x * s0 + z * c0, y2 = y * c1 + Z * s1, z2 = Z * c1 - y * s1; return [X * ca + z2 * sa, y2, z2 * ca - X * sa]; }; });
  // 目を回した後の場所で、開きの外の点を奥へ畳み、まぶたの陰の濃さを決め直す（焼いた陰を一緒に回すと、白目の真ん中に黒いまだらが出る）
  const { ME } = o, CO = geo.attributes.color.array, U = [0, 0, 0]; ME.RV?.(B); for (let q = 0; q < eye.length; q += 3) { const i = eye[q] * 3, j = eye[q + 1], e = eye[q + 2] * 3, { C, d: ax } = info[j], rot = RT[j], x = ME.ew[e] - C[0], y = ME.ew[e + 1] - C[1], z = ME.ew[e + 2] - C[2], r = rot(x, y, z), l = Math.hypot(...r); for (let d = 0; d < 3; d++) U[d] = C[d] + r[d]; const k = ME.ebi(U, .0317 + Math.abs(r[0]) * Math.sign(r[0] * C[0]) / ME.sc, 1.545 + r[1] / ME.sc), m = (x * ax[0] + y * ax[1] + z * ax[2]) / l < Math.cos(ME.q0 * 1.3) ? r.map((v) => v / l) : rot(N0[i], N0[i + 1], N0[i + 2]); for (let d = 0; d < 3; d++) { P[i + d] = U[d]; N[i + d] = m[d]; CO[i + d] = ME.c[e + d] * k[d] * o.cs; } } geo.attributes.color.needsUpdate = true;
  if (o.base >= 0) { const b = o.base * 3; o.n0 ??= men(P0, o.base, o.nh, o.ix, new Float32Array(o.nh * 3)); o.n1 = men(P, o.base, o.nh, o.ix, o.n1 ?? new Float32Array(o.nh * 3)); for (let i = 0; i < o.nh; i++) { const v = [0, 1, 2].map((d) => N0[b + i * 3 + d] + o.n1[i * 3 + d] - o.n0[i * 3 + d]), l = Math.hypot(...v) || 1; for (let d = 0; d < 3; d++) N[b + i * 3 + d] = v[d] / l; } }
  for (let i = 0; i < HY.length; i++) HY[i] = P[i] - P0[i];
  geo.attributes.hy.needsUpdate = geo.attributes.normal.needsUpdate = true;
}
