import sys
p=sys.argv[1]; s=open(p,encoding='utf-8').read()
def r(a,b,n=1):
    global s
    assert s.count(a)==n,(s.count(a),a[:90]); s=s.replace(a,b)
# 伸び切った腕では肘の向きが測れないので、直前の角度を持ち越す
r("f += 2 * PI * Math.round((last - f) / (2 * PI)); last = f; return { f, ref, b, w: .002 + x.h };","f += 2 * PI * Math.round((last - f) / (2 * PI)); if (i) f = last + (f - last) * smooth(.004, .05, x.h); last = f; return { f, ref, b, w: .002 + x.h };")
r("const al = X.map((x) => { ref = Q.rot(turn(pd, x.d), ref);","const al = X.map((x, i) => { ref = Q.rot(turn(pd, x.d), ref);")
# 柄を避けた後にもう一度均す
r("al[i].v += v / W; }); place(); } }\n","al[i].v += v / W; }); place(); }\n      { const g2 = Math.ceil(.05 / dt * 3), o = al.map((_, i) => { let v = 0, W = 0; for (let j = -g2; j <= g2; j++) { const y = al[ix(i + j)], w = Math.exp(-((j * dt / .05) ** 2) / 2) * y.w; v += y.v * w; W += w; } return v / W; }); o.forEach((v, i) => { al[i].v = v; }); place(); } }\n")
# 槍・弓・荷の柄まわりの回り：真上を通る瞬間に180度跳ぶので、最短の回転で運んだ向きから測って均す
r("/** 手の向きを時間でつなぐ。","""function easeShaft(F, dt, sg = .06) {
  const at = (o) => o.slice(120, 124), r = Math.ceil(sg / dt * 3), n = F.length; let T = at(F[0]), last = 0; const X = F.map((o) => { const q = at(o), a0 = Q.rot(T, [0, 1, 0]), a1 = Q.rot(q, [0, 1, 0]); T = Q.mul(turn(a0, a1), T); const l = hypot(...T); T = T.map((v) => v / l); const d = Q.mul([-T[0], -T[1], -T[2], T[3]], q); let f = 2 * Math.atan2(d[1], d[3]); f += 2 * PI * Math.round((last - f) / (2 * PI)); last = f; return { T, f }; });
  F.forEach((o, i) => { let v = 0, W = 0; for (let j = -r; j <= r; j++) { const w = Math.exp(-((j * dt / sg) ** 2) / 2); v += X[max(0, min(n - 1, i + j))].f * w; W += w; } const q = Q.mul(X[i].T, Q.ax(0, 1, 0, v / W / R)); for (let j = 0; j < 4; j++) o[120 + j] = q[j]; }); }
/** 手の向きを時間でつなぐ。""")
r("warm = null; easeHands(","warm = null; if (!c.phase && !c.kata && !/^(teppo|zS)/.test(k) && !/Shot$/.test(k)) easeShaft(F, c.len / (n - 1)); easeHands(")
open(p,'w',encoding='utf-8',newline='\n').write(s)
