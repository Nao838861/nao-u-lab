from ed2 import F
k=F()
# 共有できる乱数と、点ごとに作り直していた色をまとめる
k.R("yell, nb: null,","yell, nb: null, nz: Float32Array.from({ length: r2.n + 9 }, (_, i) => noise(i)),")
k.R("dsp += (noise(i) - .5) * .06;","dsp += (K.nz[i] - .5) * .06;")
k.R("v = .985 + .03 * noise(i);","v = .985 + .03 * K.nz[i];")
k.R("let q = [0, 1, 2].map((d) => mix(base[d] * v, mix(K.c[i * 3 + d], base[d], .80), f) * sk[d] * .80);\n    const mul =","for (let d = 0; d < 3; d++) q[d] = mix(base[d] * v, mix(K.c[i * 3 + d], base[d], .80), f) * sk[d] * .80;\n    const")if 0 else None
a=k.t.index("let q = [0, 1, 2].map(");b=k.t.index("const lid = max(0, -K.m5",a)
k.t=k.t[:a]+"for (let d = 0; d < 3; d++) q[d] = mix(base[d] * v, mix(K.c[i * 3 + d], base[d], .80), f) * sk[d] * .80;\n    "+k.t[b:]
k.R("  const uv = new Float32Array(n * 2); let lidMax","  const q = [0, 0, 0], mul = (a, t) => { for (let d = 0; d < 3; d++) q[d] *= 1 - a * t[d]; }, cover = (u, col) => { if (u > 0) for (let d = 0; d < 3; d++) q[d] = mix(q[d], col[d], u); }, hB = hue(k.fg ?? k.hr.g, .8).map((a) => a * .8 + .035), hM = hue(k.mu?.g ?? 0, .5), hG = hue(k.go?.g ?? 0, .5), hF = hue(k.fb?.g ?? 0, .5), hE = hue(bw.g, .5), lc = k.lc ?? [1.0, .80, .80], lipC = [.215 * lc[0], .092 * lc[1], .070 * lc[2]];\n  const D = growD(K, dist);\n  const uv = new Float32Array(n * 2); let lidMax")
k.R("(.8 + .5 * noise(i + 9)) * (1 - lip), hue(k.fg ?? k.hr.g, .8).map((a) => a * .8 + .035))","(.8 + .5 * K.nz[i + 9]) * (1 - lip), hB)")
k.R("* musMask(k.mu, Xm, Y) * (1 - lip), hue(k.mu.g ?? 0, .5))","* musMask(k.mu, Xm, Y) * (1 - lip), hM)").R("* goMask(k.go, Xm, Y) * (1 - lip), hue(k.go.g ?? 0, .5))","* goMask(k.go, Xm, Y) * (1 - lip), hG)").R("* fbMask(k.fb, Xm, Y, z) * (1 - lip), hue(k.fb.g ?? 0, .5))","* fbMask(k.fb, Xm, Y, z) * (1 - lip), hF)").R("* st(1.04, .9, t), hue(bw.g, .5))","* st(1.04, .9, t), hE)")
k.R("if (lip > 0) { const t = k.lc ?? [1.0, .80, .80]; q = q.map((a, d) => mix(a, [.215, .092, .070][d] * t[d], .50 * lip)); }","cover(.50 * lip, lipC);")
k.R("? -30 : dist(x, y, z), hn = d < -9 ? 0 : (noise(floor(atan2(x, y - 1.5) * 90)) - .5) * 2.2;","? -30 : D[i], hn = d < -9 ? 0 : (noise(floor(atan2(x, y - 1.5) * 90)) - .5) * 2.2;")
k.R("/** 寄りの顔：骨格に","/** 生え際からの距離は1段目の点で求め、2段目は間を取る */\nfunction growD(K, dist) { const m = K.r1.n, a = new Float32Array(m); for (let i = 0; i < m; i++) a[i] = dist(K.q[i * 3], K.q[i * 3 + 1], K.q[i * 3 + 2]); return grow(a, 1, K.r2.pr); }\n/** 寄りの顔：骨格に")
k.save()
l=F('w3/site/js/lords.js')
l.save()
