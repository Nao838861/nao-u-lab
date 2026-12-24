// 動画③ 8章①「一列に並んだ兵が激しく往復する」。画は記録した戦場、線は同じコマの全員の位置。frame(t) は時刻だけで決まる
import { makeUI, AC, INK, DIM, SA, MO, num, ss, cl, mix } from './ui.js';
const W = 1920, H = 1080, x = document.getElementById('c').getContext('2d'), ui = makeUI(x, W, H), D = await (await fetch('data.json')).json(), RED = '#ff3b30', BLUE = '#8fd0ff';
for (const k in D) { D[k].p = new Int16Array(await (await fetch(k + '.bin')).arrayBuffer()); D[k].r = new Uint8Array(await (await fetch(k + '.rev')).arrayBuffer()); }
const img = new Map(), get = async (d, f) => { const k = d + f; if (!img.has(k)) { if (img.size > 24) { const [q, v] = img.entries().next().value; v.close(); img.delete(q); } img.set(k, await createImageBitmap(await (await fetch(`/${d}/f${String(f).padStart(4, '0')}.jpg`)).blob())); } return img.get(k); };
export const END = 58.6;
// 場面：[始め, 終わり, 記録, コマ(経過秒), 段, 見出し, 手法名]
const fr = (s) => cl(Math.floor(s * 30 + 1e-6), 0, 179);
const SC = [
  { a: 0, b: 3.8, d: 'v0w', f: (s) => fr(s) },
  { a: 3.8, b: 11, d: 'v0c', f: (s) => fr(s - .4), n: 1, name: 'Symptom', m: 'Rows rush back and forth' },
  { a: 11, b: 20.4, d: 'v0w', f: (s) => fr(s - .8), n: 2, name: 'Find who does it', m: 'Trace every soldier' },
  { a: 20.4, b: 27, d: 'v0c', f: (s) => fr(s * .25 + 1), n: 3, name: 'Find the cause   (1/4 speed)', m: 'Follow one waiting group' },
  { a: 27, b: 35.4, d: 'v0c', f: (s) => fr((s + 6.6) * .25 + 1), n: 3, name: 'Find the cause   (1/4 speed)', m: 'Its place is re-chosen every step' },
  { a: 35.4, b: 43, d: 'v1c', f: (s) => fr(s - .8), n: 4, name: 'Fix', m: 'Limit how fast a place moves' },
  { a: 43, b: 53, d: 'v1w', f: (s) => fr(s - .8), n: 4, name: 'Fix', m: 'Same scene, same camera' },
  { a: 53, b: END, d: 'v1w', f: () => 179, sheet: 1 }];
const LEN = 16; // 線に残すコマ数
// 全員の軌跡。向きが3回以上返った者は赤
function trails(d, f, a, only) { const q = D[d], P = q.p, R = q.r, n = q.n, f0 = Math.max(0, f - LEN), A = [new Path2D(), new Path2D()], list = only ?? null; const add = (i) => { const red = R[f * n + i] >= 3, p = A[red ? 1 : 0]; let px = P[(f0 * n + i) * 2] / 8, py = P[(f0 * n + i) * 2 + 1] / 8, go = false, sx = px, sy = py; for (let k = f0 + 1; k <= f; k++) { const X = P[(k * n + i) * 2] / 8, Y = P[(k * n + i) * 2 + 1] / 8; if (Math.abs(X - px) + Math.abs(Y - py) < 1.5) continue; if (!go) { p.moveTo(sx, sy); go = true; } p.lineTo(X, Y); px = X; py = Y; } if (red) { const X = P[(f * n + i) * 2] / 8, Y = P[(f * n + i) * 2 + 1] / 8; p.rect(X - 1, Y - 1, 2, 2); } };
  if (list) list.forEach(add); else for (let i = 0; i < n; i++) add(i);
  x.save(); x.lineJoin = 'round'; x.globalAlpha = a * .55; x.strokeStyle = BLUE; x.lineWidth = 1.2; x.stroke(A[0]); x.globalAlpha = a * (only ? .75 : .38); x.strokeStyle = RED; x.lineWidth = only ? 1.8 : 1; x.stroke(A[1]); x.restore(); }
