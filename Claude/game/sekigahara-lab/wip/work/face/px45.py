# 45回目：眉の下地を、描いている毛の束の位置から作る
p='n2/site/js/kao.js';s=open(p,encoding='utf-8').read()
def r(a,b):
    global s
    assert s.count(a)==1,(s.count(a),a[:70]);s=s.replace(a,b)
r("if (t > -.06 && t < 1.04) cover(","if (!BU && t > -.06 && t < 1.04) cover(")
i=s.index("      { const [t, d, h] = (x < 0 ? browL : brow)(X);")
s=s[:i]+"      if (BU && y > 1.53) { let u = 0; const a = p[i * 3], b = p[i * 3 + 1], e = p[i * 3 + 2]; for (const v of BU) { const d2 = (a - v[0]) ** 2 + (b - v[1]) ** 2 + (e - v[2]) ** 2; if (d2 < 1.1e-5) u = max(u, v[3] * st(.0033, .0006, sqrt(d2))); } if (u > 0) cover(u * (.75 + .4 * K.nz[i + 5]), hE); } // 眉の下地：毛の束の位置から\n"+s[i:]
r("  const q = [0, 0, 0], mul = (a, t)","  const BU = k.fd?.some((g) => g.u) ? k.fd.filter((g) => g.u).flatMap((g) => { const o = [], m = g.f.length - 1, M = g.f[0].length - 1; for (let i = 0; i <= m * 2; i++) for (let j = 0; j <= 12; j++) { const a = min(m - 1, i >> 1), t = i / 2 - a, q = j / 12 * M, b = min(M - 1, floor(q)), w = q - b, e = [0, 1, 2].map((d) => mix(mix(g.f[a][b][d], g.f[a][b + 1][d], w), mix(g.f[a + 1][b][d], g.f[a + 1][b + 1][d], w), t)); o.push([...e, g.u * mix(g.d[a], g.d[a + 1], t) * st(-.12, .2, j / 12) * st(1.1, .75, j / 12)]); } return o; }) : null;\n  const q = [0, 0, 0], mul = (a, t)")
open(p,'w',encoding='utf-8',newline='\n').write(s)
f='fit/fude.mjs';t=open(f,encoding='utf-8').read()
if 'g.u' not in t: assert t.count("te: g.te };")==1;t=t.replace("te: g.te };","te: g.te }; if (g.u) q.u = g.u;");open(f,'w',encoding='utf-8',newline='\n').write(t)
s=open('ke44.py',encoding='utf-8').read();a=s.index("import json as _j")
add='''for g,u in zip([g for g in s if g['s']=='br'],(.86,.62,.30,.86)): g['u']=u
# 束の継ぎ目を埋める：眉頭の束を尾の束へ深く重ねる
br[0].update(d=[.75,1,1,1,1,1,.8],rt=.15,te=.6,f=br[0]['f'][:6]+[[[178,144],[203,137.5],[230,133]]])
br[1].update(rt=.12,te=.55,f=[[[146,135],[172,127.5],[200,126.5],[230,131]],[[150,139],[180,131.5],[208,130.5],[238,135]],[[156,142.5],[188,135.5],[214,134.5],[240,138.5]],[[164,145],[196,139.5],[218,138.5],[238,142]],[[176,146.5],[202,142.5],[220,142],[236,145]]])
'''
s=s[:a]+add+s[a:];open('ke45.py','w',encoding='utf-8',newline='\n').write(s)
