import sys
p=sys.argv[1]; s=open(p,encoding='utf-8').read()
def cut(a,b,new):
    global s
    i=s.index(a); j=s.index(b,i); s=s[:i]+new+s[j:]
# 前後の揺れは切らずに、大きさで合わせる
cut("  return (BODY[mode] = {","/** 蹄：","""  const y = twice(F.map((v) => (v / mean - 1) * 9.81)), p0 = twice(Mo.map((v) => -(v - mm) / mean * 9.81 / (.62 * .62) / R)); let pk = 0, py = 0; for (let n = 0; n < N; n++) { pk = max(pk, abs(p0(n / N))); py = max(py, abs(y(n / N))); }
  const g = min(1, HG[mode].pit / pk); return (BODY[mode] = { y, pit: (ph) => p0(ph) * g, py, pk }); };
""")
cut("/** 蹄：","// 蹄の傾き。","""/** 脚の振り出し。蹄の位置でなく、付け根から見た脚の角度と長さで決める。離地と着地の瞬間は、接地の間の角度・長さとその変わる速さにそのままつなぐ。
 *  脚は縮みながら前へ振られ（畳むほど軽く速く振れる）、伸びて行き過ぎてから、地面の速さで迎えに戻って着く */
const FOLD = { walk: [.17, .11], trot: [.31, .21], cant: [.36, .23], run: [.41, .25] }, KD = { walk: 3.5, trot: 4, cant: 5, run: 5.5 };
const swingLeg = (u, x0, v0, x1, v1, k) => { const e = u * u * u * (u * (6 * u - 15) + 10), w = 1 - u; return x0 + (x1 - x0) * e + v0 * u * w ** k - v1 * w * u ** k; };
""")
a=s.index("  const feet = G.off.map((o, i) => { let f = ph - o; f -= Math.floor(f); const hind = i > 1, fw"); b=s.index("  const c = BD.y(ph) /",a)
s=s[:a]+"""  const AT = [[1.10, .60], [1.10, .60], [1.12, -.70], [1.12, -.70]], y0 = (q) => G.y + BD.y(q), pt = (q) => BD.pit(q) * (fast ? 1 : .8), bk = { walk: .025, trot: .04, cant: .075, run: .095 }[mode];
  const feet = G.off.map((o, i) => { let f = ph - o; f -= Math.floor(f); const hind = i > 1, fw = G.fw * (hind ? 1.5 : .8), HF_ = hoof(hind, fast, G.duty), D = 1 - G.duty, rz = hind ? -.75 : .60, bs = bk * (hind ? .7 : 1);
    const bAt = (f) => f < G.duty ? bs * sin(PI * (.5 - f / G.duty)) : -bs * cos(PI * (f - G.duty) / D);
    const root = (f) => { const q = o + f, [ay, az] = AT[i], h = pt(q) * R, dy = ay - 1.2, dz = az + .1 + bAt(f); return [1.2 + y0(q) + dy * cos(h) - dz * sin(h), -.1 + dz * cos(h) + dy * sin(h)]; };
    const st = (f) => { const a = max(0, HF_(f)) * R, [ry, rzz] = root(f), y = .14 + .115 * sin(a), z = rz + tr * (.5 - f / G.duty) + fw + .055 * (1 - cos(a)); return [Math.atan2(z - rzz, ry - y), hypot(z - rzz, ry - y)]; };
    const pit = HF_(f); base.push(bAt(f)); let y, z;
    if (f <= G.duty) { const [A, L] = st(f), [ry, rzz] = root(f); y = ry - L * cos(A); z = rzz + L * sin(A); }
    else { const u = (f - G.duty) / D, e = .004, P = st(G.duty), P1 = st(G.duty - e), N = st(0), N1 = st(e), k = KD[mode], full = hind ? 1.01 : .96, a0 = min(P[1], full), A = swingLeg(u, P[0], (P[0] - P1[0]) / e * D, N[0], (N1[0] - N[0]) / e * D, k), pk = .44, m1 = 1.7, m2 = m1 * (1 - pk) / pk, B = u ** m1 * (1 - u) ** m2 / (pk ** m1 * (1 - pk) ** m2), L = swingLeg(u, a0, (P[1] - P1[1]) / e * D * .5, min(N[1], full), (N1[1] - N[1]) / e * D * .5, k) - FOLD[mode][hind ? 1 : 0] * full * B, [ry, rzz] = root(f); y = ry - L * cos(A); z = rzz + L * sin(A); }
    return [z - rz, y - .14, pit]; });
"""+s[b:]
s=s.replace("pitch = max(-9, min(9, BD.pit(ph))) * (fast ? 1 : .8)","pitch = BD.pit(ph) * (fast ? 1 : .8)").replace("lag = (d) => max(-9, min(9, BD.pit(ph - d)))","lag = (d) => BD.pit(ph - d)")
s=s.replace("export const _lab = { solve,","export const _lab = { horseGait, bodyOf, solve,")
open(p,'w',encoding='utf-8',newline='\n').write(s)
s=open(p,encoding='utf-8').read()
a="run: { off: [.40, .53, 0, .11], duty: .235"; assert a in s; s=s.replace(a,"run: { off: [.40, .53, 0, .11], duty: .215")
a="cant: { off: [.30, .56, .0, .30], duty: .33"; assert a in s; s=s.replace(a,"cant: { off: [.30, .56, .0, .30], duty: .31")
open(p,'w',encoding='utf-8',newline='\n').write(s)
# 支える脚は伸ばしたまま、胴のほうが肩甲骨・骨盤の間で上下する
s=open(p,encoding='utf-8').read()
def r(a,b,n=1):
    global s
    assert s.count(a)==n,(s.count(a),a[:80]); s=s.replace(a,b)
