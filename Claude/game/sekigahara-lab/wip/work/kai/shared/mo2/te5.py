# 手首の可動域：曲げが約78度を超える分は、まず柄のまわりに手を回し、足りなければ手を起こす。掌の位置は変えない
import sys
p=sys.argv[1]; s=open(p,encoding='utf-8').read()
def r(a,b,n=1):
    global s
    assert s.count(a)==n,(s.count(a),a[:90]); s=s.replace(a,b)
r("function easeHands(","""const bendTo = (q, fa, ax, f, lim) => { const up = [0, 1, 0], y = Q.rot(q, up), ang = (a) => Math.acos(max(-1, min(1, V.dot(a, fa)))) / R, b0 = ang(y), b1 = soft(b0, lim, 24); if (b0 - b1 < .05) return q; const pr = (v) => V.sub(v, V.mul(ax, V.dot(v, ax))), a = pr(y), b = pr(fa), full = Math.atan2(V.dot(ax, V.cross(a, b)), V.dot(a, b)) / R * smooth(.05, .3, min(V.len(a), V.len(b)));
  let lo = 0, hi = 1, g = q; const rotA = (k) => Q.mul(Q.ax(ax[0], ax[1], ax[2], full * k), q); if (ang(Q.rot(rotA(1), up)) > b1) lo = 1; else for (let i = 0; i < 12; i++) { const m = (lo + hi) / 2; if (ang(Q.rot(rotA(m), up)) > b1) lo = m; else hi = m; } g = rotA(lo);
  const yy = Q.rot(g, up), e = ang(yy) - b1; if (e > .05) { const n = V.cross(yy, fa), l = V.len(n); if (l > 1e-3) g = Q.mul(Q.ax(n[0] / l, n[1] / l, n[2] / l, e), g); } return g; };
function easeHands(""")
r("const q = qlerp(a[i], b[i], smooth(.1, .9, f[i])), e = V.add(palm[i],","const q = bendTo(qlerp(a[i], b[i], smooth(.1, .9, f[i])), Q.rot(o.slice((u + 1) * 8, (u + 1) * 8 + 4), [0, 1, 0]), Q.rot(wq[i], [0, 1, 0]), f[i], gun ? 95 : 72), e = V.add(palm[i],")
r("function easeHands(F, ps, dt, loop, kata, sg = .065) {","function easeHands(F, ps, dt, loop, kata, sg = .065) {\n  const gun = ps[0].gun;")
# 肘を直した後の前腕でもう一度。均しの後なので小さい直しだけになる
r("for (const o of F) { if (prev)","if (!c.horse) { easeHands(F, me, c.len / (n - 1), !!c.phase, c.kata, .03); easeArms(F, c.len / (n - 1), !!c.phase, kindOf(k, c.kata), /^(d2|d3B|d6A|d7)/.test(k)); } for (const o of F) { if (prev)")
open(p,'w',encoding='utf-8',newline='\n').write(s)
