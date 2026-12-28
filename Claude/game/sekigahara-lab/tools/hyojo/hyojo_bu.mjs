// 組み上がった武将（lords.js の lordKit の戻り値）に、表情を掛ける。写しだけで使う
//   1. ATE の 2 か所を写しの kao.js に当てる（tools/kao_tameshi.py で当てた後に）
//   2. o = tsukeru(lordKit, H, id, saihai)   … 同じ人を 2 回組み、2 回目で「どの頂点が、肌のどの頂点に付いているか」を調べる
//   3. ATE_TROOPS の 2 か所を写しの troops.js に当てる（動きを hy という頂点の属性で受け取る）
//   4. 毎コマ ugokasu(o, BS, { 4: 1.3, 9: .9, J: .2, B: -.1, gx: 10 })  … o.geo の hy（動き）と normal を書き替える。BS = basis(H._kao)
// position は書き替えない。肌の図・唇・鼻の穴・まぶたの色は position で引いているので、書き替えると色が肌の上を滑る（まぶたが紫になる、鼻の下に黒い点が出る）
import { blend } from './hyojo.mjs';
export const ATE = [
  ["const fm = mk(p, K.ix, c, a0, K.bn, K.m4, m5, uv);", "if (globalThis.__HID) __HID.hada(p, K, k, W); const fm = mk(p, K.ix, c, a0, K.bn, globalThis.__HID ? __HID.ban(n) : K.m4, m5, uv);"],
  ["function strands(L, b, add, ps, end = .15, root = 0, lid) {", "function strands(L, b, add, ps, end = .15, root = 0, lid) { if (globalThis.__HID) for (const l of L) l[3] = __HID.ne(l[0][0]);"],
];
export const ATE_TROOPS = [
  ["in vec3 m0,m1,m2,m3,m4,m5; flat out", "in vec3 m0,m1,m2,m3,m4,m5,hy; flat out"],
  ["p+=m5*bk; if(type==7) n=", "p+=m5*bk; if(type==7) p+=hy; if(type==7) n="],
];
export function tsukeru(lordKit, H, id, saihai, geo = lordKit(id, H, true, saihai)) {
  let P, KK, info; const ce = .004, gd = new Map(), ci = (v) => Math.floor((v + .5) / ce), key = (a, b, c) => a + b * 400 + c * 160000;
  globalThis.__HID = {
    hada(p, K, k, W) { P = p; KK = K; info = [-1, 1].map((s) => ({ C: [...W(s * .0317, 1.545, .0734, [0, 0, 0], true)], R: .01125 * k.es * (k.ee ?? 1) })); for (let i = 0; i < p.length / 3; i++) { if (p[i * 3 + 2] < 0 || K.inn[i] > .5) continue; const q = key(ci(p[i * 3]), ci(p[i * 3 + 1] - 1.5), ci(p[i * 3 + 2])); (gd.get(q) ?? gd.set(q, []).get(q)).push(i); } },
    ban(n) { const o = new Float32Array(n * 3); for (let i = 0; i < n; i++) o[i * 3] = o[i * 3 + 1] = o[i * 3 + 2] = i + 1; return o; }, // 肌：自分の番号（0 は「肌に付いていない」）
    ne(q) { const a = ci(q[0]), b = ci(q[1] - 1.5), c = ci(q[2]), N = []; for (let x = -1; x < 2; x++) for (let y = -1; y < 2; y++) for (let z = -1; z < 2; z++) for (const i of gd.get(key(a + x, b + y, c + z)) ?? []) N.push([(P[i * 3] - q[0]) ** 2 + (P[i * 3 + 1] - q[1]) ** 2 + (P[i * 3 + 2] - q[2]) ** 2, i]); if (!N.length) return 0; N.sort((u, v) => u[0] - v[0]); return [0, 1, 2].map((j) => N[Math.min(j, N.length - 1)][1] + 1); }, // 毛：根元に近い肌の 3 点
  };
  const g2 = lordKit(id, H, true, saihai), A = geo.attributes, id3 = Int32Array.from(g2.attributes.m4.array, (v) => Math.round(v)); globalThis.__HID = null; if (g2.attributes.position.count !== A.position.count) throw new Error('2 回の組み立てで頂点の数が違う'); g2.dispose();
  const P0 = Float32Array.from(A.position.array), N0 = Float32Array.from(A.normal.array), m4 = Float32Array.from(A.m4.array), m5 = Float32Array.from(A.m5.array), n = P0.length / 3, act = [], eye = [], a0 = A.a0.array; let base = -1;
  for (let i = 0; i < n; i++) { const s = id3[i * 3] > 0 && id3[i * 3] === id3[i * 3 + 1] && id3[i * 3] === id3[i * 3 + 2]; if (s && base < 0 && id3[i * 3] === 1 && id3[i * 3 + 3] === 2 && id3[i * 3 + 6] === 3) base = i; let e = -1; if (a0[i * 4 + 3] > .42 && a0[i * 4 + 3] < .55) info.forEach((o, j) => { if (Math.hypot(P0[i * 3] - o.C[0], P0[i * 3 + 1] - o.C[1], P0[i * 3 + 2] - o.C[2]) < o.R * 1.05) e = j; }); if (e >= 0) eye.push(i, e); else if (id3[i * 3] > 0 || m4[i * 3] || m4[i * 3 + 1] || m4[i * 3 + 2] || m5[i * 3 + 1]) act.push(i); }
  // 叫びとまばたきは、ここで足し込むので、シェーダーの側では動かさない
  A.m4.array.fill(0); A.m5.array.fill(0); A.m3.array.fill(0); for (const k of ['m3', 'm4', 'm5']) A[k].needsUpdate = true;
  const ue = []; for (let i = 0; i < n; i++) if (id3[i * 3] === 0 && Math.abs(a0[i * 4 + 3] - .30) < .01 && !m4[i * 3 + 1] && !m4[i * 3 + 2] && Math.abs(P0[i * 3]) < .034 && Math.abs(P0[i * 3 + 1] - 1.465) < .035 && P0[i * 3 + 2] > .03) ue.push(i); // 上の歯と歯ぐき
  geo.setAttribute('hy', new A.position.constructor(new Float32Array(n * 3), 3));
  return { geo, P: Float32Array.from(P0), ue, P0, N0, m4, m5, id3, act, eye, info, base, ix: KK.ix, nh: KK.q.length / 3, D: new Float32Array(KK.q.length), n0: null };
}
const men = (P, b, n, ix, N) => { N.fill(0); for (let t = 0; t < ix.length; t += 3) { const i = (ix[t] + b) * 3, j = (ix[t + 1] + b) * 3, k = (ix[t + 2] + b) * 3, ux = P[j] - P[i], uy = P[j + 1] - P[i + 1], uz = P[j + 2] - P[i + 2], vx = P[k] - P[i], vy = P[k + 1] - P[i + 1], vz = P[k + 2] - P[i + 2], x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; for (let e = 0; e < 3; e++) { const q = ix[t + e] * 3; N[q] += x; N[q + 1] += y; N[q + 2] += z; } } for (let i = 0; i < n; i++) { const l = Math.hypot(N[i * 3], N[i * 3 + 1], N[i * 3 + 2]) || 1; N[i * 3] /= l; N[i * 3 + 1] /= l; N[i * 3 + 2] /= l; } return N; };
export function ugokasu(o, BS, w) {
  const { geo, P, P0, N0, m4, m5, id3, act, eye, info, D } = o, HY = geo.attributes.hy.array, N = geo.attributes.normal.array, B = w.B ?? 0, jw = (w.J ?? 0) + (w.Y ?? 0); blend(BS, w, D);
  for (const i of act) { const a = (id3[i * 3] - 1) * 3, b = (id3[i * 3 + 1] - 1) * 3, c = (id3[i * 3 + 2] - 1) * 3; for (let d = 0; d < 3; d++) P[i * 3 + d] = P0[i * 3 + d] + (a >= 0 ? (D[a + d] + D[b + d] + D[c + d]) / 3 : m4[i * 3 + d] * jw) + m5[i * 3 + d] * B; } // 顎紐・歯は、元の叫びの動きを顎の開きの分だけ
  // 上の歯：笑って上唇が上がる時に、歯も少し上へ動かして、歯ぐきの上と両脇にすき間を見せない
  const lr = (k) => w[k] ?? ((w['L' + k] ?? 0) + (w['R' + k] ?? 0)) / 2, op = Math.min(1, (w.J ?? 0) / .35), up = (2.4 * lr(12) + 3.2 * lr(10)) * op / 1000, yk = 1 + .09 * lr(12) * op; for (const i of o.ue) { P[i * 3] = P0[i * 3] * yk; P[i * 3 + 1] = P0[i * 3 + 1] + up; }
  const gx = (w.gx ?? 0) * Math.PI / 180, gy = -(w.gy ?? 0) * Math.PI / 180, ca = Math.cos(gx), sa = Math.sin(gx), cb = Math.cos(gy), sb = Math.sin(gy), rot = (x, y, z) => { const y2 = y * cb - z * sb, z2 = y * sb + z * cb; return [x * ca + z2 * sa, y2, -x * sa + z2 * ca]; };
  for (let q = 0; q < eye.length; q += 2) { const i = eye[q] * 3, C = info[eye[q + 1]].C, r = rot(P0[i] - C[0], P0[i + 1] - C[1], P0[i + 2] - C[2]), m = rot(N0[i], N0[i + 1], N0[i + 2]); for (let d = 0; d < 3; d++) { P[i + d] = C[d] + r[d]; N[i + d] = m[d]; } }
  if (o.base >= 0) { const b = o.base * 3; o.n0 ??= men(P0, o.base, o.nh, o.ix, new Float32Array(o.nh * 3)); o.n1 = men(P, o.base, o.nh, o.ix, o.n1 ?? new Float32Array(o.nh * 3)); for (let i = 0; i < o.nh; i++) { const v = [0, 1, 2].map((d) => N0[b + i * 3 + d] + o.n1[i * 3 + d] - o.n0[i * 3 + d]), l = Math.hypot(...v) || 1; for (let d = 0; d < 3; d++) N[b + i * 3 + d] = v[d] / l; } }
  for (let i = 0; i < HY.length; i++) HY[i] = P[i] - P0[i];
  geo.attributes.hy.needsUpdate = geo.attributes.normal.needsUpdate = true;
}
