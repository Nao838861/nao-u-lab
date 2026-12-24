from ed2 import F
import re
k=F()
# 幅
k.R("[.0660, 1.5760, .034, [-3.0 + k.tem, 0, 0]], [.0700, 1.6050, .010, [-.5 + k.tem * .5, 0, 0]]","[.0660, 1.5760, .034, [-5.0 + k.tem, 0, 0]], [.0700, 1.6050, .010, [-2.6 + k.tem * .5, 0, 0]]")
k.R("[-2.0 + k.zy, 0, k.zf * .5]","[-3.4 + k.zy, 0, k.zf * .5]").R("[-2.2 + k.zy * .8, 0, 0]","[-3.6 + k.zy * .8, 0, 0]").R("[-2.6 + k.zy * .6, 0, 0]], [.0720, 1.5900, -.045, [0, 0, 0]]","[-3.8 + k.zy * .6, 0, 0]], [.0720, 1.5900, -.045, [-1.5, 0, 0]]")
# 毛の色・肌の色
k.R("a = .0075 + .022 * r * r;","a = .011 + .040 * r * r;").R("base = [.318, .188, .122]","base = [.300, .172, .106]").R("v = .97 + .06 * noise(i)","v = .985 + .03 * noise(i)")
k.R("hs.map((a) => a * 1.1)","hs.map((a) => a * .75)")
# 唇
k.R("lip = st(1.4560, 1.4585, y) * st(1.4805, 1.4775, y) * st(.0265, .0235, X)","lip = st(1.4555, 1.4590, y) * st(1.4800, 1.4745, y) * st(.0265, .0200, X)").R("[.250, .108, .084][d] * t[d], .62 * lip)); }","[.215, .092, .070][d] * t[d], .50 * lip)); } mul(.55 * G(y, 1.4662, .0011) * st(.0285, .024, X) * (z > .066 ? 1 : 0), [.9, 1, 1]);")
# 眉：芯は濃く、縁はまばらに
k.R("620 * b.n","760 * b.n").R("v = (rn() * 2 - 1) * h * (.95 - .15 * rn()), l = (.0062 + .0045 * rn())","v = (rn() + rn() - 1) * h * 1.15, l = (.0060 + .0050 * rn())").R("if (k.mu) { const m = k.mu, g = m.g ?? 0; for","if (k.mu) { const m = k.mu, g = m.g ?? 0; for")
k.R(".00042, hue(b.g, rn()), 0]",".00034, hue(b.g, rn()), 0]").R("min(.60, .46 * bw.n) * st(h * 1.15, h * .5, abs(y - d)) * st(-.06, .06, t)","min(.42, .34 * bw.n) * st(h * 1.15, h * .2, abs(y - d)) * st(-.06, .16, t)")
k.R("(u < .12 ? .72 + 2.3 * u : 1 - .78 * ((u - .12) / .88) ** 1.5)","(u < .2 ? .60 + 2.0 * u : 1 - .74 * ((u - .2) / .8) ** 1.4)")
# 口髭：縁をぼかし、口角の外へ垂らす
k.R("640 * m.n","900 * m.n").R("v = (rn() * 2 - 1) * m.h * (.9 - .45 * t)","v = (rn() + rn() - 1) * m.h * (1.25 - .55 * t)").R(".00052, hue(g, rn()), K.yell(s * X",".00036, hue(g, rn()), K.yell(s * X")
k.R("min(.55, k.mu.n * .42)","min(.40, k.mu.n * .30)").R("st(m.h * 1.25, m.h * .5,","st(m.h * 1.3, m.h * .1,")
# 顎髭：顎の先を広く、下唇の下は薄く
k.R("soul = rn() < .2 * (b.s ?? .5), u = rn() * 2 - 1, X = soul ? u * 4.5 : u * b.w, Y = soul ? -45 - 8 * rn() : mix(-51 - 6 * abs(u), -80, rn() ** 1.2)","soul = rn() < .10 * (b.s ?? .5), u = rn() * 1.25 + rn() * .75 - 1, X = soul ? u * 4 : u * b.w * 1.3, Y = soul ? -45.5 - 5 * rn() : mix(-57 - 4 * abs(u), -84, rn() ** 1.1)")
k.R("(soul ? 5 : b.l * (1 - .5 * u * u)","(soul ? 3.5 : b.l * (1 - .45 * u * u)").R(".00058, hue(g, rn()), K.yell(X",".00042, hue(g, rn()), K.yell(X").R("i < 1300 * b.n","i < 1700 * b.n")
k.R("max(st(b.w * 1.1, b.w * .75, X) * st(-49, -56, Y)","max(st(b.w * 1.45, b.w * .6, X) * st(-53, -62, Y)").R("st(6, 3.5, X) * st(-44, -47, Y) * st(-58, -54, Y)","st(6, 2.5, X) * st(-44, -47, Y) * st(-56, -51, Y) * .5")
k.R("* st(-92, -80, Y) * st(-.004, .012, z)","* st(-102, -90, Y) * st(-.012, .006, z)").R("y = mix(1.416, 1.512, rn())","y = mix(1.400, 1.512, rn())").R("5200 * b.n","6200 * b.n").R(".00070, hue(g * mix",".00055, hue(g * mix")
# 生え際：根元を細く
k.R("e2 = .60 + .65 * u; sx *= h; sy *= h; sz *= h;","e2 = .60 + .65 * u, tip = root ? root + (1 - root) * st(0, .22, u) : 1; sx *= h * tip; sy *= h * tip; sz *= h * tip;").R("function strands(L, b, add, ps, end = .15) {","function strands(L, b, add, ps, end = .15, root = 0) {").R("strands(L, BN, T.add, ps, .5); mage","strands(L, BN, T.add, ps, .5, .2); mage")
k.R("n = 5200 * (h.n ?? 1); for (let i = 0; i < n; i++) { const edge = rn() < .42,","n = 8600 * (h.n ?? 1); for (let i = 0; i < n; i++) { const edge = rn() < .66,").R("if (a0.D < .3 + 2.6 * rn() * rn() || (edge && a0.D > 12)) continue;","if (a0.D < -.4 + 2.8 * rn() * rn() || (edge && a0.D > 9)) continue;")
k.R("L.push([pts, mix(.0009, .0016, rn()), hue(g, rn() * .95), 0]); }","L.push([pts, a0.D < 5 ? .0007 : mix(.0009, .0014, rn()), hue(g, rn() * .95), 0]); }")
k.save()
l=F('w2/site/js/lords.js')
l.R("[s * .038, 1.4215, .062], [s * .014, 1.4120, .083], [0, 1.4110, .086]]","on(s * .036, 1.424, .060, .0015), on(s * .014, 1.415, .080, .0015), KN]").R("for (const s of [-1, 1]) add(ps, tube([[s * .092, 1.566, .026]","const KN = on(0, 1.4125, .084, .002), k0 = ps.length + 2; for (const s of [-1, 1]) add(ps, tube([[s * .092, 1.566, .026]")
l.R("tassel(ps, [x * 1.2, y1 - L, .114], cc, .036, bn); } } } }","tassel(ps, [x * 1.2, y1 - L, .114], cc, .036, bn); } } for (let i = k0; i < ps.length; i++) ps[i].translate(0, KN[1] - 1.4095, KN[2] - .088); } }")
l.R("k: 'hachimaki', c: '#cfc8b6'","k: 'hachimaki', c: '#a99f8a'")
l.save()
t=F('w2/site/js/troops.js')
t.R("n=bumpN(n,(po*.00034+wr*.00046+h*.0012)*","float sm=lord?.42:1.; n=bumpN(n,sm*(po*.00034+wr*.00046+h*.0012)*").R("c*=mix(vec3(.97,1.,1.02),vec3(1.10,.94,.92),smoothstep(.40,.75,h))*(.93+.14*wr); }","c*=mix(vec3(1),mix(vec3(.97,1.,1.02),vec3(1.10,.94,.92),smoothstep(.40,.75,h))*(.93+.14*wr),lord?.45:1.); }")
t.R("c=mix(vec3(dot(c,vec3(.3,.6,.1))),c,.86);","c=mix(vec3(dot(c,vec3(.3,.6,.1))),c,lord?.96:.86);")
t.save()
