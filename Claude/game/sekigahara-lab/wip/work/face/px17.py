import json
def ed(p,L):
    s=open(p,encoding='utf-8').read()
    for a,b in L:
        assert s.count(a)==1,(s.count(a),a[:70]);s=s.replace(a,b)
    open(p,'w',encoding='utf-8',newline='\n').write(s)
ed('n2/site/js/kao.js',[
 ("co.map((v, e) => v * li * [1.10, .98, .84][e])","co.map((v, e) => v * li * [1.20, .98, .78][e])"),
 ("[e[0] + s * up * .8, e[1], e[2]]], .00085, hue(h.g, rn()), 0]); } }","[e[0] + s * up * .8, e[1], e[2]]], k.fd ? .0004 : .00085, hue(h.g, rn()), 0]); } }"),
 ("const { k, W, K, R, dist } = F, L = [], rn","const { k, W, K, R, dist } = F, L = [], rn")])
ed('n2/site/js/lords.js',[("himo(ps, hm, dim(w.cd[0]), hi); return;","himo(ps, hm, dim(w.cd[0]).map ? dim(w.cd[0]).map((v) => v * 1.5) : dim(w.cd[0]), hi); return;")])
X=json.load(open('fit/extra.json'));s=X['sakon'];s['iR']=[170,169.5,13.5];s['cr']=12;json.dump(X,open('fit/extra.json','w'))
T=json.load(open('fit/kata.json'));t=T['sakon'];t['ec'][1]=[183,170.5]
for w in t['wx']:
    if w[0][0]==[62,351]: w[0]=[[62,345],[78,334],[98,328],[120,330],[146,340],[172,354]];w[1]=5.0;w[3]=.80
json.dump(T,open('fit/kata.json','w'))
K=json.load(open('fit/ke.json'));k=K['sakon'];br=[g for g in k if g['s']=='br'];mu=[g for g in k if g['s']=='mu'][0];ma=[g for g in k if g['s']=='ma']
mu.update(n=4600,w=.00028,l=[.35,.85],b=.62,g=[-.35,1.0],c=16,dr=.10,tb=.6,lo=.35)
A={"s":"mi","n":2000,"w":.00026,"l":[.35,.8],"g":[-.4,.85],"z":2.2,"c":14,"dr":.16,"d":[.55,1,1,.8],"mir":1,"lo":.45,"wv":.03,"b":.95,"h":.3,"ov":.5,"tb":.5,
 "f":[[[298,136],[328,150],[362,161],[386,169]],[[303,146],[326,166],[354,178],[383,186]],[[308,160],[330,184],[354,200],[378,208]],[[313,172],[330,194],[352,212],[368,228]]]}
B={"s":"mi","n":2000,"w":.00026,"l":[.3,.75],"g":[-.2,1.0],"z":3.0,"c":14,"dr":.22,"d":[.12,.6,1,1,.45],"mir":1,"lo":.40,"wv":.05,"b":1.15,"h":.3,"ov":.5,"tb":.6,
 "f":[[[314,172],[318,205],[317,242],[324,280]],[[320,176],[324,212],[322,250],[328,296]],[[328,182],[336,220],[336,256],[340,304]],[[338,190],[348,224],[350,256],[348,296]],[[350,204],[360,228],[362,250],[354,276]]]}
for g in ma:
    g['n']=int(g['n']*.6);g['w']=.0003;g['b']=.5;g['h']=.2
    for f in g['f']:
        if f[0][0]>100: f[:]=f[:4]+[[209,165.5+(f[1][1]-156)*.8]]
K['sakon']=br+[mu,A,B]+ma;json.dump(K,open('fit/ke.json','w'))
