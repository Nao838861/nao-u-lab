import json
X=json.load(open('fit/extra.json'));X['sakon']['cr']=9.4;json.dump(X,open('fit/extra.json','w'))
K=json.load(open('fit/ke.json'));k=K['sakon'];br=[g for g in k if g['s']=='br'];ma=[g for g in k if g['s']=='ma'];mu=[g for g in k if g['s']=='mu'][0]
br[0]['f'][0]=[[114,153],[116,146],[121,138]];br[0]['f'][1]=[[120,152.5],[125,145],[134,134]]
br[0].update(ra=.07,rt=.18);br[0]['d'][0]=.8;br[1].update(ra=.07)
for g,dy in zip(ma,(3,1.6)):
    g.update(b=.12,h=.12)
    for f in g['f']:
        for p in f: p[1]+=dy
mu.update(ra=.12,rt=.16,h=.25)
json.dump(K,open('fit/ke.json','w'))
