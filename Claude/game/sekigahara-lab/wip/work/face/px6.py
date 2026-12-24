import json,re
def ed(p,L):
    s=open(p,encoding='utf-8').read()
    for a,b in L:
        assert s.count(a)==1,(s.count(a),a[:70]);s=s.replace(a,b)
    open(p,'w',encoding='utf-8',newline='\n').write(s)
ed('n2/site/js/kao.js',[
 ("export const SC = ","export const WX = {};\nexport const EB = {};\nexport const SC = "),
 ("o.sc = SC[id];","o.sc = SC[id]; o.wx = WX[id]; o.eb = EB[id];"),
 ("sc = [.60, .52, .45], rg","sc = k.sw ?? [.60, .52, .45], rg"),
 ("    if (!eye) for (const q of SK)","    if (eye && k.eb) for (let d = 0; d < 3; d++) o[d] += k.eb[(s < 0 ? 0 : 3) + d] / 1000;\n    if (!eye) for (const q of SK)"),
 ("dk += ck * G(d, 0, wd * .95) * e; } dsp +=","dk += ck * G(d, 0, wd * .95) * e; } for (const [q, wd, dp, ck, x0, x1, y0, y1] of wx) { const S = x * 1000; if (S < x0 || S > x1 || Y < y0 || Y > y1) continue; const [d, e] = near(q, S, Y); dsp += (-dp * G(d, 0, wd) + dp * .42 * G(d, wd * 2.1, wd * 1.3)) * e; dk += ck * G(d, 0, wd * .95) * e; } dsp +="),
 ("  const near = (q, X, Y) =>","  const wx = (k.wx ?? []).map(([q, wd, dp, ck]) => { const a = q.map((v) => v[0]), b = q.map((v) => v[1]), e = wd * 4.4; return [q, wd, dp, ck, min(...a) - e, max(...a) + e, min(...b) - e, max(...b) + e]; }); // 肖像から写した、左右別々の皺\n  const near = (q, X, Y) =>"),
 ("sakon: [1.4, 1.5]","sakon: [1.2, .7]"),
 ("wg: .9, wf: .6, we: .8, wn: .9, wm: .8, bag: .8, sp: .4, br: { up: 5, w: 1.3","wg: .1, wf: .0, we: .1, wn: .9, wm: .1, bag: .3, sp: .5, ew: .52, sw: [.50, .40, .29], br: { up: 5, w: 1.3"),
 ("stub: .30, fg: .5, hr: { g: .36, len: 1.4 }, red: .5, sk: [1.06, .90, .80] }","stub: .30, fg: .5, hr: { g: .36, len: 1.4 }, red: .22, sk: [1.03, .95, .80] }"),
])
ed('fit/puth.py',[("('FUDE','fude'))","('FUDE','fude'),('WX','wx'),('EB','eb'))")])
json.dump({'sakon':dict(ec=[[53,186],[181,170.5]],
 ms=[[165,147,2.5,7],[190,147,3,7],[212,152,2.5,7],[128,158,-1.5,6],[125,146,1.5,8],[160,130,2,9],[200,124,1.5,9],[90,140,1.2,5],[35,166,2,6],[55,166,2,6]],
 wx=[[[[81,122],[80,140],[81,155],[86,166]],1.1,1.5,.35],[[[98,122],[99,140],[104,152],[113,160]],1.1,1.5,.35],[[[84,168],[92,167.5],[101,167]],.9,1.0,.25],[[[226,170],[238,165],[252,160]],.9,.9,.28],[[[234,177],[250,175],[265,172]],.9,.9,.28],
  [[[152,187],[162,194],[180,198.5],[200,198],[216,191],[226,183]],1.2,1.0,.22],[[[150,192],[158,204],[168,214]],1.5,.7,.12],[[[33,203],[48,204],[62,200],[76,195]],1.1,.7,.18],[[[165,372],[185,383],[205,393]],1.4,.8,.12]])},open('fit/kata.json','w'))
