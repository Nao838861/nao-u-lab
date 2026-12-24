import json
p='fit/core.mjs';s=open(p,encoding='utf-8').read()
def R(a,b):
    global s
    assert s.count(a)==1,(s.count(a),a[:70]);s=s.replace(a,b)
R("for (let a = -105; a <= 105; a += 7) {","for (let a = -91; a <= 91; a += 7) { const top = Math.abs(a) <= 14 ? 1.440 : Math.abs(a) <= 35 ? 1.452 : 1.480;")
R("if (p[1] < 1.478 && ny < -.55)","if (p[1] < top && ny < -.55)")
R("if (q === 'p0' || q === 'k') continue;","if (q === 'p0' || q === 'k' || q === 'bone') continue;")
R("const { p0, k, W } = L.bone(id), o = {},","const bone = L.bone(id), { p0, k, W } = bone, o = {},")
R("o.p0 = p0; o.k = k; return o; }","if (guide[id]?.jw) { o.jw = jawLine(L, id, bone).map((v) => v[1]); L._ear ??= Array.from({ length: n }, (_, i) => i).filter((i) => P[i * 3] > .0765 && P[i * 3 + 1] > 1.488 && P[i * 3 + 1] < 1.576 && P[i * 3 + 2] < .012); const s = guide[id].es ?? 1, E = s > 0 ? L._ear : (L._earL ??= Array.from({ length: n }, (_, i) => i).filter((i) => P[i * 3] < -.0765 && P[i * 3 + 1] > 1.488 && P[i * 3 + 1] < 1.576 && P[i * 3 + 2] < .012)); o.ea = E.map((i) => [p0[i * 3], p0[i * 3 + 1], p0[i * 3 + 2]]); }\n  o.p0 = p0; o.k = k; return o; }")
R("export const PARTS = {","export function hull(A) { const p = [...A].sort((a, b) => a[0] - b[0] || a[1] - b[1]), c = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]), h = (q) => { const r = []; for (const v of q) { while (r.length > 1 && c(r.at(-2), r.at(-1), v) <= 0) r.pop(); r.push(v); } r.pop(); return r; }; return [...h(p), ...h([...p].reverse())]; }\nexport const PARTS = {")
R("法令線: ['fL', 'fR'] };","法令線: ['fL', 'fR'], 下顎の縁: ['jw'], 耳: ['ea'], 顎紐: ['cm', 'cf', 'cb'] };")
R(": both(G[k], m[k]));",": k === 'jw' || k === 'ea' || (k[0] === 'c' && k !== 'co') ? G[k].reduce((s, p) => s + segD(p, m[k]), 0) / G[k].length : both(G[k], m[k]));")
R("r[q] = o[q].map((p) => proj(c, ...p).slice(0, 2)); } return r; };","r[q] = o[q].map((p) => proj(c, ...p).slice(0, 2)); } if (r.ea) { const h = hull(r.ea); r.ea = [...h, h[0]]; } return r; };")
R("const segD =","export const segV = (p, L) => { let b = 1e9, r = [0, 0]; for (let i = 0; i < L.length - 1; i++) { const [x, y] = L[i], u = L[i + 1][0] - x, v = L[i + 1][1] - y, t = Math.max(0, Math.min(1, ((p[0] - x) * u + (p[1] - y) * v) / (u * u + v * v || 1))), dx = x + u * t - p[0], dy = y + v * t - p[1], d = Math.hypot(dx, dy); if (d < b) { b = d; r = [dx, dy]; } } return r; };\nconst segD =")
open(p,'w',encoding='utf-8').write(s)
p='fit/fit2.mjs';s=open(p,encoding='utf-8').read()
R("marks, proj, PARTS } from","marks, proj, PARTS, segV } from")
R("gx: 14, gy: 10 }","gx: 14, gy: 10, ez: 12, ey: 9, eh: 6, rl: 12, cd: 8 }")
R("marks[id].c.forEach((t, i) => R.push((","marks[id].c.forEach((t, i) => (!G.jw || (i >= G.far[0] && i < G.far[1])) && R.push((")
R("R.push((c[1] + 6) * 1.6);","R.push((c[1] + 6) * (G.jw ? .4 : 1.6)); if (G.jw) { for (const t of G.jw) { const v = segV(t, m.jw); R.push(v[0] * .9, v[1] * .9); } for (const t of G.ea) { const v = segV(t, m.ea); R.push(v[0] * .8, v[1] * .8); } }")
R("'nt', 'nd', 'iq', 'ph']","'nt', 'nd', 'iq', 'ph', 'ez', 'ey', 'eh', 'rl', 'cd']")
open(p,'w',encoding='utf-8').write(s)
p='fit/mkguide.py';s=open(p).read()
R("json.dump(G,","X=json.load(open('fit/extra.json'))\nfor i,d in X.items(): G[i].update(d)\njson.dump(G,");open(p,'w').write(s)
json.dump({'sakon':dict(far=[0,7],jw=[[69,463],[92,469],[127,469],[165,469],[208,465],[250,452],[292,430],[319,415],[338,392]],
 ea=[[379,305],[387,321],[402,328],[421,319],[437,298],[446,278],[438,259],[417,232]],
 cm=[[400,186],[388,232],[377,275],[367,317],[354,359],[338,398],[331,425]],cf=[[331,425],[300,442],[277,455],[242,482],[204,486],[154,480],[112,473]],cb=[[331,425],[358,428],[385,413],[419,390]],kn=[242,482,27],cr=10.5,
 hr=[[0,132],[38,115],[100,109],[173,107],[246,113],[308,127],[354,140],[385,150]],sb=[[304,144],[315,182],[319,217],[323,263],[331,298],[346,309],[356,270],[365,225],[372,170]])},open('fit/extra.json','w'))
