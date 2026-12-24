# 肖像の線（読み取り値）→ guide.json。輪郭と眉は marks.json から
import json,glob
G={};M=json.load(open('fit/marks.json'))
for f in sorted(glob.glob('fit/lines*.txt')):
    for l in open(f):
        t=l.split()
        if not t: continue
        d={};k=None
        for w in t[1:]:
            try: q=float(w);d[k].append(q)
            except ValueError: k=w;d[k]=[]
        G[t[0]]={k:(v if k[0]=='i' else [v[j:j+2] for j in range(0,len(v),2)]) for k,v in d.items()}
        m=M[t[0]];g=G[t[0]];g['co']=m['c']
        for s in 'LR':
            b=m['b'+s];g['b'+s]=[[p[0],p[1]-p[2]/2] for p in b]+[[p[0],p[1]+p[2]/2] for p in b[::-1]]
X=json.load(open('fit/extra.json'))
for i,d in X.items():
    G[i].update(d); G[i]={k:v for k,v in G[i].items() if v is not None}
json.dump(G,open('fit/guide.json','w'));print(len(G),list(G['ishida']))