p='fit/rbf.mjs';s=open(p,encoding='utf-8').read()
def R(a,b):
    global s
    assert s.count(a)==1,a[:60];s=s.replace(a,b)
R("SC[id] = []; F.ig","SC[id] = []; delete L.K.EB[id]; F.ig")
R("show('前');","SC[id] = [...BASE]; show('前');")
R("SC[id] = W.map((b) => [...b[0], ...b[1], b[2]]); show('回'","SC[id] = [...BASE, ...W.map((b) => [...b[0], ...b[1], b[2]])]; show('回'")
R("let W = null, Z","""// 手で起こす面（kata.json の ms：画面の点、押し出す量 mm、広さ mm）。眼球の中心 ec（画面の点）
const KT = J('kata.json')[id] ?? {}, { back } = mk(L), BASE = []; { const p0 = L.bone(id).p0; for (const [x, y, h, rr] of KT.ms ?? []) { const b = back(p0, c, [x, y], 1.40, 1.64), q = on(b[0], b[1]), n = [q[0], (q[1] - 40) * .5, q[2] + 12], l = Math.hypot(...n); BASE.push([...q, ...n.map((v) => v / l * h), rr]); } }
if (KT.ec) { const { W } = L.bone(id), eb = []; KT.ec.forEach((t, i) => { const s = i ? 1 : -1, q = proj(c, ...W(s * .0317, 1.545, .0734, [0, 0, 0], true)), dx = (t[0] - q[0]) / c[3] * 1000 / Math.cos(c[0] * r), dy = -(t[1] - q[1]) / c[3] * 1000; eb.push(+dx.toFixed(2), +dy.toFixed(2), KT.ez?.[i] ?? 0); }); L.K.EB[id] = eb; const A = J('eb.json'); A[id] = eb; fs.writeFileSync(new URL('eb.json', dir), JSON.stringify(A)); console.log('眼球', eb.join()); }
let W = null, Z""")
s=s.rstrip()+"\n{ const p0 = L.bone(id).p0, X = (KT.wx ?? []).map(([q, w, d, k]) => [q.map((t) => back(p0, c, t, 1.40, 1.64).map((v) => +v.toFixed(1))), w, d, k]), A = J('wx.json'); A[id] = X; fs.writeFileSync(new URL('wx.json', dir), JSON.stringify(A)); }\n"
open(p,'w',encoding='utf-8',newline='\n').write(s)
F='D:/AI/Nao_u_BOT/GPT/.tmp/sekigahara-work/face/fit/';K=json.load(open(F+'ke.json'));K['sakon']+=[
 dict(s='ma',n=260,w=.00045,l=[.18,.35],g=[0,.02],z=.5,c=3,dr=.1,d=[.7,1,1,.6],mir=0,f=[[[151,163],[160,156],[180,155],[200,160.5],[215,168],[232,171]],[[151,162],[160,156.5],[180,155.7],[200,161.3],[215,168.6],[232,171.6]],[[152,164],[160,157.5],[180,156.7],[200,162.3],[214,169.4],[230,172.2]],[[153,166],[161,159],[180,158],[199,163.5],[212,170],[222,172.5]]]),
 dict(s='ma',n=200,w=.00045,l=[.18,.35],g=[0,.02],z=.5,c=3,dr=.1,d=[.7,1,1,.6],mir=0,f=[[[26,178],[33,174],[50,173],[62,176],[74,185]],[[26,179],[33,174.8],[50,173.8],[62,177],[74,186]],[[27,180],[33,175.8],[50,174.8],[62,178],[73,187]],[[28,182],[34,177],[50,176],[61,179],[72,188]]])]
for g in K['sakon']:
    if g['s']=='br': g['g']=[0,.30]
    if g['s']=='mu': g['g']=[-.35,.85];g['c']=14
    if g['s']=='mi': g['g']=[-.2,.8]
json.dump(K,open(F+'ke.json','w'));json.dump({'sakon':dict(la=0,ly=.28,key=3.0,amb=1.7,gnd='#a87848')},open(F+'light.json','w'))
