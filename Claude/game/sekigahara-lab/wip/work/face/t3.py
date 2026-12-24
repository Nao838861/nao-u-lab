from ed2 import F
k=F()
k.R("const browPath = (k) => { const b = k.br,","""/** 眉の道筋：中心からの距離 X(m) → [0〜1, 高さ(m), 太さの半分(m)]。肖像から写した折れ線があればそれを通す */
const browPath = (k, s = 1) => { const b = k.br, C = k.bp?.[s < 0 ? 0 : 1];
  if (C) { const n = C.length, a = C[0][0] / 1000, w = C[n - 1][0] / 1000 - a, at = (i, j) => C[max(0, min(n - 1, i))][j]; return (X) => { const x = X * 1000; let i = 0; while (i < n - 2 && x > C[i + 1][0]) i++; const p = at(i, 0), q = at(i + 1, 0), u = (x - p) / (q - p), v = max(0, min(1, u)), f = (j) => { const g = q - p, m0 = i ? (at(i + 1, j) - at(i - 1, j)) / (q - at(i - 1, 0)) * g : at(i + 1, j) - at(i, j), m1 = i < n - 2 ? (at(i + 2, j) - at(i, j)) / (at(i + 2, 0) - p) * g : at(i + 1, j) - at(i, j), e = v * v * v; return (2 * e - 3 * v * v + 1) * at(i, j) + (e - 2 * v * v + v) * m0 + (3 * v * v - 2 * e) * at(i + 1, j) + (e - v * v) * m1 + (u - v) * (u > 1 ? m1 : m0) * .7; }; return [(X - a) / w, 1.5 + f(1) / 1000, max(.0004, f(2) / 1000), a, w]; }; }
  const""".replace("\n  const","\n  const")+" ")
k.R("const [t, d, h] = brow(X); if (t","const [t, d, h] = (x < 0 ? browL : brow)(X); if (t")
k.R("brow = browPath(k), sh","brow = browPath(k), browL = browPath(k, -1), sh")
a=k.t if hasattr(k,'t') else open('n2/site/js/kao.js',encoding='utf-8').read()
i=a.index("  { const b = k.br, P = browPath(k); for (const s of [-1, 1])");j=a.index("\n",i);old=a[i:j]
new="""  // 眉：眉頭は短くまばらで上を向き、外へ行くほど寝る。上の縁は下へ、下の縁は上へ流れて芯が濃くなる
  { const b = k.br; for (const s of [-1, 1]) { const P = browPath(k, s), q0 = P(.02), a = k.bp ? q0[3] : .0092, w = k.bp ? q0[4] : .041 * b.l, nn = Math.round(900 * b.n * (k.bp ? max(.75, min(1.35, q0[2] / .0036)) : 1)); for (let i = 0; i < nn; i++) {
    const t = rn() ** .94, X = a + w * t, [, y, h0] = P(X), h = h0 * (1 + .16 * sin(X * 2300 + s) + .10 * sin(X * 5100)), str = rn() < .07 ? 1.35 : 1, r = rn() + rn() - 1, v = r * h * .92 * str, hd = st(.20, 0, t); if (rn() < hd * .45) continue;
    const l = (.0052 + .0048 * rn()) * (1 - .30 * t) * (1 - .25 * hd), up = mix(1.25, -.16, st(0, .42, t)) - r * mix(.25, .75, t), e = X + l * mix(.40, .96, st(0, .38, t)), c = hue(b.g, rn()), li = 1 + .9 * hd * rn();
    L.push([arc(onF(s * X, y + v, .0003), onF(s * e, y + v + l * up * .50 + (P(e)[1] - y) * .92, .0010), .0006), .00036 - .00008 * hd, [c[0] * li, c[1] * li, c[2] * li], 0]); } } }"""
k.R(old,new)
k.save()
