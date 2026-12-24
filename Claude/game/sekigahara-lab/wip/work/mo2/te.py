# 手：握りと空いた手の向きを連続にする／騎乗者も足軽と同じ解き方へ
import sys
p=sys.argv[1]; s=open(p,encoding='utf-8').read()
def r(a,b,n=1):
    global s
    assert s.count(a)==n,(s.count(a),a[:90]); s=s.replace(a,b)
# 1 空いた手の向き：前下へ出した腕からの最短の回転で運ぶ。前腕と基準が平行になる瞬間が無い
r("const elbow = (dl, s, eo, up = 0)","""const freeZ = (qc, iqc, y, s) => { const yl = Q.rot(iqc, y), y0 = [-ARM0[0] * s, -ARM0[1], -ARM0[2]], z0 = V.norm([-s * .40, .62, .68]), a = V.norm(V.sub(z0, V.mul(y0, V.dot(z0, y0)))); return Q.rot(qc, Q.rot(turn(y0, yl), a)); };
const elbow = (dl, s, eo, up = 0)""")
r("z = V.sub(gz, V.mul(y, V.dot(gz, y))); if (V.len(z) < .02) z = V.sub(fwdC, V.mul(y, V.dot(fwdC, y))); z = V.norm(z); if (G) {","z = V.sub(gz, V.mul(y, V.dot(gz, y))); if (V.len(z) < .02) z = V.sub(fwdC, V.mul(y, V.dot(fwdC, y))); z = V.norm(z); if (f > 0) { const zf = freeZ(qc, iqc, y, s), ag = V.sub(ax, V.mul(y, V.dot(ax, y))); z = V.norm(V.add(V.mul(ag, (1 - f) * (1 - f)), V.mul(zf, f))); } if (G) {")
# 2 騎乗者の腕も新しい解き方へ
i=s.index("  if (horse) {\n  for (const s of [1, -1]) { // 腕"); j=s.index("  for (const s of [1, -1]) { // 脚\n",i); k=s.index("  } else {\n  const iqc",j)
legs=s[j:k]
s=s[:i]+s[k+len("  } else {\n"):]
a=s.index("  for (const s of [1, -1]) { // 脚。膝の軸は"); b=s.index("  if (horse) { const h = horse, hq",a)
body=s[a:b]; assert body.rstrip().endswith("}\n  }"),repr(body[-30:])
body=body.rstrip()[:-1].rstrip()+"\n"
legs=legs.replace("const k = ik(hip, an, .395, .395, V.add(V.mul(pf, .7), V.mul(fw, .45 * max(0, Q.rot(qp, [0, 1, 0])[1]))), false);","const k = limb(hip, an, .395, .395, V.add(V.mul(pf, .7), V.mul(fw, .45 * max(0, Q.rot(qp, [0, 1, 0])[1]))), false, .012, .20);")
assert "limb(hip" in legs
s=s[:a]+"  if (horse) {\n"+legs+"  } else {\n"+body+"  }\n"+s[b:]
# 3 握りを時間でつなぐ
r("/** 握りの滑りを時間で均す。","""/** 手の向きを時間でつなぐ。握った手は武器から見た向き、空いた手は胸から見た向きを均す。前腕と柄が平行に近いコマは、向きが当てにならないので軽く扱う。
 *  掌の位置は変えずに手首だけを動かすので、柄からは離れない */
function easeHands(F, ps, dt, loop, kata, sg = .065) {
  const n = F.length, m = loop ? n - 1 : n, ix = (i) => loop ? ((i % m) + m) % m : max(0, min(n - 1, i)), r = Math.ceil(sg / dt * 3), cj = (q) => [-q[0], -q[1], -q[2], q[3]], wb = kata ? 16 : 15, wq = F.map((o) => o.slice(wb * 8, wb * 8 + 4)), qc = F.map((o) => o.slice(8, 12));
  for (const [u, L] of [[3, 1], [6, 0]]) { const h = F.map((o) => o.slice((u + 2) * 8, (u + 2) * 8 + 4)), f = ps.map((p) => L ? p.fl : p.fr), palm = F.map((o, i) => V.sub(o.slice((u + 2) * 8 + 4, (u + 2) * 8 + 7), V.mul(Q.rot(h[i], [0, 1, 0]), .075)));
    const conf = F.map((o, i) => { const a = Q.rot(o.slice((u + 1) * 8, (u + 1) * 8 + 4), [0, 1, 0]), d = abs(V.dot(a, Q.rot(wq[i], [0, 1, 0]))), sn = sqrt(max(0, 1 - d * d)); return .02 + smooth(.15, .6, sn); });
    const run = (ref, wt) => { const x = h.map((q, i) => Q.mul(cj(ref[i]), q)); for (let i = 1; i < n; i++) if (x[i].reduce((a, v, j) => a + v * x[i - 1][j], 0) < 0) x[i] = x[i].map((v) => -v); let y = x; for (let k = 0; k < 2; k++) y = y.map((_, i) => { const v = [0, 0, 0, 0]; for (let j = -r; j <= r; j++) { const c = ix(i + j), w = Math.exp(-((j * dt / sg) ** 2) / 2) * (k ? 1 : wt[c]), q = y[c], sgn = loop && q.reduce((a, b, t) => a + b * y[i][t], 0) < 0 ? -1 : 1; for (let t = 0; t < 4; t++) v[t] += q[t] * w * sgn; } const l = hypot(...v) || 1; return v.map((a) => a / l); }); return y.map((q, i) => Q.mul(ref[i], q)); };
    const a = run(wq, conf.map((c, i) => c * (1.02 - f[i]))), b = run(qc, f.map((v) => .02 + v)); F.forEach((o, i) => { const q = qlerp(a[i], b[i], smooth(.1, .9, f[i])), e = V.add(palm[i], V.mul(Q.rot(q, [0, 1, 0]), .075)); for (let j = 0; j < 4; j++) o[(u + 2) * 8 + j] = q[j]; for (let j = 0; j < 3; j++) o[(u + 2) * 8 + 4 + j] = e[j]; }); } }
/** 握りの滑りを時間で均す。""")
r("if (!c.horse) easeGrip(ps, c.len / (n - 1), !!c.phase); warm = c.horse ? null : {}; if (!c.horse) for (let i = 0; i < 3; i++) solve(ps[0], c.kata); for (const p of ps) F.push(c.horse ? solve(p[0], false, k, p[1]) : solve(p, c.kata, k)); if (!c.horse) warm = null; easeArms(",
  "const me = c.horse ? ps.map((p) => p[0]) : ps; easeGrip(me, c.len / (n - 1), !!c.phase); warm = {}; for (let i = 0; i < 3; i++) solve(me[0], c.kata, '', c.horse ? ps[0][1] : null); for (const p of ps) F.push(c.horse ? solve(p[0], false, k, p[1]) : solve(p, c.kata, k)); warm = null; easeHands(F, me, c.len / (n - 1), !!c.phase, c.kata); easeArms(")
