def ed(p,L):
    s=open(p,encoding='utf-8').read()
    for a,b in L:
        assert s.count(a)==1,(s.count(a),a[:70]);s=s.replace(a,b)
    open(p,'w',encoding='utf-8',newline='\n').write(s)
ed('n2/site/js/kao.js',[
 ("if (f.ir) o.ir = f.ir;","if (f.ir) o.ir = f.ir; o.ig = f.ig; o.sc = SC[id]; o.fd = FUDE[id]; if (o.fd && o.mu) o.mu = { ...o.mu, w: 27, h: 5.5, d: 5 };"),
 ("  const F = field(L), t = [0, 0, 0],","  const SK = (k.sc ?? []).map((v) => v.map((q, i) => i === 1 ? 1.5 + q / 1000 : i === 6 ? -1e6 / (q * q) : q / 1000)), F = field(L), t = [0, 0, 0],"),
 ("for (let d = 0; d < 3; d++) o[d] = mix(o[d], r[d], w); }\n    return o; };","for (let d = 0; d < 3; d++) o[d] = mix(o[d], r[d], w); }\n    if (!eye) for (const q of SK) { const a = x - q[0], b = y - q[1], c = z - q[2], e = (a * a + b * b + c * c) * q[6]; if (e > -7) { const w = exp(e); o[0] += q[3] * w; o[1] += q[4] * w; o[2] += q[5] * w; } } // 肖像の線の上で残ったずれを埋める\n    return o; };"),
 ("gaze = (k) => { const a = k.gx / DEG, e = k.gy / DEG;","gaze = (k, s = 1) => { const a = (k.ig?.[s < 0 ? 0 : 2] ?? k.gx) / DEG, e = (k.ig?.[s < 0 ? 1 : 3] ?? k.gy) / DEG;"),
 (", [F, U, V] = gaze(k); let v = n0;\n  for (const s of [-1, 1]) { const v0 = v;","; let v = n0;\n  for (const s of [-1, 1]) { const v0 = v, [F, U, V] = gaze(k, s);"),
 ("  // 眉：眉頭は短くまばらで上を向き、外へ行くほど寝る。上の縁は下へ、下の縁は上へ流れて芯が濃くなる\n  {","  if (k.fd) for (const g of k.fd) fude(g, K, L, rn);\n  // 眉：眉頭は短くまばらで上を向き、外へ行くほど寝る。上の縁は下へ、下の縁は上へ流れて芯が濃くなる\n  if (!k.fd) {"),
 ("  if (k.mu) { const m = k.mu, g = m.g ?? 0; for (const s of","  if (k.mu && !k.fd) { const m = k.mu, g = m.g ?? 0; for (const s of"),
 ("/** 眉・口髭・顎髭・もみあげ・兜の下の髪 */","""/** 肖像の毛の流れ（面の上の線の束 f）に沿って毛を生やす。d 線ごとの密度、l 長さの割合、g 灰の割合、z 浮き(mm)、c 一束の本数 */
function fude(G, K, L, rn) { const { f, d, n, l, g, z, w, c = 7, y, dr = .05 } = G, m = f.length - 1, M = f[0].length - 1, at = (u, s, o) => { u = max(0, min(m - 1e-4, u * m)); const i = floor(u), a = u - i, q = max(0, min(M - 1e-4, s * M)), j = floor(q), b = q - j, t = q > M - .001 ? s * M - q : 0; for (let e = 0; e < 3; e++) { const A = mix(f[i][j][e], f[i][j + 1][e], b + t), B = mix(f[i + 1][j][e], f[i + 1][j + 1][e], b + t); o[e] = mix(A, B, a); } const r = hypot(o[0], (o[1] - 1.54) * .5, o[2] + .012); return [o[0] / r, (o[1] - 1.54) * .5 / r, (o[2] + .012) / r]; };
  for (let i = 0; i < n; i++) { const k = floor(rn() * n / c), nu = noise(k * 3.17 + 5), ns = noise(k * 7.3 + 1), nh = noise(k * 5.9 + 2), top = rn(), u0 = nu + (rn() - .5) * .10, q = max(0, min(m - 1e-4, u0 * m)), dn = mix(d[floor(q)], d[floor(q) + 1], q % 1); if (rn() > dn) continue; const le = mix(l[0], l[1], rn()) * (.8 + .4 * nh), s0 = max(0, min(1, ns * 1.1 - .05 + (rn() - .5) * .12)) * max(0, 1 - le * .75), P = [], du = (nh - .5) * dr * 2 + (rn() - .5) * dr; for (let j = 0; j < 5; j++) { const s = s0 + le * j / 4, o = [0, 0, 0], N = at(u0 + du * (j / 4) ** 1.5, s, o), h = (.2 + z * (.25 + .75 * top) * sin(PI * min(1, .12 + s * .8)) * (j ? 1 : .5) + (s > 1 ? (s - 1) * z * 1.5 : 0)) / 1000; P.push([o[0] + N[0] * h, o[1] + N[1] * h, o[2] + N[2] * h]); }
    const co = hue(max(0, min(1, g[0] + (g[1] - g[0]) * (.55 * nh + .45 * rn()) * (.45 + .75 * top))), rn()), li = .55 + .65 * top; const X = y ? y[floor(q)] : null; L.push([P, w * (.7 + .6 * rn()), co.map((v) => v * li), X ? K.yell(X[0] / 1000, 1.5 + X[1] / 1000) : 0]); } }
/** 眉・口髭・顎髭・もみあげ・兜の下の髪 */"""),
])
ed('fit/core.mjs',[("for (const [q, s] of [['iL', -1], ['iR', 1]]) { const c = W(s * Y[0] + G[0] * ca, Y[1] + G[1] * ca, Y[2] + G[2] * ca,","for (const [q, s] of [['iL', -1], ['iR', 1]]) { const G = K.gaze ? K.gaze(k, s)[0] : [0, 0, 1]; const c = W(s * Y[0] + G[0] * ca, Y[1] + G[1] * ca, Y[2] + G[2] * ca,"),
 ("res = pr.map((c, i) => c + (p[i] - c) * t); break; }","res = pr.map((c, i) => c + (p[i] - c) * t); res.raw = [C0[0] + r * Math.sin(a * D) * Math.cos(e * D), C0[1] + r * Math.sin(e * D), C0[2] + r * Math.cos(a * D) * Math.cos(e * D)]; break; }"),
 ("const V = L._v ??=","const V = L._v ??=") if False else ("  o.p0 = p0; o.k = k; return o; }","  o.p0 = p0; o.k = k; o.bone = { V, on }; return o; }"),
 ("export { browPath as _bp };","export { browPath as _bp };")])
