from ed2 import F
k=F()
k.R("  cw: 0, cy: 0, kx: 0, ky: 0, jx: 0, jy: 0,","  cw: 0, cy: 0, kx: 0, ky: 0, jx: 0, jy: 0,\n  // 視線（度、横は顔の左が＋・縦は上が＋）、虹彩の半径(mm)と色、下まぶたの平らさ(mm)、頬骨の下のくぼみ、ほうれい線の深さの倍率\n  gx: 0, gy: 0, iq: 4.9, ir: [.150, .066, .026], lf: .9, hl: .5, nf: 1,")
k.R("return (x, y, z, o = [0, 0, 0]) => { F(x, y, z, t);","return (x, y, z, o = [0, 0, 0], eye = false) => { F(x, y, z, t);")
k.R("G(X, .0275, .010) * G(y, 1.4665, .011)","G(X, .0290, .0135) * G(y, 1.4665, .011)")
k.R("if (w > 0) { const u = dx * k.es, v = dy * k.es,","if (w > 0) { const u = dx * k.es, v = (dy + (eye ? 0 : k.lf / 1000 * G(dx, .001, .0085) * G(y, 1.5402, .0026))) * k.es,")
k.R("add([[17, 52.5], [22, 56.2], [31, 57.8], [40, 56.0], [47, 50.5]], 1.0, .75 * k.lid, .40 * k.lid);","add([[17, 50.0], [22, 53.2], [31, 55.0], [40, 53.8], [47.5, 49.0]], .85, .95 * k.lid, .62 * k.lid); add([[19, 55.6], [27, 58.6], [37, 58.4], [47, 53.5]], 2.0, -.75, 0);")
k.R("if (dp > .02 || ck > .02)","if (abs(dp) > .02 || ck > .02)")
k.R("add([[18.5, 1.5], [23.5, -4], [28.5, -13], [32, -22], [34, -29]], 1.9, 1.5 * k.wn, .34 * k.wn);","const nl = k.nl4 ?? [[18.5, 1.5], [23.5, -4], [28.5, -13], [32, -22]], ne4 = nl[nl.length - 1]; add([...nl, [ne4[0] + 2, ne4[1] - 7]], 1.9, 1.7 * k.wn * k.nf, .40 * k.wn); add(nl.map(([x, y]) => [x + 1.2, y + 1]), 4.2, 1.5 * k.wn * k.nf, .06 * k.wn);")
k.R("o.bp = f.b;","o.bp = f.b; o.nl4 = f.n; if (f.ir) o.ir = f.ir;")
k.R("add([[0, -51.5],","add([[59, -4], [53, -13], [47, -23], [43, -33]], 7.5, 2.3 * k.hl, .10 * k.hl); add([[24, 20], [34, 15], [45, 14]], 5, .7 * k.hl, .05 * k.hl); // 頬骨の下、目の下から頬への落ち込み\n  add([[0, -51.5],")
# 唇の色の縁と合わせ目を、口角へ向けて細くなる実際の形に
k.R("const lip = st(1.4555, 1.4590, y) * st(1.4800, 1.4745, y) * st(.0265, .0200, X) * (z > .072 ? 1 : 0)","const lu = lipU(X), ll = lipL(X), lip = st(ll - .0013, ll + .0013, y) * st(lu + .0012, lu - .0012, y) * st(.0268, .0245, X) * (z > .072 ? 1 : 0)")
k.R("mul(.55 * G(y, 1.4662, .0011) * st(.0285, .024, X)","mul(.55 * G(y, lipS(X), .0011) * st(.0275, .0235, X)")
k.R("const neckW = (y, z)","/** 唇の上の縁・下の縁・合わせ目（曲げる前の高さ m。X は中心からの距離 m） */\nexport const lipU = (X) => 1.4785 - .0010 * G(X, 0, .0028) - .0118 * min(1, X / .0265) ** 2.1, lipL = (X) => 1.4572 + .0078 * min(1, X / .0265) ** 2.4, lipS = (X) => 1.4660 - .0014 * st(.010, .0265, X);\nconst neckW = (y, z)")
k.R("cover(min(.66, .54 * bw.n) * st(h * 1.2, h * .4, abs(y - d))","cover(min(.50, .42 * bw.n) * (.45 + .9 * K.nz[i + 5]) * st(h * 1.25, h * .1, abs(y - d))")
k.R("str = rn() < .07 ? 1.35 : 1, r = rn() + rn() - 1, v = r * h * .92 * str,","str = rn() < .16 ? 1.5 : 1, r = rn() + rn() + rn() - 1.5, v = r * h * .98 * str,")
k.R("up = mix(1.0, -.12, st(0, .36, t)) - r * mix(.25, .75, t)","up = mix(1.0, -.10, st(0, .42, t)) - r * mix(.2, .55, t) + (rn() - .5) * .55")
k.R(".00042 - .00006 * hd","(.00026 + .00016 * rn()) * (1 - .15 * hd)")
a=open('n2/site/js/kao.js',encoding='utf-8').read();i=a.index("  // 目の玉：瞼の影を上側に落とす");j=a.index("\n",a.index("  const E = K.eye",i))
k.R(a[i:j],"""  // 目の玉：瞳孔・虹彩・縁・白目を、視線の軸のまわりの輪で作り直す。上は瞼の影で落とす（口の中の部品は元のまま）
  const E = eyeOf(K, k), ne = E.p.length / 3, ep = new Float32Array(ne * 3), ec = new Float32Array(ne * 3), ea = new Float32Array(ne * 4); for (let i = 0; i < ne; i++) { const ball = i >= E.n0; W(E.p[i * 3], E.p[i * 3 + 1], E.p[i * 3 + 2], o, ball); ep.set(o, i * 3); const X = abs(E.p[i * 3]), y = E.p[i * 3 + 1], sd = (1 - .55 * st(1.5452, 1.5490, y)) * (1 - .35 * st(.010, .0145, abs(X - EYE[0]))) * (k.ew ?? .86); for (let d = 0; d < 3; d++) ec[i * 3 + d] = E.c[i * 3 + d] * sd; ea[i * 4 + 3] = E.a[i * 4 + 3]; }""")