const dot = (p, r, c, fill) => { x.beginPath(); x.arc(p[0], p[1], r, 0, 7); x.lineWidth = 4; x.shadowColor = '#000'; x.shadowBlur = 8; if (fill) { x.fillStyle = c; x.fill(); } else { x.strokeStyle = c; x.stroke(); } x.shadowBlur = 0; };
const ring = (d, f, a) => ui.al(a, () => { const q = D[d]; q.grp.forEach((i) => { x.fillStyle = AC; x.beginPath(); x.arc(q.p[(f * q.n + i) * 2] / 8, q.p[(f * q.n + i) * 2 + 1] / 8, 6, 0, 7); x.fill(); x.strokeStyle = '#201400'; x.lineWidth = 1.5; x.stroke(); }); });
const place = (d, f, a, hist) => ui.al(a, () => { const q = D[d], c = q.center[f], f0 = Math.max(0, f - hist); x.lineWidth = 2; for (let k = f0; k <= f; k++) { const o = k === f ? 1 : .12 + .4 * (k - f0) / (hist + 1); x.globalAlpha = a * o; x.strokeStyle = k === f ? AC : RED; if (k > f0 && k < f + 1) { x.beginPath(); x.moveTo(...q.place[k - 1]); x.lineTo(...q.place[k]); x.stroke(); } if (k < f) { x.fillStyle = RED; x.beginPath(); x.arc(...q.place[k], 5, 0, 7); x.fill(); } } x.globalAlpha = a; x.setLineDash([10, 8]); x.strokeStyle = INK; x.lineWidth = 2.5; x.beginPath(); x.moveTo(...c); x.lineTo(...q.place[f]); x.stroke(); x.setLineDash([]); dot(c, 12, INK, 1); dot(q.place[f], 26, AC); });
const SHEET = [['Scene', '9:44, Ishida front   game time × 52   6 s at 30 fps', 'tests/osc.mjs'], ['Measured', 'every soldier in a 260 m radius, read back from the state texture', 'RGBA32F'], ['Reversal', 'moved over 1.2 m, then turned back   red = 3 or more', 'tests/osc.mjs'], ['Who', '4,540 of the 4,720 were in groups that wait, or switch in and out', 'tDuel'], ['Cause', 'waiting place re-chosen at each sim step   157 steps in 6 s', 'pairUp()'], ['One group', 'its place: 139 jumps over 3 m (median 28 m) → 2   path 4,766 → 20 m', '38 soldiers'], ['One soldier', 'median path in 6 s   1,016 → 8.2 m', 'same group'], ['Fix 1', 'a waiting place moves at most 2.2 m/s   fight / wait held for 2.6 s', 'settle()'], ['Fix 2', 'pairs: keep within 21 m, drop after 1.4 s outside or beyond 34 m', 'plan()'], ['Result', '4,720 of 20,919 → 171 of 21,619 soldiers   171 still do', 'troops.js']];
window.frame = async (t) => { t = cl(t, 0, END - 1e-4); let i = SC.findIndex((s) => t < s.b); const s = SC[i], a = t - s.a, f = Math.min(s.f(a), D[s.d].frames - 1); x.globalAlpha = 1; x.setTransform(1, 0, 0, 1, 0, 0); x.drawImage(await get(s.d, f), 0, 0, W, H);
  const pv = SC[i - 1]; // 版や場所が替わる時だけ、短く重ねる
  if (pv && pv.d !== s.d && a < .3) { x.globalAlpha = 1 - a / .3; x.drawImage(await get(pv.d, Math.min(pv.f(pv.b - pv.a), D[pv.d].frames - 1)), 0, 0, W, H); x.globalAlpha = 1; }
  if (i === 0) ui.title('Why do these rows rush back and forth?', cl(a / .5) * cl((s.b - t) / .3));
  if (i === 2) { trails('v0w', f, cl((a - .5) / .5)); ui.tag([900, 560], 1330, 700, num(D.v0w.osc[f]), 'of 20,919 reverse 3+ times', cl((a - 1.2) / .4)); }
  if (i === 3) { trails('v0c', f, cl((a - .6) / .4), D.v0c.grp); ring('v0c', f, cl((a - .6) / .4)); const c = D.v0c.center[f]; ui.al(cl((a - 2) / .4), () => dot(c, 12, INK, 1)); ui.tag(c, 1330, 700, '11 m in 6 s', 'group position in the sim', cl((a - 2) / .4)); }
  if (i === 4) { trails('v0c', f, 1, D.v0c.grp); ring('v0c', f, 1); place('v0c', f, cl(a / .4), 14); const J = D.v0c.jump, f0 = s.f(0); let k = f; while (k > f0 && J[k] < 3) k--; ui.tag(D.v0c.place[f], 1330, 700, `${J[k].toFixed(0)} m jump`, 'where the group is told to stand', cl((a - .8) / .4)); }
  if (i === 5) { ring('v1c', f, cl((a - .3) / .3)); place('v1c', f, cl((a - .3) / .3), 14); ui.tag(D.v1c.place[f], 1330, 700, '139 → 2 jumps', 'over 3 m, in 6 s', cl((a - 1.4) / .4)); }
  if (i === 6) { trails('v1w', f, cl((a - .5) / .5)); ui.tag([900, 560], 1330, 700, f < 179 ? num(D.v1w.osc[f]) : `4,720 → ${num(D.v1w.osc[f])}`, f < 179 ? 'of 21,619 reverse 3+ times' : 'soldiers reverse 3+ times', cl((a - 1.2) / .4)); }
  if (s.n) ui.head(s.n, 4, s.name, s.m, a);
  if (s.sheet) { trails('v1w', f, 1); ui.sheet('Rows rushing back and forth: full spec', SHEET, cl(a / .4)); } };
window.END = END; window.ready = 1;
