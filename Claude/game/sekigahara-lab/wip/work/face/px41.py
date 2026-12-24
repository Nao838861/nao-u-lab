# 41回目：眼窩の内張りを奥へ、白目に上まぶたと目尻の陰、輪を細かく
p='n2/site/js/kao.js';s=open(p,encoding='utf-8').read()
def r(a,b):
    global s
    assert s.count(a)==1,(s.count(a),a[:70]);s=s.replace(a,b)
r("sq, o); p0.set(o, i * 3); }\n  return { k, K, W, dist, p0,","sq, o); p0.set(o, i * 3); if (k.ue && K.S.inn[i] > .5 && K.p[i * 3 + 1] > 1.52 && K.p[i * 3 + 1] < 1.57) p0[i * 3 + 2] -= k.ue / 1000; } // ue：眼窩の内張りが目尻から出ないように下げる\n  return { k, K, W, dist, p0,") if 0 else None
r("p0.set(o, i * 3); }\n  return { k, K, W, dist, p0,","p0.set(o, i * 3); if (k.ue && K.inn[i] > .5 && K.p[i * 3 + 1] > 1.52 && K.p[i * 3 + 1] < 1.57) for (let d = 0; d < 3; d++) p0[i * 3 + d] += [0, .001, -.012][d] * k.ue; } // ue：眼窩の内張りが目尻の皮膚から出ないように奥へ\n  return { k, K, W, dist, p0,")
r("[q0 * 1.5, sc], [54,","...(k.oc ? [[q0 * 1.25, sc], [q0 * 1.5, sc], [47, sc], [50.5, sc]] : [[q0 * 1.5, sc]]), [54,")
r("* (k.ew ?? .66); for (let d = 0; d < 3; d++) ec[i * 3 + d] = E.c[i * 3 + d] * sd;","* (k.ew ?? .66), oc = k.oc && i >= E.n0 ? shade(X0(i)) : null; for (let d = 0; d < 3; d++) ec[i * 3 + d] = E.c[i * 3 + d] * sd * (oc ? oc[d] : 1);")
r("  const E = eyeOf(K, k), ne =","""  // 目の玉の陰：まぶたの縁からの距離で、上の縁の下と目頭・目尻を暗く赤みへ寄せる  oc: [縁の暗さ, 上の幅 mm, 隅の幅 mm]
  const RB = k.oc ? [-1, 1].map((s) => { const C = W(s * EYE[0], EYE[1], EYE[2], [0, 0, 0], true).slice(), R1 = EYR * k.es, v = []; for (let i = 0; i < p0.length; i += 3) { if (K.inn[i / 3] > .5) continue; const d = [p0[i] - C[0], p0[i + 1] - C[1], p0[i + 2] - C[2]], l = hypot(...d); if (l > R1 - .001 && l < R1 + .0042 && d[2] > 0) v.push(d.map((e) => e / l)); } return { C, R1, v }; }) : null, XB = [0, 0, 0];
  const X0 = (i) => XB, shade = (q) => { const B = RB[q[0] > 0 ? 1 : 0], d = [0, 1, 2].map((e) => (q[e] - B.C[e]) / B.R1), [lo, wu, wc] = k.oc; if (d[2] < .1) return [lo, lo * .7, lo * .6]; let u = 99, a = 99; for (const v of B.v) { const dy = v[1] - d[1], dx = abs(v[0] - d[0]) + abs(v[2] - d[2]) * .5, r = hypot(dx, dy); if (r < a) a = r; if (dy > dx * .8 && r < u) u = r; } u *= B.R1 * 1000; a *= B.R1 * 1000; const f = mix(lo, 1, st(.2, wu, u)), g = mix(.45, 1, st(0, wc, a)); return [f * g, f * g * mix(.80, 1, g), f * g * mix(.66, 1, g)]; };
  const E = eyeOf(K, k), ne =""")
r("    ep.set(o, i * 3); const X = abs(","    ep.set(o, i * 3); XB[0] = o[0]; XB[1] = o[1]; XB[2] = o[2]; const X = abs(")
s=s.replace("(X0(i))","(XB)").replace("const X0 = (i) => XB, shade =","const shade =")
import re
a=s.index("\n  sakon: {");b=s.index("\n",a+1);l=s[a:b]
l=l.replace("ir: [.055, .024, .010], sw: [.50, .36, .22]","ir: [.115, .040, .009], sw: [.56, .30, .135], ue: .5, oc: [.22, 2.2, 1.6]");s=s[:a]+l+s[b:]
open(p,'w',encoding='utf-8',newline='\n').write(s)