r("kindOf(k, c.kata), /^(d2|d3B|d6A|d7)/.test(k));","kindOf(k, c.kata), /^(d2|d3B|d6A|d7)/.test(k)); if (c.horse) F.forEach((o, i) => reinEnd(o, ps[i][0], ps[i][1]));")
# 手綱の端は、均した後の手から求め直す
a=s.index("  if (horse) { const h = horse, hq"); b=s.index("// 手綱の端：ふだん",a); old=s[a:b]
s=s.replace(old,"  if (horse) { const h = horse; reinEnd(o, p, h); ")
r("export const stat = {};","""export const stat = {};
const reinEnd = (o, p, h) => { const hq = o.slice(40, 44), hp0 = V.add(o.slice(44, 47), Q.rot(hq, [0, -.055, .01])), rk = p.rein ?? 0, rp = rk ? V.add(V.mul(hp0, 1 - rk), V.mul(p.reinP, rk)) : hp0, rq = p.reinQ ?? Q.euler(h.yaw || 0, h.pitch, h.roll || 0), e = V.sub(rp, Q.rot(rq, REIN)); for (let j = 0; j < 4; j++) o[136 + j] = rq[j]; for (let j = 0; j < 3; j++) o[140 + j] = e[j]; };""")
open(p,'w',encoding='utf-8',newline='\n').write(s)
print(old[:80])
