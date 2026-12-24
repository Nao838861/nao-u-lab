import json
def ed(p,L):
    s=open(p,encoding='utf-8').read()
    for a,b in L:
        assert s.count(a)==1,(s.count(a),a[:70]);s=s.replace(a,b)
    open(p,'w',encoding='utf-8',newline='\n').write(s)
ed('n2/site/js/kao.js',[
 ("mul(min(.72, sh[i]), [.72, .95, 1]);","mul(min(.72, sh[i]), [.72, .95, 1]); if (sh[i] > .95) cover(min(.95, sh[i] - .75), [.012, .006, .004]); // 鼻の穴"),
 ("h: up = .2 } = G","h: up = .2, ov = .75 } = G"),("max(0, 1 - le * .75), P = []","max(0, 1 - le * ov), P = []"),
 ("co.map((v) => v * li)","co.map((v, e) => v * li * [1.10, .98, .84][e])"),
])
ed('fit/fude.mjs',[("lo: g.lo, h: g.h }","lo: g.lo, h: g.h, ov: g.ov }")])
ed('fit/rbf.mjs',[("  if (G.jw) q.jw.forEach(","  for (const [raw, t, rr] of KT.pp ?? []) { const b = on(raw[0], raw[1]), w = q.k && L.bone(id).W(b[0] / 1000, 1.5 + b[1] / 1000, b[2] / 1000), e = proj(c, w[0], w[1], w[2]); push(b, e, t, rr); }\n  if (G.jw) q.jw.forEach(")])
F='D:/AI/Nao_u_BOT/GPT/.tmp/sekigahara-work/face/fit/';K=json.load(open(F+'ke.json'))
for g in K['sakon']:
    if g['s']=='mu': g.update(w=.00036,dr=.13,ov=.55,l=[.3,.8],n=3600,b=.7)
    if g['s']=='mi': g.update(ov=.6,w=.00036,n=1500)
json.dump(K,open(F+'ke.json','w'))
T=json.load(open(F+'kata.json'));T['sakon']['pp']=[[[-10,6],[58,257],7],[[-9,2],[61,271],7],[[0,5],[72,262],7],[[0,-1],[80,283],7],[[9,6],[104,247],7],[[0,14],[78,238],8],[[0,26],[88,205],9]]
for w in T['sakon']['wx']:
    if w[1]==2.4 and w[3]==1.6: w[1:]=[2.0,2.2,1.75]
json.dump(T,open(F+'kata.json','w'))
X=json.load(open(F+'extra.json'));X['sakon']['ba']=[[72,281],[77,291],[90,295],[112,291],[133,287]];json.dump(X,open(F+'extra.json','w'))
