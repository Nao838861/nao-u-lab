# 寄りの兵のがくつき：隊の位置の履歴を時刻つきで持って間をつなぐ。押し合いと体の傾きを時間でならす。速さの段をなくす
import sys; S=sys.argv[1]; sys.path.insert(0,S); from ed import *
a=J('agents')
a.R("if (!G.hist || now - G.ht > .1) { (G.hist ??= []).unshift([G.x, G.z, G.rank]); if (G.hist.length > 45) G.hist.pop(); G.ht = now; } const h = G.hist[min(8, G.hist.length - 1)], hd = max(.1, .1 * min(8, G.hist.length - 1)); { const v = hypot(G.x - h[0], G.z - h[1]) / hd;",
"const H = G.hist ??= []; if (!H.length || now - H[0][3] > .1) { H.unshift([G.x, G.z, G.rank, now]); if (H.length > 45) H.pop(); } const h = past(G, .8), hd = max(.1, min(.8, now - H.at(-1)[3])); { const v = hypot(G.x - h[0], G.z - h[1]) / hd;")
a.R("  function ctx(G) {","""  // d 秒前の隊の位置と向き。記録は 0.1 秒おきなので、時刻で間をつなぐ（段のまま使うと、兵の速さが 0.1 秒周期で脈打つ）
  const past = (G, d) => { const H = G.hist, t = now - d, mix = (p, q, k) => [p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k, p[2] + wrap(q[2] - p[2]) * k]; if (t >= H[0][3]) { const w = now - H[0][3]; return mix(H[0], [G.x, G.z, G.rank], w > 1e-6 ? (t - H[0][3]) / w : 1); } let i = 0; while (i < H.length - 1 && H[i + 1][3] > t) i++; if (i >= H.length - 1) return H.at(-1); return mix(H[i + 1], H[i], (t - H[i + 1][3]) / max(1e-6, H[i][3] - H[i + 1][3])); };
  function ctx(G) {""")
a.R("const h = G.hist[min(G.hist.length - 1, floor(a.delay * 10))], sp","const h = past(G, a.delay), sp")
a.R("if (L > .3) goto(a, hx + G.vx * .7","goto(a, hx + G.vx * .7")
a.R("L < .4 ? G.v * .8 : v, L < 1 && G.v < 1.4 ? G.yaw : null); a.mv = true; return; }","v, L < 1 && G.v < 1.4 ? G.yaw : null); a.mv = true; return; }")
a.R("< 3.2)) px = pz = 0; wx += px; wz += pz;","< 3.2)) px = pz = a.px = a.pz = 0; if (!A.stage) { const q = 1 - Math.exp(-dt * 10); px = a.px = (a.px ?? 0) + (px - (a.px ?? 0)) * q; pz = a.pz = (a.pz ?? 0) + (pz - (a.pz ?? 0)) * q; } /* 押し合いは少し遅れて効かせ、行き来を抑える */ wx += px; wz += pz;")
a.R("a.lean = clamp((ax * s + az * c) / max(dt, .001) * .028, -.22, .26);","{ const f1 = (ax * s + az * c) / max(dt, .001); a.ac = A.stage ? f1 : (a.ac ?? 0) + (f1 - (a.ac ?? 0)) * (1 - Math.exp(-dt * 5)); a.lean = clamp(a.ac * .028, -.22, .26); } /* 傾きは、続いた加速にだけ応える */")
a.save(); print('p179 済')
