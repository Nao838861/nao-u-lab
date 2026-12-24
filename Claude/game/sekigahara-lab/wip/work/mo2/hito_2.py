# 歩き・走り：腰の上下と左右の加速度で、上体・頭・武器が遅れて揺れる（周期の動きなので、定常の振れをフーリエ級数で直接求める）
import sys
p=sys.argv[1]; s=open(p,encoding='utf-8').read()
def r(a,b,n=1):
    global s
    assert s.count(a)==n,(s.count(a),a[:90]); s=s.replace(a,b)
r("let OFFW = false;","""/** 周期 T 秒の動き y（m）に付いた重りの、ばね hz・減衰 z での遅れ（m） */
const okure = (y, T, hz, z) => { const N = y.length, w0 = 2 * PI * hz, C = []; for (let k = 1; k <= 6; k++) { let c = 0, s = 0; y.forEach((v, n) => { c += v * cos(2 * PI * k * n / N) * 2 / N; s += v * sin(2 * PI * k * n / N) * 2 / N; }); const w = 2 * PI * k / T, a = w0 * w0 - w * w, b = 2 * z * w0 * w, g = w * w / (a * a + b * b); C.push([k, g * (c * a - s * b), g * (s * a + c * b)]); } return (i) => C.reduce((q, [k, c, s]) => q + c * cos(2 * PI * k * i / N) + s * sin(2 * PI * k * i / N), 0); };
/** 歩様の1周期ぶんの姿勢に、上体・頭・武器の遅れを足す */
function yure(ps, T) { const m = ps.length - 1, Y = ps.slice(0, m).map((p) => p.y), X = ps.slice(0, m).map((p) => p.x), b = okure(Y, T, 1.9, .45), h = okure(Y, T, 3.0, .4), w = okure(Y, T, 1.5, .35), bx = okure(X, T, 1.3, .5); for (let i = 0; i <= m; i++) { const p = ps[i], q = i % m, hd = 1 - (p.fr ?? 0); p.cp -= b(q) / 1.0 / R; p.cr += .8 * bx(q) / 1.0 / R; p.hp += .55 * b(q) / R - .25 * h(q) / .5 / R; p.hr -= .5 * bx(q) / R; p.wy += .30 * w(q) * hd; p.we += .55 * w(q) / 1.5 / R * hd; p.wd += .5 * bx(q) / 1.5 / R * hd; } }
let OFFW = false;""")
r("ngKey = k + '/0'; if (!c.phase","ngKey = k + '/0'; if (!c.phase")
r("if (/^(teppo|zS)/.test(k)) for (const p of ps) p.gun = 1;","if (/^(teppo|zS)/.test(k)) for (const p of ps) p.gun = 1; if (c.phase && !c.horse && !OFFW) yure(ps, c.len);")
open(p,'w',encoding='utf-8',newline='\n').write(s)
