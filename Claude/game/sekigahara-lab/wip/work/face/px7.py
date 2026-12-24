import json,re
def ed(p,L):
    s=open(p,encoding='utf-8').read()
    for a,b in L:
        assert s.count(a)==1,(s.count(a),a[:70]);s=s.replace(a,b)
    open(p,'w',encoding='utf-8',newline='\n').write(s)
ed('n2/site/js/kao.js',[
 ("c = 7, y, dr = .05 } = G","c = 7, y, dr = .05, b: br = 1, wv = 0, lo = .55 } = G"),
 ("N = at(u0 + du * (j / 4) ** 1.5, s, o)","N = at(u0 + du * (j / 4) ** 1.5 + wv * sin(s * 11 + nh * 9), s, o)"),
 ("li = .55 + .65 * top;","li = (lo + (1.2 - lo) * top) * br;"),
 ("cover(min(.34, k.mu.n * .24) * musMask","cover((k.fd ? .62 : min(.34, k.mu.n * .24)) * musMask"),
 ("hM = hue(k.mu?.g ?? 0, .5)","hM = k.fd ? [.050, .030, .020] : hue(k.mu?.g ?? 0, .5)"),
 ("cover(min(.50, .42 * bw.n) *","cover((k.fd ? .80 : min(.50, .42 * bw.n)) *"),
 ("hE = hue(bw.g, .5)","hE = k.fd ? [.040, .030, .024] : hue(bw.g, .5)"),
 ("ew: .52, sw:","ew: .44, ir: [.050, .024, .012], sw:"),
])
F='D:/AI/Nao_u_BOT/GPT/.tmp/sekigahara-work/face/fit/';K=json.load(open(F+'ke.json'))
b=0
for g in K['sakon']:
    if g['s']=='br': g.update(n=2600 if b==0 else 1900,w=.00026,c=2,g=[0,.34],z=.6,lo=.4,dr=.09);b+=1
    if g['s']=='br' and b==1: g['d']=[.55,1,1,1,1,.9,.7,.45,.2]
    if g['s']=='mu': g.update(g=[-.5,.95],c=12,lo=.28,n=3400);
    if g['s']=='mi': g.update(n=1200,c=16,dr=.20,g=[-.3,.95],lo=.35,wv=.05,l=[.18,.55],d=[.25,.8,1,.8,.3])
    if g['s']=='ma': g.update(b=.22)
mu=[g for g in K['sakon'] if g['s']=='mu'][0]['f']
for i,e in((3,[60,346]),(4,[80,331]),(5,[95,328]),(6,[120,334]),(7,[149,346])): mu[i][2]=e
json.dump(K,open(F+'ke.json','w'))
T=json.load(open(F+'kata.json'));t=T['sakon'];t['ms']+=[[158,151,2.5,5],[175,149.5,3,5],[193,151,3,5],[208,157,2.5,5],[36,170,2,4.5],[52,169,2,4.5],[95,398,-1.0,9]]
t['wx']+=[[[[70,379],[95,373],[125,375],[150,381]],3,1.0,.12],[[[94,277],[104,271.5],[117,270.5],[128,275]],1.6,1.6,.95],[[[138,240],[147,250],[151,262],[151,272],[146,281]],1.0,1.1,.28],[[[62,278],[66,276],[71,279]],1.0,.8,.6]];json.dump(T,open(F+'kata.json','w'))
X=json.load(open(F+'extra.json'));X['sakon']['up']=[[62,357],[75,344],[88,338],[98,338.5],[108,336.5],[125,339],[145,346],[168,357.5]];json.dump(X,open(F+'extra.json','w'))
json.dump({'sakon':dict(la=10,ly=.12,key=2.7,amb=1.7,gnd='#a87848')},open(F+'light.json','w'))
