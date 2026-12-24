p='n2/site/js/kao.js';s=open(p,encoding='utf-8').read()
def r(a,b):
    global s
    assert s.count(a)==1,(s.count(a),a[:70]);s=s.replace(a,b)
r("  const n0 = keep.length, bn0 =","  const n1 = keep.length, NB = 1 + 3 * 16, n0 = n1 + NB, bn0 =")
r("m4 = pick(E.m4, 3), bn = pick(E.bn, 3); let v = n0;","""m4 = pick(E.m4, 3), bn = pick(E.bn, 3); let v = n0;
  // 喉の奥の受け皿：口を開けた時に、壁の隙間から向こうが透けないように塞ぐ暗い椀。下の縁は顎と一緒に下がる
  for (let i = 0; i < NB; i++) { const q = i ? 1 + floor((i - 1) / 16) : 0, t = i ? (i - 1) % 16 / 16 * TAU : 0, f = q / 3, x = cos(t) * .031 * f, y = sin(t) * .024 * f, z = .036 + .024 * f * f, j = n1 + i, dn = max(0, .35 - sin(t) * f * .65); p[j * 3] = x / .72; p[j * 3 + 1] = 1.462 + y / .70; p[j * 3 + 2] = z + .010; m4[j * 3 + 1] = -.020 * dn; for (let d = 0; d < 3; d++) { c[j * 3 + d] = [.030, .009, .007][d] * (.45 + .55 * f); bn[j * 3 + d] = E.bn[keep[0] * 3 + d]; } for (let d = 0; d < 4; d++) a[j * 4 + d] = E.a[keep[0] * 4 + d];
    if (q) { const k1 = (i - 1) % 16, nx = (k1 + 1) % 16, A = q === 1 ? n1 : n1 + 1 + (q - 2) * 16 + k1, B = q === 1 ? n1 : n1 + 1 + (q - 2) * 16 + nx, C = j, D = n1 + 1 + (q - 1) * 16 + nx; ix.push(A, C, D, A, D, C); if (q > 1) ix.push(A, D, B, A, B, D); } }""")
open(p,'w',encoding='utf-8',newline='\n').write(s)
