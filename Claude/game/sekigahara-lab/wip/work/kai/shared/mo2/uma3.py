# 揺れの伝わり：体の上下と前後の加速度で、首・頭・尾・乗り手の上体・槍が、それぞれのばねで遅れて揺れる
import sys
p=sys.argv[1]; s=open(p,encoding='utf-8').read()
def r(a,b,n=1):
    global s
    assert s.count(a)==n,(s.count(a),a[:90]); s=s.replace(a,b)
r("load = [1.14, 1.14, .86, .86];","load = [1.17, 1.12, .87, .85];")
r("function horseGait(ph, mode) {","""/** 揺れの応答。周期の動き x の加速度で揺さぶられる、固さ hz・減衰 z のばねの定常の振れ（度）。len は回る中心から重心まで（m） */
const SWAY = {}; const sway = (mode, key, x, hz, z, len) => { const id = mode + key; if (!SWAY[id]) { const N = 96, M = 5, w0 = 2 * PI * hz, y = Array.from({ length: N }, (_, n) => x(n / N)), C = []; for (let k = 1; k <= M; k++) { let c = 0, s = 0; y.forEach((v, n) => { c += v * cos(2 * PI * k * n / N) * 2 / N; s += v * sin(2 * PI * k * n / N) * 2 / N; }); const w = 2 * PI * k / TH[mode], a = w0 * w0 - w * w, b = 2 * z * w0 * w, g = -w * w / (a * a + b * b) / len / R; C.push([k, g * (c * a - s * b), g * (s * a + c * b)]); } SWAY[id] = (ph) => C.reduce((q, [k, c, s]) => q + c * cos(2 * PI * k * ph) + s * sin(2 * PI * k * ph), 0); } return SWAY[id]; };
function horseGait(ph, mode) {""")
r("return { y, pitch, roll: fast","""// 体が上へ押されると首は置いていかれて下がり、頭はさらに遅れる。尾は付け根のばねで上下に波打つ
  const nk = sway(mode, 'nk', BD.y, 3.0, .45, .60)(ph) - sway(mode, 'np', (q) => BD.pit(q) * R * .8, 3.0, .45, .80)(ph), hd = sway(mode, 'hd', BD.y, 4.2, .4, 1.1)(ph - .03), tl = sway(mode, 'tl', BD.y, 1.5, .3, .42)(ph - .06);
  const sw = { b: sway(mode, 'rb', BD.y, 1.5, .4, 1.15)(ph), h: sway(mode, 'rb', BD.y, 1.5, .4, 1.15)(ph - .05), w: sway(mode, 'rw', BD.y, 1.25, .3, 1.7)(ph) };
  return { sw, y, pitch, roll: fast""")
r("-lag(.07) * (fast ? 1.25 : .9)),","-lag(.07) * (fast ? 1.45 : .9) + nk),")
r("lag(.12) * (fast ? .8 : .5)), tail:","lag(.12) * (fast ? .8 : .5) + hd), tail:")
r("tp: G.tp + 5 * S1(ph - .1), feet,","tp: G.tp + tl, feet,")
r("cp: 4 + h.c }), h]; } };","cp: 4 + h.c + h.sw.b, hp: -.7 * h.sw.h, we: 78 + h.sw.w }), h]; } };")
r("cp: 9 - 80 * post, hp: 2, z: -.08, we: 74,","cp: 9 - 80 * post + h.sw.b, hp: 2 + 50 * post - .7 * h.sw.h, z: -.08, we: 74 + h.sw.w,")
r("cp: 13 + 6 * h.rock, hp: -3 * h.rock,","cp: 13 + 6 * h.rock + h.sw.b, hp: -3 * h.rock - .7 * h.sw.h,")
r("we: 52 + 5 * h.c,","we: 52 + 3 * h.c + h.sw.w,")
r("cp: 18 + 6 * h.rock, hp: -6 - 3 * h.rock,","cp: 18 + 6 * h.rock + h.sw.b, hp: -6 - 3 * h.rock - .7 * h.sw.h,")
r("we: 11 + 3 * h.c,","we: 11 + 2 * h.c + h.sw.w,")
# 接地と離地の角を1コマ分だけ丸める（蹄の位置で数mm）
r("const me = c.horse ? ps.map((p) => p[0]) : ps;","if (c.horse && c.phase) { const m = n - 1, G = ps.map((p) => p[1]), sm = (g) => { const v = G.slice(0, m).map(g); return (i) => (v[(i + m - 1) % m] + 2 * v[i % m] + v[(i + 1) % m]) / 4; }, S = []; for (let l = 0; l < 4; l++) for (let j = 0; j < 3; j++) { S.push([sm((h) => h.feet[l][j]), 'feet', l, j]); if (j < 2) S.push([sm((h) => h.base[l][j]), 'base', l, j]); } for (let i = 0; i < n; i++) for (const [f, k, l, j] of S) G[i][k][l][j] = f(i); }\n    const me = c.horse ? ps.map((p) => p[0]) : ps;")
open(p,'w',encoding='utf-8',newline='\n').write(s)
