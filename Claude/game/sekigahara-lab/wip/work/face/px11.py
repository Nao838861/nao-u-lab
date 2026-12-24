import json
def ed(p,L):
    s=open(p,encoding='utf-8').read()
    for a,b in L:
        assert s.count(a)==1,(s.count(a),a[:70]);s=s.replace(a,b)
    open(p,'w',encoding='utf-8',newline='\n').write(s)
ed('n2/site/js/kao.js',[
 ("du = (nh - .5) * dr * 2 + (rn() - .5) * dr;","du = (nh - .5) * dr * 2 + (nu - u0) * tb + (rn() - .5) * dr * (1 - tb);"),
 ("ov = .75 } = G","ov = .75, tb = 0 } = G"),
 ("li = (lo + (1.2 - lo) * top) * br;","li = (lo + (1.2 - lo) * top) * br * (tb ? .35 + 1.3 * nh : 1);"),
])
ed('fit/fude.mjs',[("ov: g.ov }","ov: g.ov, tb: g.tb }")])
F='D:/AI/Nao_u_BOT/GPT/.tmp/sekigahara-work/face/fit/';K=json.load(open(F+'ke.json'))
for g in K['sakon']:
    if g['s']=='mu': g.update(c=24,tb=.8,n=3400,dr=.07,g=[-.5,.95],b=.85,lo=.10,z=3.6)
    if g['s']=='mi': g.update(c=24,tb=.7,b=1.6,dr=.12)
    if g['s']=='br': g.update(c=9,tb=.5)
json.dump(K,open(F+'ke.json','w'))
T=json.load(open(F+'kata.json'));T['sakon']['wx']+=[[[[62,351],[78,339],[98,333],[120,334],[146,344],[172,357]],3.6,0,.55]];json.dump(T,open(F+'kata.json','w'))
