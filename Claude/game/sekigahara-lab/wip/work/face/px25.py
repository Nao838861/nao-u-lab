import json
def ed(p,L):
    s=open(p,encoding='utf-8').read()
    for a,b in L:
        assert s.count(a)==1,(s.count(a),a[:80]);s=s.replace(a,b)
    open(p,'w',encoding='utf-8',newline='\n').write(s)
ed('fit/rbf.mjs',[
("const push = (raw, a, b, rr) => out.push([raw, [b[0] - a[0], b[1] - a[1]], rr]);",
 """const push = (raw, a, b, rr, dz = 0) => out.push([raw, [b[0] - a[0], b[1] - a[1]], rr, dz]);
  // まぶたの縁の奥行き：線の位置を変えずに、カメラの向きだけに動かして眼球の面 + KT.lg mm へ沿わせる
  const bb = L.bone(id), vz = [Math.sin(c[0] * r) * Math.cos(c[1] * r), Math.sin(c[1] * r), Math.cos(c[0] * r) * Math.cos(c[1] * r)], dep = (k, i) => { if (!KT.lg) return 0; const s = k[1] === 'R' ? 1 : -1, C = bb.W(s * .0317, 1.545, .0734, [0, 0, 0], true), j = V[k][i], w = [0, 1, 2].map((d) => (bb.p0[j * 3 + d] - C[d]) * 1000), b = w[0] * vz[0] + w[1] * vz[1] + w[2] * vz[2], R1 = L.K.EYR * 1000 * bb.k.es + KT.lg, D = b * b - (w[0] ** 2 + w[1] ** 2 + w[2] ** 2 - R1 * R1); return -b + (D > 0 ? Math.sqrt(D) : 0); };"""),
("i === A.length - 1 ? B.at(-1) : [x, at(B, x)], rr); }); };","i === A.length - 1 ? B.at(-1) : [x, at(B, x)], rr, /^[ud][LR]$/.test(k) ? dep(k, i) : 0); }); };"),
("d = p.map((a) => ax(a[1][0] / c[3] * 1000, -a[1][1] / c[3] * 1000));","d = p.map((a) => ax(a[1][0] / c[3] * 1000, -a[1][1] / c[3] * 1000).map((v, k) => v + a[3] * VZ[k]));"),
("Math.max(-9, Math.min(9, v + w[i][k] * .9))","Math.max(-(KT.lg ? 15 : 9), Math.min(KT.lg ? 15 : 9, v + w[i][k] * .9))"),
("let W = null, Z","const VZ = [Math.sin(c[0] * r) * Math.cos(c[1] * r), Math.sin(c[1] * r), Math.cos(c[0] * r) * Math.cos(c[1] * r)];\nlet W = null, Z"),
("for (const [x, y, h, rr] of KT.ms ?? [])","for (const [x, y, h, rr, dn = 0] of [...KT.ms ?? [], ...KT.lg ? (KT.mq ?? []).filter((v) => v[1] < 200) : []])"),
("BASE.push([...q, ...n.map((v) => v / l * h), rr]);","BASE.push([...q, ...n.map((v, k) => v / l * h - (k === 1 ? dn : 0)), rr]);"),
("of KT.mq ?? []) { const b = back(p0, c, [x, y], 1.40, 1.64), q = on(b[0], b[1]), n = [q[0], (q[1] - 40) * .5, q[2] + 12], l = Math.hypot(...n); SC","of (KT.mq ?? []).filter((v) => !KT.lg || v[1] >= 200)) { const b = back(p0, c, [x, y], 1.40, 1.64), q = on(b[0], b[1]), n = [q[0], (q[1] - 40) * .5, q[2] + 12], l = Math.hypot(...n); SC"),
("it < 5; it++) { const p = pts()","it < (KT.lg ? 9 : 5); it++) { const p = pts()")])
A=json.load(open('fit/kata.json'));A['sakon']['lg']=1.6
A['sakon']['mq']=[v for v in A['sakon']['mq'] if not (v[2]<0 and v[1]<200)]
json.dump(A,open('fit/kata.json','w'))
ed('n2/site/js/kao.js',[("lid: 0, sn: 1, ul","lid: 0, li: 1, ul"),("k.sn ? [r * .55, g","k.li ? [r * .55, g"),("k.sn ? [r * .5, g","k.li ? [r * .5, g"),("i > 6 && k.sn ? col[d] + ([.13, .045, .028][d] - col[d]) * k.sn * st(.22, .55, -s * (F[0] * cw + U[0] * cu + V[0] * cv)) : col[d] * f","col[d] * f")])
K=json.load(open('fit/ke.json'));br=[g for g in K['sakon'] if g['s']=='br'];br[1].update(gd=[1,.9,.8,1],rt=.25,b=1.0);json.dump(K,open('fit/ke.json','w'))
