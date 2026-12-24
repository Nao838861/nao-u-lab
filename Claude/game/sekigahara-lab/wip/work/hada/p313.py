# p313：まばたきの残り2つ。p312 の後に、写しの根で  python p313.py <ed.pyのフォルダ>
# 1) 上まぶたの縁に生えた毛（睫毛・まぶたに掛かる眉）を、根元のまぶたと一緒に動かす（目頭に残っていた黒い筋）
# 2) 閉じたまぶたの下に入る、目頭（鼻の側だけ）の動かない肉を、閉じる時だけ奥へ引く（桃色の塊が突き抜けていた）
import sys; sys.path.insert(0, sys.argv[1] if len(sys.argv) > 1 else 'D:/AI/Nao_u_BOT/GPT/.tmp/sekigahara-work/kai')
from ed import J
k = J('kao')
k.R("  const fm = mk(p, K.ix, c, a0, K.bn, K.m4, m5, uv);", """  const LD = [-1, 1].map((s) => { // まぶたを閉じた面（目の中心から見た向き → 奥行き）
    const C = W(s * EYE[0], EYE[1], EYE[2], [0, 0, 0], true).slice(), id = [], w = new Float32Array(n), a = new Float32Array(n), b = new Float32Array(n), T = [], mm = (i) => hypot(m5[i * 3], m5[i * 3 + 1], m5[i * 3 + 2]); let top = 0;
    for (let i = 0; i < n; i++) { const X = p[i * 3] + m5[i * 3] - C[0], Y = p[i * 3 + 1] + m5[i * 3 + 1] - C[1], Z = p[i * 3 + 2] + m5[i * 3 + 2] - C[2]; if (Z < .002 || abs(X) > .024 || abs(Y) > .020) continue; w[i] = 1 / Z; a[i] = X / Z; b[i] = Y / Z; id.push(i); top = max(top, mm(i)); }
    for (let i = 0; i < K.ix.length; i += 3) { const [u, v, t] = [K.ix[i], K.ix[i + 1], K.ix[i + 2]]; if (!(w[u] && w[v] && w[t]) || max(mm(u), mm(v), mm(t)) < top * .5) continue; const A = (a[v] - a[u]) * (b[t] - b[u]) - (a[t] - a[u]) * (b[v] - b[u]); if (abs(A) > 1e-9) T.push([u, v, t, A]); }
    if (k.oc) for (const i of id) { if (mm(i) > top * .5 || s * (p[i * 3] - C[0]) > -.008) continue; let z = 9; for (const [u, v, t, A] of T) { const e = ((a[v] - a[i]) * (b[t] - b[i]) - (a[t] - a[i]) * (b[v] - b[i])) / A; if (e < .02) continue; const f = ((a[t] - a[i]) * (b[u] - b[i]) - (a[u] - a[i]) * (b[t] - b[i])) / A; if (f < .02 || e + f > .98) continue; z = min(z, 1 / (w[u] * e + w[v] * f + w[t] * (1 - e - f))); }
      if (z < 9) { const Z = 1 / w[i], g = (z - .0008) / Z - 1; if (Z > z - .0002 && g > -.4) { m5[i * 3] += a[i] * Z * g; m5[i * 3 + 1] += b[i] * Z * g; m5[i * 3 + 2] += Z * g; } } }
    return { C, top, id: id.filter((i) => K.inn[i] < .5) }; });
  const lid = (q) => { const { C, top, id } = LD[q[0] > 0 ? 1 : 0]; if (abs(q[0] - C[0]) > .024 || abs(q[1] - C[1]) > .020) return null; let d = 1.6e-5, j = -1; for (const i of id) { const e = (p[i * 3] - q[0]) ** 2 + (p[i * 3 + 1] - q[1]) ** 2 + (p[i * 3 + 2] - q[2]) ** 2; if (e < d) { d = e; j = i; } } return j < 0 || abs(m5[j * 3 + 1]) < top * .15 ? null : [m5[j * 3], m5[j * 3 + 1], m5[j * 3 + 2]]; }; // 毛の根元のまぶたの動き
  const fm = mk(p, K.ix, c, a0, K.bn, K.m4, m5, uv);""")
k.R("new Float32Array(ne * 3)))], R, k,", "new Float32Array(ne * 3)))], lid, R, k,")
k.R("function strands(L, b, add, ps, end = .15, root = 0) {", "function strands(L, b, add, ps, end = .15, root = 0, lid) {")
k.R("m4 = new Float32Array(N * 3), ix = new Uint32Array(F);", "m4 = new Float32Array(N * 3), m5 = lid && new Float32Array(N * 3), ix = new Uint32Array(F);")
k.R("const n = pts.length, kk = noise(k + 1) * 9;", "const n = pts.length, kk = noise(k + 1) * 9, ld = lid?.(pts[0]); if (ld) for (let i = 0; i < n * 2; i++) m5.set(ld, (k + i) * 3);")
k.R("at('m4', m4, 3); g.setIndex(new THREE.BufferAttribute(ix, 1));", "at('m4', m4, 3); if (m5) at('m5', m5, 3); g.setIndex(new THREE.BufferAttribute(ix, 1));")
k.R("  strands(L, BN, T.add, ps); }\n", "  strands(L, BN, T.add, ps, .15, 0, k.fd && F.lid); }\n")
k.save()
l = J('lords')
l.R("...(hi ? ['m4'] : [])", "...(hi ? ['m4', 'm5'] : [])")
l.save()
