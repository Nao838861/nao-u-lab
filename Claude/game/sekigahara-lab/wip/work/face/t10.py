from ed2 import F
k=F()
k.R("cl = .80 * exp(-((v / .0017) ** 2)) * st(.0290, .0262, X) * st(.066, .074, z)","cl = .80 * exp(-((v / .0017) ** 2)) * st(.0290, .0262, X) * st(.013, .021, X) * st(.066, .074, z)")
k.R("mul(.86 * st(.66, .90, lid), [1, 1, 1])","mul(.82 * st(.73, .94, lid), [1, 1, 1])")
k.save()
p='fit/fit2.mjs';s=open(p,encoding='utf-8').read()
a="R.push((c[1] + 6) * 1.6); return R; }";assert a in s
s=s.replace(a,"""R.push((c[1] + 6) * 1.6);
  // 顎の線は、肖像から見えない角度でも尖らない：下端に沿って並ぶ目印の動きの二階差を小さく保つ
  { const k = q.k, x = [0, -3.6 + k.kw + k.cw, -4.8 + k.kw * .7 + k.jaw * .4 + k.kx, -6 + k.jaw * .8 + k.kw * .2 + k.jx, -5.8 + k.jaw], y = [-4 - k.kl, -3.4 - k.kl * .9 + k.cy, -2.2 - k.kl * .6 + k.ky, -.8 - k.jh * .4 - k.kl * .2 + k.jy, -k.jh]; R.push((y[1] - y[0] - .4) * 2.2, (x[1] - x[2]) * .5); for (let i = 1; i < 4; i++) R.push((y[i - 1] - 2 * y[i] + y[i + 1]) * 1.0); for (let i = 2; i < 4; i++) R.push((x[i - 1] - 2 * x[i] + x[i + 1]) * .8); }
  return R; }""")
open(p,'w',encoding='utf-8').write(s)
