p='fit/fit.mjs';s=open(p,encoding='utf-8').read()
def R(a,b):
    global s
    assert s.count(a)==1,(s.count(a),a[:60]);s=s.replace(a,b)
R("const ids = process.argv[2]","""/** 肖像の一点が乗っている、曲げる前の面の [X, Y](mm) */
const IX = L.k.S.ix; function back(p0, c, t) { let best = null, bd = 1e9; for (let i = 0; i < n; i++) { proj(c, p0[i * 3], p0[i * 3 + 1], p0[i * 3 + 2], o); px[i * 2] = o[0]; px[i * 2 + 1] = o[1]; }
  for (let a = 0; a < IX.length; a += 3) { const i = IX[a], j = IX[a + 1], k = IX[a + 2]; if (P[i * 3 + 1] < 1.535 || P[i * 3 + 1] > 1.63 || P[i * 3 + 2] < .035 || L.k.inn[i] > .5) continue; const x1 = px[i * 2], y1 = px[i * 2 + 1], x2 = px[j * 2] - x1, y2 = px[j * 2 + 1] - y1, x3 = px[k * 2] - x1, y3 = px[k * 2 + 1] - y1, d = x2 * y3 - x3 * y2; if (d >= 0) continue; const X = t[0] - x1, Y = t[1] - y1, u = (X * y3 - x3 * Y) / d, v = (x2 * Y - X * y2) / d, e = Math.max(0, -u, -v, u + v - 1); if (e < bd) { bd = e; best = [0, 1].map((q) => (P[i * 3 + q] * (1 - u - v) + P[j * 3 + q] * u + P[k * 3 + q] * v) * 1000 - (q ? 1500 : 0)); } if (!e) break; } return best; }
function brows(M, p0, c) { const S = [M.bL, M.bR].map((B, s) => B.map(([x, y, w]) => { const m = back(p0, c, [x, y]), a = back(p0, c, [x, y - w / 2]), b = back(p0, c, [x, y + w / 2]); return [Math.abs(m[0]), m[1], Math.max(.8, Math.min(7, Math.abs(a[1] - b[1]) / 2))]; })), f = [Math.max(0, -c[0] / 45), Math.max(0, c[0] / 45)].map((v) => Math.min(1, v)), w = [1 - f[0] * (c[0] < 0 ? 0 : 1), 1]; const far = c[0] < 0 ? 1 : 0, g = Math.min(1, Math.abs(c[0]) / 40), ws = [1, 1]; ws[far] = 1 - g; if (S[0].length !== S[1].length) return S; const av = S[0].map((p, i) => p.map((v, k) => (v * ws[0] + S[1][i][k] * ws[1]) / (ws[0] + ws[1])));
  return S.map((B, s) => { const k = Math.min(1, .35 + (s === far ? g * 1.1 : 0)), Q = B.map((p, i) => p.map((v, q) => v + (av[i][q] - v) * k)); for (let i = 1; i < Q.length; i++) Q[i][0] = Math.max(Q[i][0], Q[i - 1][0] + 2); return Q.map((p) => p.map((v) => +v.toFixed(1))); }); }
const ids = process.argv[2]""")
R("OUT[id] = { c0,","const b = brows(M, p1, x.slice(0, 6)); OUT[id] = { b, c0,")
open(p,'w',encoding='utf-8').write(s)