r("const root = (f) => { const q = o + f,","const raw = (f) => { const q = o + f,")
r("    const st = (f) => { const a = max(0, HF_(f)) * R, [ry, rzz] = root(f), y = .14 + .115 * sin(a), z = rz + tr * (.5 - f / G.duty) + fw + .055 * (1 - cos(a));","""    const hf = (f) => { const a = max(0, HF_(f)) * R; return [.14 + .115 * sin(a), rz + tr * (.5 - f / G.duty) + fw + .055 * (1 - cos(a))]; };
    const LS = (f) => (hind ? .985 : .950) - (hind ? .035 : .012) * sin(PI * max(0, min(1, f / G.duty))), sag = (f) => { const [y, z] = hf(f), [ry, rzz] = raw(f), h = LS(f), x = y + sqrt(max(.09, h * h - (z - rzz) ** 2)) - ry; return .115 * Math.tanh(x / .115); };
    const dyAt = (f) => { if (f <= G.duty) return sag(f); const e = .004, D1 = 1 - G.duty; return swingLeg((f - G.duty) / D1, sag(G.duty), (sag(G.duty) - sag(G.duty - e)) / e * D1 * .6, sag(0), (sag(e) - sag(0)) / e * D1 * .6, 5); };
    const root = (f) => { const v = raw(f); return [v[0] + dyAt(f), v[1]]; };
    const st = (f) => { const [y, z] = hf(f), [ry, rzz] = root(f);""")
r("base.push(bAt(f)); let y, z;","base.push([bAt(f), dyAt(f)]); if (LOGD) LOGD.push([mode, i, f, dyAt(f)]); let y, z;")
r("const FOLD = {","let LOGD = null; const FOLD = {")
r("V.add(of(b), Q.rot(bq, [0, 0, h.base?.[i] ?? 0]))","V.add(V.add(of(b), Q.rot(bq, [0, 0, h.base?.[i]?.[0] ?? 0])), [0, h.base?.[i]?.[1] ?? 0, 0])")
r("export const _lab = { horseGait,","export const _lab = { logd: (x) => { LOGD = x; }, horseGait,")
open(p,'w',encoding='utf-8',newline='\n').write(s)
s=open(p,encoding='utf-8').read()
r("y: -.075, amp: .070","y: -.035, amp: .070"); r("y: -.045, amp: .062","y: -.015, amp: .062"); r("y: -.035, amp: .048","y: -.022, amp: .048")
# 蹄の返りは、接地の終わりの1/4だけに
r("u < .58 ? 0 : L[0] * smooth(.58, 1.06, u)","u < .66 ? 0 : L[0] * .8 * smooth(.66, 1.10, u)")
open(p,'w',encoding='utf-8',newline='\n').write(s)
