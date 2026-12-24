import json
p='fit/fit.mjs';s=open(p,encoding='utf-8').read()
def R(a,b):
    global s
    assert s.count(a)==1,(s.count(a),a[:60]);s=s.replace(a,b)
R("al = m(.017, 1.4990), mo = m(.0262, 1.4664)","al = m(.0190, 1.4975, .0905), mo = m(.0262, 1.4646)")
R("l: [m(0, 1.4760), m(0, 1.4580)] }","l: [m(0, 1.4785), m(0, 1.4578)] }; const ear = []; for (let i = 0; i < n; i++) if (P[i * 3] > .076 && P[i * 3 + 1] > 1.48 && P[i * 3 + 1] < 1.57) ear.push(i); ear.sort((a, b) => P[a * 3 + 1] - P[b * 3 + 1]); const eR = [ear.at(-1), ear[0]], eL = eR.map(mir); if (!process.argv[2]) console.log('耳', eR.map((i) => [...P.slice(i * 3, i * 3 + 3)].map((v) => (v * 1000).toFixed(0)).join()).join(' / '));\nconst EAR = { ishida: [0, 250, 328], fukushima: [0, 240, 366], ii: [0, 250, 335], kobayakawa: [0, 306, 430], todo: [0, 260, 360], honda: [0, 243, 335], toyohisa: [0, 243, 362], konishi: [0, 269, 375], ukita: [0, 281, 406], yoshiharu: [1, 281, 375], ogawa: [0, 205, 318], mori: [0, 268, 392], kikkawa: [0, 199, 317], sakon: [1, 243, 355] }")
R("  if (full) {","  { const a = EAR[id], v = a && (a[0] ? eR : eL); if (a) R.push((q(v[0])[1] - a[1]) * .35, (q(v[1])[1] - a[2]) * .35); else R.push((c[1] + 11) * 1.5); }\n  if (full) {")
R("(x[i + 6] - x0[i]) / SH[k] * 1.6)","reg((x[i + 6] - x0[i] - (COM[k] ?? 0)) / SH[k]) * 1.8)")
R("const px = new","const reg = (v) => v * (1 + .22 * v * v), COM = J('com.json', {});\nconst px = new")
open(p,'w',encoding='utf-8').write(s)
