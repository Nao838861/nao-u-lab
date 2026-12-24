import json
def ed(p,L):
    s=open(p,encoding='utf-8').read()
    for a,b in L:
        assert s.count(a)==1,(s.count(a),a[:70]);s=s.replace(a,b)
    open(p,'w',encoding='utf-8',newline='\n').write(s)
ed('n2/site/js/kao.js',[
 ("ov = .75, tb = 0 } = G","ov = .75, tb = 0, gd } = G"),
 ("* (.45 + .75 * top))), rn())","* (.45 + .75 * top)) * (gd ? mix(gd[floor(q)], gd[floor(q) + 1], q % 1) : 1)), rn())"),
 ("ew: .95, ir: [.075, .034, .014]","ew: .82, ir: [.055, .024, .010]"),
])
ed('fit/fude.mjs',[("tb: g.tb }","tb: g.tb, gd: g.gd }")])
ed('fit/core.mjs',[("  o.p0 = p0; o.k = k; o.bone","  { const h = K.HIMO?.[id]; if (h && guide[id]?.cm) { o.cm = h.p[0]; o.cf = h.p[2]; o.cb = h.p[3].filter((p) => p[0] > .02); } }\n  o.p0 = p0; o.k = k; o.bone")])
F='D:/AI/Nao_u_BOT/GPT/.tmp/sekigahara-work/face/fit/';K=json.load(open(F+'ke.json'));b=0
for g in K['sakon']:
    if g['s']=='br': g.update(b=.75,g=[.05,.75],gd=[[.05,.1,.15,.2,.35,.6,.9,1.1,1.2],[.05,.1,.15,.3,.5,.7]][b],d=[[.45,.85,1,1,1,.85,.6,.4,.2],[.5,.9,1,1,.9,.6]][b],tb=.4);b+=1
    if g['s']=='mu': g.update(b=.50,g=[-.5,.9])
    if g['s']=='mi': g.update(b=1.3)
    if g['s']=='ma':
        for f in g['f']:
            if f[0][0]<160 and f[0][0]>140: f[0]=[f[0][0]+5,f[0][1]-3.5]
json.dump(K,open(F+'ke.json','w'))
T=json.load(open(F+'kata.json'))
for w in T['sakon']['wx']:
    if w[0][0]==[118,156]: w[3]=.22
    if w[0][0]==[120,153]: w[3]=.10
    if w[0][0]==[205,150]: w[3]=.05
    if w[0][0]==[76,163]: w[3]=.18
json.dump(T,open(F+'kata.json','w'))
KB=dict(注='肖像の画素（480×558）。カメラは fit.json の sakon.c1（ID は kiroku/sakon/ の最新の段と同じ）。鉢の天辺と右の外形は画面の外で見えない',
 庇下縁=[[0,132],[38,115],[100,109],[173,107],[246,113],[308,127],[354,140],[385,150]],庇上縁=[[0,120],[45,98],[75,90],[308,83],[375,113]],
 前立外形=[[28,0],[41,45],[75,83],[128,101],[195,105],[263,94],[308,64],[334,0]],前立内形=[[94,0],[113,34],[143,53],[225,53],[255,34],[274,0]],
 吹返=[[375,109],[386,75],[420,54],[461,59],[450,98],[431,150],[398,184],[390,150]],錣の内縁=[[420,214],[442,248],[480,330]])
json.dump({'sakon':KB},open(F+'kabuto.json','w',encoding='utf-8'),ensure_ascii=False,indent=1)
M=json.load(open(F+'marks.json',encoding='utf-8'));M['sakon']['kabuto']=KB;json.dump(M,open(F+'marks.json','w'))
