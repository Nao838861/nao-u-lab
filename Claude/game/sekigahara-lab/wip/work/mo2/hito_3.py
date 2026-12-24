# 構えの間も止まらない：腰の揺れ、足の踏み替え、切っ先の動き。打つ時は腰を落として前へ乗せる
import sys
p=sys.argv[1]; s=open(p,encoding='utf-8').read()
def r(a,b,n=1):
    global s
    assert s.count(a)==n,(s.count(a),a[:90]); s=s.replace(a,b)
r("function tidy(name, c) {","""/** 構えの息づかい。武器がほとんど動いていない間だけ、腰・上体・切っ先を揺らし、間があれば足を寄せて戻す。揺れは型の長さで割り切れる周期だけを使う */
function iki(name, c, D, n, HZ, up, gauss, loop) {
  if (/^(teppo|yumi|zS|u|v|nShot|dShot|dNob|nTend)/.test(name)) return; const T = n / HZ; let sd = 7; for (const ch of name) sd = (sd * 31 + ch.charCodeAt(0)) % 9973; const rnd = () => (sd = (sd * 7621 + 1) % 32768) / 32768;
  const K = c.kata ? .55 : .8, tip = [0, 1, 2].map((j) => gauss((i) => D['w' + 'xyz'[j]][i] + K * Q.rot(weaponQ(D.wd[i], D.we[i], 0, D.wt[i]), [0, 1, 0])[j], .04)), sp = new Float64Array(n + 1); for (let i = 1; i <= n; i++) sp[i] = hypot(...tip.map((g) => g[i] - g[i - 1])) * HZ + .8 * hypot(D.Lx[i] - D.Lx[i - 1], D.Lz[i] - D.Lz[i - 1], D.Rx[i] - D.Rx[i - 1], D.Rz[i] - D.Rz[i - 1]) * HZ; sp[0] = sp[1];
  const win = (i) => loop ? 1 : smooth(0, .3, i / HZ) * smooth(T, T - .3, i / HZ), raw = gauss((i) => sp[i], .05), st = gauss((i) => (1 - smooth(.35, 1.1, raw[i])) * smooth(.8, 1, up[i]), .07), W = new Float64Array(n + 1); for (let i = 0; i <= n; i++) W[i] = st[i] * win(i);
  const osc = (f, m = 2) => { const L = []; for (let k = 0; k < m; k++) L.push([max(1, Math.round(f * (1 + .7 * k) * T)), rnd(), 1 / (1 + .8 * k)]); return (i) => L.reduce((a, [q, h, g]) => a + g * sin(2 * PI * (q * i / n + h)), 0) / 1.3; };
  const ox = osc(.55), oz = osc(.75), oy = osc(1.25, 1), oq = osc(.6), oc = osc(.7), ow = osc(.9), od = osc(.65), oh = osc(.5), or = osc(.8);
  // 足の踏み替え：間が 1.0 秒以上あれば、後ろ足・前足の順に寄り、同じ順に戻る
  const sh = { L: [new Float64Array(n + 1), new Float64Array(n + 1)], R: [new Float64Array(n + 1), new Float64Array(n + 1)] }; let i0 = -1; for (let i = 0; i <= n + 1; i++) { const on = i <= n && W[i] > .75; if (on && i0 < 0) i0 = i; if (!on && i0 >= 0) { const a = i0 / HZ, L = (i - i0) / HZ; i0 = -1; if (L < 1.0) continue; const m = Math.floor((a + a + L) / 2 * HZ), back = D.Lz[m] > D.Rz[m] ? 'R' : 'L', front = back === 'R' ? 'L' : 'R', d = (.09 + .05 * rnd()) * (rnd() < .65 ? 1 : -1), e = .05 * (rnd() - .5), first = d > 0 ? back : front, second = d > 0 ? front : back, g = L / 4.6, mv = (s, t, u, v) => { const [X, Z] = sh[s]; for (let q = 0; q <= n; q++) { const k = smooth(t, t + .20, q / HZ); X[q] += u * k; Z[q] += v * k; } }; mv(first, a + .15 * g, e, d); mv(second, a + 1.05 * g, e, d); mv(second, a + 2.7 * g, -e, -d); mv(first, a + 3.6 * g, -e, -d); } }
  for (let i = 0; i <= n; i++) { const w = W[i], fx = (sh.L[0][i] + sh.R[0][i]) / 2, fz = (sh.L[1][i] + sh.R[1][i]) / 2; for (const s of ['L', 'R']) { D[s + 'x'][i] += sh[s][0][i]; D[s + 'z'][i] += sh[s][1][i]; } const dx = w * .032 * ox(i) + fx, dz = w * .030 * oz(i) + fz, dy = w * (.014 * oy(i) - .010);
    D.x[i] += dx; D.z[i] += dz; D.y[i] += dy; D.py[i] += w * 3.2 * oq(i); D.pr[i] += w * 1.4 * ox(i); D.cy[i] += w * -2.0 * oq(i); D.cp[i] += w * 1.8 * oc(i); D.cr[i] += w * (-1.0 * ox(i) + .9 * or(i)); D.hp[i] += w * 1.6 * oh(i); D.hy[i] += w * 2.2 * od(i);
    for (const [a, v] of [['x', dx * .75 + w * .010 * od(i)], ['y', dy * .8 + w * .014 * ow(i)], ['z', dz * .85 + w * .012 * oc(i)]]) { D['w' + a][i] += v; D['l' + a][i] += v; D['r' + a][i] += v; } D.we[i] += w * 3.2 * ow(i); D.wd[i] += w * 3.4 * od(i); }
}
/** 打ち込み：自分の武器が速いまま当たる時は、当たる少し前に腰を前へ落とし、体重を乗せる */
function nose(name, c, D, n, HZ, up, hits, gauss) {
  const K = c.kata ? .55 : 1.2, P = [0, 1, 2].map((j) => gauss((i) => D['w' + 'xyz'[j]][i] + K * Q.rot(weaponQ(D.wd[i], D.we[i], 0, D.wt[i]), [0, 1, 0])[j], .012)), L = [...hits, ...(/^d/.test(name) ? ATARI[name.slice(0, 2)] ?? [] : []).map((q) => q[0])]; for (const h of L) { const j = Math.round(h * HZ); let v = 0; for (let i = max(1, j - 12); i <= min(n, j); i++) v = max(v, hypot(...P.map((g) => g[i] - g[i - 1])) * HZ); const a = smooth(4, 11, v); if (a <= 0) continue; for (let i = 0; i <= n; i++) { const t = i / HZ - h, k = a * up[i] * smooth(-.24, -.03, t) * smooth(.42, .06, t), b = a * up[i] * smooth(-.50, -.30, t) * smooth(-.10, -.26, t); D.z[i] += .050 * k - .030 * b; D.y[i] += -.038 * k + .012 * b; D.cp[i] += 5 * k - 3 * b; D.hp[i] -= 2.5 * k; } }
}
function tidy(name, c) {""")
r("  for (const s of ['L', 'R']) { const X = D[s + 'x'], Y = D[s + 'y'], Z = D[s + 'z'], P = D[s + 'p'], fy","  if (!OFFW) { iki(name, c, D, n, HZ, up, gauss, loop); nose(name, c, D, n, HZ, up, hits, gauss); }\n  for (const s of ['L', 'R']) { const X = D[s + 'x'], Y = D[s + 'y'], Z = D[s + 'z'], P = D[s + 'p'], fy")
r("mr = .085 * fine;","mr = .115 * fine;")
r("lim(jp[i], 8)","lim(jp[i] * 1.35, 12)"); r("lim(jz[i], .03)","lim(jz[i] * 1.4, .045)")
open(p,'w',encoding='utf-8',newline='\n').write(s)
