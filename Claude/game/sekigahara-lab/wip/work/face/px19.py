import json
def ed(p,L):
    s=open(p,encoding='utf-8').read()
    for a,b in L:
        assert s.count(a)==1,(s.count(a),a[:70]);s=s.replace(a,b)
    open(p,'w',encoding='utf-8',newline='\n').write(s)
ed('n2/site/js/kao.js',[
 # 毛：向きの乱れ ra、生え際の間引き rt、毛先の間引き te
 ("gd, gr = 0 } = G","gd, gr = 0, ra = 0, rt = 0, te = 0 } = G"),
 ("+ (rn() - .5) * .12)) * max(0, 1 - le * ov), P = [], du = (nh - .5) * dr * 2","+ (rn() - .5) * .12)) * max(0, 1 - le * ov) + (rt ? rt * .9 * rn() * rn() : 0), P = [], du = (nh - .5) * dr * 2 + (ra && rn() < .35 ? (rn() - .5) * ra : 0)"),
 ("for (let j = 0; j < 5; j++) { const s = s0 + le * j / 4,","if (rt && rn() > .12 + .88 * st(0, rt, s0) || te && rn() < .8 * st(1 - te, 1.05, s0 + le)) continue; for (let j = 0; j < 5; j++) { const s = s0 + le * j / 4,"),
 ("st(-.06, .14, t) * st(1.04, .88, t), hE)","st(-.06, .14, t) * (k.fd ? st(.88, .38, t) : st(1.04, .88, t)), hE)"),
 ("cover((k.fd ? .62 : min(","cover((k.fd ? .34 : min("),
 ("mul(k.ul * u, [.80, .92, 1]); uv","cover(k.ul * u, [.105, .046, .024]); uv"),
 ("ul: .72,","ul: .85,"),
])
ed('fit/fude.mjs',[("gr: g.gr }","gr: g.gr, ra: g.ra, rt: g.rt, te: g.te }")])
ed('fit/rbf.mjs',[("SC[id] = SC[id].filter(","// 線を合わせた後に足す面（mq：画面の点、押し出し mm、広さ mm、下げる量 mm）\n{ const p0 = L.bone(id).p0; for (const [x, y, h, rr, dn = 0] of KT.mq ?? []) { const b = back(p0, c, [x, y], 1.40, 1.64), q = on(b[0], b[1]), n = [q[0], (q[1] - 40) * .5, q[2] + 12], l = Math.hypot(...n); SC[id].push([...q, n[0] / l * h, n[1] / l * h - dn, n[2] / l * h, rr]); } }\nSC[id] = SC[id].filter(")])
X=json.load(open('fit/extra.json'));s=X['sakon']
s['uR']=[[149,182],[150.5,172],[153,164.5],[160,159.5],[170,158.5],[180,158.5],[190,160],[200,163.5],[210,168],[218,171]]
s['uL']=[[25,186],[28,179],[34,176.5],[42,175.5],[50,175.5],[60,177.8],[68,182],[75,187.5],[80,190.5]]
s['iR']=[169.5,170,13.5];s['iL']=[41.5,187.5,12.5];json.dump(X,open('fit/extra.json','w'))
T=json.load(open('fit/kata.json'));t=T['sakon'];t['ec'][0]=[55,186.5];t['ec'][1]=[182.5,171]
t['mq']=[[178,150,1.2,4,.6],[192,151.5,2.2,4.5,1.2],[205,156,2.8,4.5,1.5],[217,162,2.2,4.5,1.2],[45,169,1.4,4,.8],[60,171,1.4,4,.8],[92,350,.6,3.5,-1.4],[112,348,.6,3.5,-1.4],[132,350,.6,3.5,-1.2]]
for w in t['wx']:
    a=w[0][0]
    if a==[62,345]: w[0]=[[62,356],[80,342],[97,339],[112,337],[127,338],[146,343],[172,354]];w[1]=3.0;w[3]=.30
    if a==[94,277]: w[1]=1.7;w[2]=1.2;w[3]=1.35
    if a==[138,240]: w[2]=.6;w[3]=.16
    if a==[62,278]: w[2]=.5;w[3]=.40
t['wx']+=[[[[176,152.5],[192,154.5],[206,159.5],[218,165.5],[232,169.5],[247,167]],.75,1.1,.38]]
json.dump(T,open('fit/kata.json','w'))
K=json.load(open('fit/ke.json'));k=K['sakon'];br=[g for g in k if g['s']=='br'];mi=[g for g in k if g['s']=='mi']
br[0]['f']=[[[108,155],[110,149],[115,142]],[[116,153],[123,146],[132,136]],[[128,151.5],[138,143],[149,130]],[[140,149.5],[151,140],[165,123]],[[152,146],[166,135],[183,119]],[[164,142],[181,131.5],[202,118]],[[177,139],[196,129],[219,121]],[[192,136],[210,128.5],[232,126]],[[206,133],[222,130],[241,132]]]
br[0].update(n=2100,d=[.7,1,1,1,.95,.62,.34,.18,.08],gd=[.05,.1,.12,.18,.35,.6,.85,1,1.1],ra=.16,rt=.12,te=.35,h=1.1,gr=.25,dr=.05)
br[1].update(ra=.16,rt=.12,te=.35,h=1.0,gr=.25,dr=.05)
for g in k:
    if g['s']=='mu': g.update(n=5200,ra=.20,rt=.22,te=.35,gr=.62,d=[.6,1,1,1,.7,.36,.55,.9,1,1,1,.55],w=.00026,l=[.28,.85])
mi[0].update(ra=.14,rt=.25,te=.4,gr=.5);mi[1].update(ra=.18,rt=.25,te=.5,gr=.6,n=2600,wv=.06)
for f,e in zip(mi[1]['f'],([321,266],[329,290],[338,306],[350,290],[356,262])): f[-1]=e
json.dump(K,open('fit/ke.json','w'))
s=open('sync3.py',encoding='utf-8').read()
s=s.replace("import shutil","import shutil,sys\nV=sys.argv[1] if len(sys.argv)>1 else 'n3'",1).replace("F+'n3/site","F+V+'/site");open('sync3.py','w',encoding='utf-8',newline='\n').write(s)
ed('hikaku_sabun.py',[("if root=='n3':","if root in('n3','n6','n7'):"),("F+'sync3.py'])","F+'sync3.py',root])")])
ed('hlab.mjs',[("const p = await b.newPage();","const p = await b.newPage(); await p.evaluateOnNewDocument(() => { globalThis.__AWASE = true; });")])
ed('sk.sh',[("${R:-n3}","${R:-n7}")])
