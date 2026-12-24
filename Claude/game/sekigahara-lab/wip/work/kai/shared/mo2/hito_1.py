# 重さと生々しさ：反動・体重移動・腰から先に動く順・衝撃・肩甲骨
import sys
p=sys.argv[1]; s=open(p,encoding='utf-8').read()
def r(a,b,n=1):
    global s
    assert s.count(a)==n,(s.count(a),a[:90]); s=s.replace(a,b)
r("function tidy(name, c) {","""/** ばねとダンパーで揺れるもの。acc は毎コマの加速度（m/s2 または 度/s2）、返すのは振れ。HZ 120、前から順に積分する */
const springy = (n, HZ, acc, hz, z) => { const w = 2 * PI * hz, o = new Float64Array(n + 1); let x = 0, v = 0; for (let i = 0; i <= n; i++) { for (let k = 0; k < 2; k++) { v += (acc(i) - 2 * z * w * v - w * w * x) / HZ / 2; x += v / HZ / 2; } o[i] = x; } return o; };
/** 重さ。武器を加速した反動、足を上げる前の体重移動、腰→胸→頭の順の遅れ、踏み込みと当たりの衝撃を、体の各部のばねに流す */
function omomi(name, c, D, n, ix, HZ, up, hits, gauss, loop) {
  const win = (i) => loop ? 1 : smooth(0, .22, i / HZ) * smooth(c.len, c.len - .22, i / HZ), W = new Float64Array(n + 1); for (let i = 0; i <= n; i++) W[i] = up[i] * win(i); const duet = /^d/.test(name), fine = /^(teppo|yumi|zS|u|v)/.test(name) ? .45 : 1;
  // 腰は先に、胸は少し先に動く（手と武器の時刻は変えない）
  for (const [k, d] of [['py', 5.5], ['pp', 4.5], ['pr', 4.5], ['cy', 2.5], ['cp', 2.0], ['cr', 2.0], ['hy', 6]]) { const g = Float64Array.from(D[k]); for (let i = 0; i <= n; i++) { const u = i + d * W[i], a = Math.floor(u), f = u - a; D[k][i] = g[ix(a)] * (1 - f) + g[ix(a + 1)] * f; } }
  // 反動：手元と切っ先の間の重さが加速された分だけ、体は逆へ押される
  const K = c.kata ? .30 : .45, P = ['x', 'y', 'z'].map((a, j) => { const g = new Float64Array(n + 1); for (let i = 0; i <= n; i++) g[i] = D['w' + a][i] + K * Q.rot(weaponQ(D.wd[i], D.we[i], 0, D.wt[i]), [0, 1, 0])[j]; return gauss((i) => g[i], .030); }), A = P.map((g) => { const a = new Float64Array(n + 1); for (let i = 0; i <= n; i++) a[i] = (g[ix(i + 1)] - 2 * g[i] + g[ix(i - 1)]) * HZ * HZ; return a; }), mr = .085 * fine;
  const yaw = (i) => (D.py[i] + D.cy[i]) * R, fz = (i) => A[0][i] * sin(yaw(i)) + A[2][i] * cos(yaw(i)), fx = (i) => A[0][i] * cos(yaw(i)) - A[2][i] * sin(yaw(i)), lim = (v, m) => m * Math.tanh(v / m);
  const sx = springy(n, HZ, (i) => -mr * A[0][i], 1.5, .55), sz = springy(n, HZ, (i) => -mr * A[2][i], 1.5, .55), sy = springy(n, HZ, (i) => -mr * A[1][i], 2.2, .5), tp = springy(n, HZ, (i) => -mr * fz(i) / .42 / R, 2.1, .42), tr = springy(n, HZ, (i) => mr * fx(i) / .55 / R, 2.1, .42);
  // 衝撃：当たった瞬間に手から胸、腰へ抜ける。受ける側は大きく
  const J = new Float64Array(n + 1), partner = name.endsWith('A') ? name.slice(0, -1) + 'B' : name.slice(0, -1) + 'A', push = (t, a, at = .010) => { for (let i = 0; i <= n; i++) J[i] += a * Math.exp(-(((i / HZ - t) / at) ** 2)); }; for (const h of hits) push(h, 1); if (duet) for (const h of HITS[partner] ?? []) if (!hits.some((q) => abs(q - h) < .05)) push(h + .012, 1.6);
  const jp = springy(n, HZ, (i) => -5200 * J[i], 2.6, .32), jh = springy(n, HZ, (i) => 5600 * J[Math.max(0, i - 4)], 3.3, .30), jz = springy(n, HZ, (i) => -13 * J[i], 1.7, .5);
  // 踏み込み：足が着いた速さの分だけ腰が沈み、上体がかぶさって戻る
  const E = new Float64Array(n + 1), LIFT = {}; for (const s of ['L', 'R']) { const X = D[s + 'x'], Y = D[s + 'y'], Z = D[s + 'z'], g = LIFT[s] = new Float64Array(n + 1); let air = 0; for (let i = 1; i <= n; i++) { const v = hypot(X[i] - X[i - 1], Z[i] - Z[i - 1]) * HZ; g[i] = max(smooth(.008, .03, Y[i]), smooth(.25, .7, v)); if (g[i] > .5) air = max(air, v); else if (air > 0) { E[i] += min(1, air / 2.2); air = 0; } } }
  const e2 = gauss((i) => E[i] * HZ, .016), ey = springy(n, HZ, (i) => -.42 * e2[i], 2.4, .42), ep = springy(n, HZ, (i) => 60 * e2[i], 2.2, .4);
  // 体重移動：足を上げる 0.07 秒前から、腰を残る足の上へ運び、浮いた側の骨盤を下げる
  const wl = gauss((i) => { const l = LIFT.L[i], q = LIFT.R[i]; return (q - l) * (1 - .8 * min(l, q)); }, .075), wa = gauss((i) => max(LIFT.L[i], LIFT.R[i]), .075);
  for (let i = 0; i <= n; i++) { const w = W[i]; if (w < 1e-3) continue; const j = ix(i + 8), a = wa[j], b = wl[j], dx = D.Lx[i] - D.Rx[i], dz = D.Lz[i] - D.Rz[i], l2 = dx * dx + dz * dz + .01, now = ((D.x[i] - D.Rx[i]) * dx + (D.z[i] - D.Rz[i]) * dz) / l2, go = max(-.5, min(.5, .5 + .36 * b - now)) * min(1, a * 1.2) * .42, gx = lim(go * dx, .06), gz = lim(go * dz, .05);
    D.x[i] += w * (lim(sx[i], .045) + gx); D.z[i] += w * (lim(sz[i], .05) + lim(jz[i], .03) + gz); D.y[i] += w * (lim(sy[i], .02) + lim(ey[i], .035)); D.pr[i] += w * 3.2 * b * a * fine; D.cr[i] += w * (-2.4 * b * a * fine + lim(tr[i], 6)); D.pp[i] += w * .35 * lim(tp[i], 8); D.cp[i] += w * (lim(tp[i], 8) + lim(jp[i], 8) + lim(ep[i], 5) * fine); D.hp[i] += w * (-.55 * lim(tp[i], 8) + lim(jh[i], 9) + .5 * lim(ep[i], 5)); D.hr[i] -= w * .5 * lim(tr[i], 6); }
}
function tidy(name, c) {""")
r("  // 脚が届く高さ：足りない分は","  if (!OFFW) omomi(name, c, D, n, ix, HZ, up, hits, gauss, loop);\n  // 脚が届く高さ：足りない分は")
r("const springy = (n, HZ","let OFFW = false; const springy = (n, HZ")
r("export const _lab = {","export const _lab = { off: (v) => { OFFW = v; },")
# 肩甲骨：腕を伸ばした方へ肩ごと出て、上げれば持ち上がる
r("const g = V.add(V.add(wp, V.mul(ax, gp)), p.gun","{ const h = V.add(V.mul(V.add(wp, V.mul(ax, gp)), 1 - f), V.mul(free, f)), v = Q.rot(iqc, V.sub(h, sh)), l = V.len(v) + 1e-4, k = smooth(.30, .56, l) * (horse ? .7 : 1); sh = V.add(sh, Q.rot(qc, [v[0] / l * .020 * k, .026 * k * smooth(-.35, .75, v[1] / l) + .010 * smooth(.2, .9, v[1] / l), v[2] / l * .034 * k])); }\n    const g = V.add(V.add(wp, V.mul(ax, gp)), p.gun")
r("const L = s > 0, u = L ? 3 : 6, sh = at(qc, ch, u, 1), f = L ? p.fl : p.fr, fr0 = 0; let free","const L = s > 0, u = L ? 3 : 6, f = L ? p.fl : p.fr; let sh = at(qc, ch, u, 1), free")
open(p,'w',encoding='utf-8',newline='\n').write(s)
s=open(p,encoding='utf-8').read()
# 二人組の当たりの秒（agents.js の BLOW と同じ）。[秒, 強さ, 受け手だけの強さ]
r("let OFFW = false;","const ATARI = { d0: [[1.12, .9], [2.92, .75], [4.86, .7, 1.5]], d1: [[.64, .9], [2.98, .7], [3.9, .7, 1.5]], d2: [[1.0, .7], [1.34, .5], [2.56, .7], [3.97, .8], [4.32, .7, 1.4]], d3: [[2.62, .8], [2.98, .6], [3.24, .7, 1.4]], d4: [[.68, .9]], d5: [[1.55, .8]], d6: [[1.27, .7, 1.2], [2.34, .5, 1.0], [3.10, .7, 1.4]], d7: [[1.17, .9], [1.90, .8, 1.5]], d8: [[1.04, .9], [1.70, .9], [2.12, .6], [3.02, .75], [3.90, .7, 1.5]] };\nlet OFFW = false;")
r("partner = name.endsWith('A') ? name.slice(0, -1) + 'B' : name.slice(0, -1) + 'A', push","push")
r("if (duet) for (const h of HITS[partner] ?? []) if (!hits.some((q) => abs(q - h) < .05)) push(h + .012, 1.6);","if (duet) for (const [t, a, b] of ATARI[name.slice(0, 2)] ?? []) push(t + (b && name[2] === 'B' ? .012 : 0), name[2] === 'B' ? b ?? a : a); if (name === 'yFlinch' || name === 'kFlinch') push(.05, 1.6);")
r("fr: .03, fl: .03, eo","fr: .045, fl: .045, eo")
open(p,'w',encoding='utf-8',newline='\n').write(s)
