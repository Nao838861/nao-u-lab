# 握り方の道筋を、クリップ全体で一度に解く（動的計画法）
import sys
p=sys.argv[1]; s=open(p,encoding='utf-8').read()
def r(a,b,n=1):
    global s
    assert s.count(a)==n,(s.count(a),a[:90]); s=s.replace(a,b)
r("function easeHands(","""/** 握った手が柄のまわりのどこから来るかを、クリップ全体で一度に決める。
 *  各コマで 5 度きざみの 72 通りについて手首の曲げを調べ、「曲げ」と「コマの間に回る量」の合計がいちばん小さい道筋を動的計画法で選ぶ */
const NGR = 72, gripPath = (F, u, wq, palm, f, dt, loop, kata, s) => {
  const n = F.length, m = loop ? n - 1 : n, tilt = kata ? 38 : 58, up = [0, 1, 0], pose = (i, al) => { const ax = Q.rot(wq[i], up), e1 = Q.rot(wq[i], [0, 0, 1]), e2 = V.cross(ax, e1), y0 = V.add(V.mul(e1, cos(al)), V.mul(e2, sin(al))), E = F[i].slice((u + 1) * 8 + 4, (u + 1) * 8 + 7), fa = V.norm(V.sub(E, V.add(palm[i], V.mul(y0, .06)))), h = Math.asin(max(-1, min(1, V.dot(fa, ax)))) / R, t = Math.sign(h) * soft(abs(h), tilt, 14) * R, y = V.add(V.mul(y0, cos(t)), V.mul(ax, sin(t))); return { y, z: V.sub(V.mul(ax, cos(t)), V.mul(y0, sin(t))), b: Math.acos(max(-1, min(1, V.dot(y, V.norm(V.sub(E, V.add(palm[i], V.mul(y, .075)))))))) / R }; };
  const st = 2 * PI / NGR, cost = []; for (let i = 0; i < m; i++) { const c = new Float64Array(NGR), g = .04 + (1 - f[i]) * (1 - f[i]); for (let a = 0; a < NGR; a++) { const b = pose(i, a * st).b; let v = (b / 55) ** 2 + (max(0, b - 70) / 14) ** 2; if (kata) { const d = Math.abs(((a * 5 - s * 142) % 360 + 540) % 360 - 180); v += .25 * (max(0, d - 34) / 60) ** 2; } c[a] = v * g * dt * 30; } cost.push(c); }
  const rep = loop ? 3 : 1, T = m * rep, W = max(2, min(9, Math.ceil(26 * dt * 30 / 5))), lam = .9 / (dt * 30), back = [], D = new Float64Array(NGR); let cur = Float64Array.from(cost[0]); for (let i = 1; i < T; i++) { const nx = new Float64Array(NGR), bk = new Int8Array(NGR); for (let a = 0; a < NGR; a++) { let best = 1e18, bd = 0; for (let d = -W; d <= W; d++) { const v = cur[(a + d + NGR) % NGR] + lam * (d * 5 / 22) ** 2; if (v < best) { best = v; bd = d; } } nx[a] = best + cost[i % m][a]; bk[a] = bd; } back.push(bk); cur = nx; }
  let a = cur.indexOf(Math.min(...cur)); const al = new Float64Array(T); let ac = a; al[T - 1] = ac; for (let i = T - 1; i > 0; i--) { const d = back[i - 1][a]; a = (a + d + NGR) % NGR; ac += d; al[i - 1] = ac; }
  const sg = .05, r = Math.ceil(sg * 3 / dt), out = []; for (let i = 0; i < n; i++) { const c = loop ? m + i : i; let v = 0, w = 0; for (let j = -r; j <= r; j++) { const k = Math.exp(-((j * dt / sg) ** 2) / 2); v += al[max(0, min(T - 1, c + j))] * k; w += k; } const P = pose(loop ? i % m : i, v / w * st), y = P.y, z = V.norm(V.sub(P.z, V.mul(y, V.dot(P.z, y)))); out.push(Q.basis(V.cross(y, z), y, z)); }
  for (let i = 1; i < n; i++) if (out[i].reduce((q, v, j) => q + v * out[i - 1][j], 0) < 0) out[i] = out[i].map((v) => -v); return out; };
function easeHands(""")
r("const a = run(wq, conf.map((c, i) => c * (1.02 - f[i]))), b =","const a = gun ? run(wq, conf.map((c, i) => c * (1.02 - f[i]))) : gripPath(F, u, wq, palm, f, dt, loop, kata, L ? 1 : -1), b =")
r("const q = bendTo(qlerp(a[i], b[i], smooth(.1, .9, f[i])), Q.rot(o.slice((u + 1) * 8, (u + 1) * 8 + 4), [0, 1, 0]), Q.rot(wq[i], [0, 1, 0]), f[i], gun ? 95 : 72), e =","const q = qlerp(a[i], b[i], smooth(.1, .9, f[i])), e =")
i=s.index("const bendTo ="); j=s.index("/** 握った手が柄のまわりの",i); s=s[:i]+s[j:]
open(p,'w',encoding='utf-8',newline='\n').write(s)
