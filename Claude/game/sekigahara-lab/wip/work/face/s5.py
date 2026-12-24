from ed2 import F
k=F()
k.R("let lidMax = 1e-6;","const uv = new Float32Array(n * 2); let lidMax = 1e-6;")
k.R("if (lip > 0) { const t","uv[i * 2] = lip; uv[i * 2 + 1] = min(1, max(k.stub * max(ja * .8, ml), k.mu ? k.mu.n * musMask(k.mu, Xm, Y) : 0, k.go ? k.go.n * goMask(k.go, Xm, Y) : 0, k.fb ? fbMask(k.fb, Xm, Y, z) : 0)) * (1 - lip); { const fl = max(G(X, .043, .018) * G(y, 1.512, .017), G(X, 0, .013) * G(y, 1.506, .012)); if (fl > uv[i * 2 + 1]) uv[i * 2 + 1] = -fl; } if (lip > 0) { const t")
k.R("    const d = z > .03 && X < .040","    if (X > .0745 && y > 1.488 && y < 1.572 && z < .03) uv[i * 2] = -st(.0745, .078, X); // 部位の印：uv.x ＋唇 −耳、uv.y ＋髭と剃り跡 −頬と鼻の赤み\n    const d = z > .03 && X < .040")
k.R("const mk = (P, ix, C, A0, bn, M4, M5) =>","const mk = (P, ix, C, A0, bn, M4, M5, U) =>").R("at('uv', new Float32Array(P.length / 3 * 2), 2);","at('uv', U ?? new Float32Array(P.length / 3 * 2), 2);").R("K.m4, m5), mk(","K.m4, m5, uv), mk(")
k.save()
