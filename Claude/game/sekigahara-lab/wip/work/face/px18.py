import json
def ed(p,L):
    s=open(p,encoding='utf-8').read()
    for a,b in L:
        assert s.count(a)==1,(s.count(a),a[:70]);s=s.replace(a,b)
    open(p,'w',encoding='utf-8',newline='\n').write(s)
ed('n2/site/js/kao.js',[
 ("tb = 0, gd } = G","tb = 0, gd, gr = 0 } = G"),
 ("* br * (tb ? .35 + 1.3 * nh : 1);","* br * (tb ? .35 + 1.3 * noise(k * 11.3 + 4) : 1);"),
 ("K.yell(X[0] / 1000, 1.5 + X[1] / 1000) : 0]); } }","K.yell(X[0] / 1000, 1.5 + X[1] / 1000) : 0, gr]); } }"),
 ("for (const [pts, w, col, m] of L)","for (const [pts, w, col, m, gr] of L)"),
 ("e2 = .68 + .34 * u,","e2 = gr ? 1 - gr + 1.7 * gr * u : .68 + .34 * u,"),
 ("cover(.50 * lip, lipC);","cover(.50 * lip, lipC); if (k.ul && lip) { const u = lip * st(lipS(X) - .0006, lipS(X) + .0004, y); mul(k.ul * u, [.80, .92, 1]); uv[i * 2] *= 1 - .8 * u; } // 口髭の陰に入る上唇"),
 ("ew: .82, ir","ul: .72, ew: .74, ir"),
])
ed('n2/site/js/lords.js',[("himo(ps, hm, dim(w.cd[0]).map ? dim(w.cd[0]).map((v) => v * 1.5) : dim(w.cd[0]), hi); return;","himo(ps, hm, '#' + new THREE.Color(dim(w.cd[0])).multiplyScalar(1.45).getHexString(), hi); return;")])
ed('fit/fude.mjs',[("gd: g.gd }","gd: g.gd, gr: g.gr }")])
K=json.load(open('fit/ke.json'))
for g in K['sakon']:
    if g['s']=='mu': g.update(b=.52,g=[-.6,.95],dr=.05,tb=.5,lo=.40,gr=.5,c=12,d=[.6,1,1,1,.8,.55,.8,1,1,1,1,.6])
    if g['s']=='mi': g.update(gr=.4,dr=.08,w=.00028,n=2300)
    if g['s']=='br': g.update(dr=.06)
json.dump(K,open('fit/ke.json','w'))
