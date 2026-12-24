import json
def ed(p,L):
    s=open(p,encoding='utf-8').read()
    for a,b in L:
        assert s.count(a)==1,(s.count(a),a[:70]);s=s.replace(a,b)
    open(p,'w',encoding='utf-8',newline='\n').write(s)
ed('n2/site/js/kao.js',[("ew: .44, ir: [.050, .024, .012], sw: [.42, .33, .235]","ew: .95, ir: [.075, .034, .014], sw: [.50, .36, .22]"),("sakon: [1.2, .4]","sakon: [1.2, .3]")])
F='D:/AI/Nao_u_BOT/GPT/.tmp/sekigahara-work/face/fit/';K=json.load(open(F+'ke.json'))
b=0
for g in K['sakon']:
    if g['s']=='br': g.update(g=[.0,.55],b=1.25,h=.75,lo=.45,n=[1700,1300][b],l=[.22,.5]);b+=1
    if g['s']=='mu': g.update(g=[-.9,.85],b=.62,lo=.12,c=9)
    if g['s']=='mi': g.update(g=[-.2,1.0],b=1.35,lo=.3)
json.dump(K,open(F+'ke.json','w'))
T=json.load(open(F+'kata.json'))
for w in T['sakon']['wx']:
    if w[0][0]==[94,277]: w[1:]=[2.4,1.8,1.6]
json.dump(T,open(F+'kata.json','w'))