k.R("/** 寄りの顔：骨格に、細かい面・皺・色を足す */","""/** 視線の向き（右・上・前の軸） */
export const EYR = .01125, gaze = (k) => { const a = k.gx / DEG, e = k.gy / DEG; return [[sin(a) * cos(e), sin(e), cos(a) * cos(e)], [cos(a), 0, -sin(a)], [-sin(a) * sin(e), cos(e), -cos(a) * sin(e)]]; };
/** 目の玉（曲げる前の座標）。[軸からの角度(度), 色] の輪を並べる。口の中の部品はそのまま引き継ぐ */
function eyeOf(K, k) {
  const E = K.eye, keep = [], map = new Int32Array(E.p.length / 3).fill(-1), ix = []; for (let i = 0; i < map.length; i++) if (E.a[i * 4 + 3] > .47) { map[i] = keep.length; keep.push(i); } for (let t = 0; t < E.ix.length; t += 3) if (map[E.ix[t]] >= 0 && map[E.ix[t + 1]] >= 0 && map[E.ix[t + 2]] >= 0) ix.push(map[E.ix[t]], map[E.ix[t + 1]], map[E.ix[t + 2]]);
  const n0 = keep.length, bn0 = E.a.findIndex((v, i) => i % 4 === 3 && v > .1 && v < .47) >> 2, S = 32, [r, g, b] = k.ir, q0 = Math.asin(k.iq / 1000 / k.es / EYR) * DEG, sc = [.60, .52, .45], rg = [[0, [.004, .003, .003]], [q0 * .36, [.004, .003, .003]], [q0 * .43, [r * .62, g * .55, b * .5]], [q0 * .60, [r, g, b]], [q0 * .80, [r * .85, g * .8, b * .75]], [q0 * .92, [r * .34, g * .30, b * .30]], [q0, [.020, .014, .012]], [q0 * 1.09, sc.map((v) => v * .80)], [q0 * 1.5, sc], [54, sc.map((v, d) => v * [.97, .88, .84][d])], [80, sc.map((v, d) => v * [.92, .62, .55][d])]];
  const N = n0 + 2 * (1 + (rg.length - 1) * S), pick = (a, w) => { const o = new Float32Array(N * w); keep.forEach((i, j) => { for (let d = 0; d < w; d++) o[j * w + d] = a[i * w + d]; }); return o; }, p = pick(E.p, 3), c = pick(E.c, 3), a = pick(E.a, 4), m4 = pick(E.m4, 3), bn = pick(E.bn, 3), [F, U, V] = gaze(k); let v = n0;
  for (const s of [-1, 1]) { const v0 = v; rg.forEach(([an, col], i) => { for (let j = 0; j < (i ? S : 1); j++, v++) { const t = j / S * TAU, q = an / DEG, cu = cos(t) * sin(q), cv = sin(t) * sin(q), cw = cos(q), f = i > 1 && i < 6 ? .72 + .56 * noise(j * 13 + 5 + i) : 1; for (let d = 0; d < 3; d++) { p[v * 3 + d] = [s * EYE[0], EYE[1], EYE[2]][d] + EYR * (F[d] * cw + U[d] * cu + V[d] * cv); c[v * 3 + d] = col[d] * f; bn[v * 3 + d] = E.bn[bn0 * 3 + d]; } a[v * 4 + 3] = E.a[bn0 * 4 + 3];
      if (i) { const j1 = (j + 1) % S, A = v0 + (i === 1 ? 0 : 1 + (i - 2) * S + j), B = v0 + (i === 1 ? 0 : 1 + (i - 2) * S + j1), C = v0 + 1 + (i - 1) * S + j, D = v0 + 1 + (i - 1) * S + j1; if (i > 1) ix.push(A, C, B, B, C, D); else ix.push(A, C, D); } } }); }
  return { p, c, a, m4, bn, ix, n0 }; }
/** 寄りの顔：骨格に、細かい面・皺・色を足す */""")
k.save()
