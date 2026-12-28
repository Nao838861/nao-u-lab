// 着いた足の滑り：node tools/motion_suberi.mjs <motion.js> [しきい値 cm] [名前,…]   足の裏の前と後ろのうち、着いている所が横へ動いた長さを、続いている間だけ足す（爪先を軸に踵が回るのは滑りに数えない）
import path from 'node:path'; import { pathToFileURL } from 'node:url';
const LOW = +(process.env.LOW ?? .006); // これより低い足は、着いていると見なす（m）
globalThis.__motionBake = 1; const M = await import(pathToFileURL(path.resolve(process.argv[2]))), { Q, V } = M, K = M.bake(), lim = +(process.argv[3] ?? 5), only = process.argv[4]?.split(','), L = new Map(K.list), D = K.data; let N = 0;
for (const k in K.id) { if (only && !only.includes(k) || L.get(k)?.horse || /^(h|u|v)/.test(k) && !only) continue; const [row, n, len] = K.info[K.id[k]], dt = len / n, out = [];
  const at = (i, f) => { const a = ((row + i) * 72 + f * 2) * 4, q = [...D.subarray(a, a + 4)], l = Math.hypot(...q), p = [...D.subarray(a + 4, a + 7)]; return [[0, -.07, .165], [0, -.07, -.07]].map((o) => V.add(p, Q.rot(q.map((v) => v / l), o))); };
  for (const [nm, f] of [['左', 11], ['右', 14]]) { let s = 0, i0 = 0, far = 0, st; const end = (i) => { if (far > lim / 100) out.push(`${nm} ${(i0 * dt).toFixed(2)}〜${(i * dt).toFixed(2)}秒 ${(far * 100).toFixed(0)}cm`); s = 0; far = 0; st = null; };
    for (let i = 0; i < n; i++) { const a = at(i, f), b = at(i + 1, f), c = [0, 1].filter((j) => a[j][1] < LOW && b[j][1] < LOW); if (!c.length) { end(i); continue; } const d = c.map((j) => [b[j][0] - a[j][0], b[j][2] - a[j][2]]).sort((u, v) => Math.hypot(...u) - Math.hypot(...v))[0], sp = Math.hypot(...d) / dt; if (sp < .12) { end(i); continue; } if (!st) { st = [0, 0]; i0 = i; } st[0] += d[0]; st[1] += d[1]; far = Math.max(far, Math.hypot(...st)); } end(n); }
  if (out.length) { N++; console.log(k.padEnd(9), out.join(' / ')); } }
console.log('滑りのある動き', N);
