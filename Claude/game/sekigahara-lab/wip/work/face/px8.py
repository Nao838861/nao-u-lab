import json
def ed(p,L):
    s=open(p,encoding='utf-8').read()
    for a,b in L:
        assert s.count(a)==1,(s.count(a),a[:70]);s=s.replace(a,b)
    open(p,'w',encoding='utf-8',newline='\n').write(s)
ed('n2/site/js/kao.js',[("h = (.2 + z *","h = (up + z *"),("wv = 0, lo = .55 } = G","wv = 0, lo = .55, h: up = .2 } = G"),("sakon: [1.2, .7]","sakon: [1.2, .4]"),("sw: [.50, .40, .29]","sw: [.42, .33, .235]")])
F='D:/AI/Nao_u_BOT/GPT/.tmp/sekigahara-work/face/fit/'
ed('fit/fude.mjs',[("dr: g.dr }","dr: g.dr, b: g.b, wv: g.wv, lo: g.lo, h: g.h }")])
K=json.load(open(F+'ke.json'))
for g in K['sakon']:
    if g['s']=='br': g.update(g=[0,.24],b=.42,h=.75,lo=.5)
    if g['s']=='mu': g.update(g=[-.8,1.0],c=9,lo=.2,b=.8,h=.4)
    if g['s']=='mi': g.update(b=.75,lo=.3,h=.3)
    if g['s']=='ma': g.update(b=.10,h=.35)
json.dump(K,open(F+'ke.json','w'))
T=json.load(open(F+'kata.json'));T['sakon']['wx']+=[[[[118,156],[130,165],[141,173]],4.5,.8,.38],[[[120,153],[145,151],[165,144]],3.2,.3,.26],[[[205,150],[225,158],[245,165]],5,.2,.16],[[[76,163],[73,172],[78,180]],3.5,.6,.32],[[[28,167],[48,165],[66,167]],2.5,.2,.18]];json.dump(T,open(F+'kata.json','w'))
