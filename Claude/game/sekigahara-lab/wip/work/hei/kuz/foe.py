import json,sys,numpy as np; from collections import Counter
d,lo,hi,st=sys.argv[1],*map(int,sys.argv[2:5])
I={q['k']:q for f in __import__('os').listdir(d) if f[0]=='i' for q in json.load(open(f'{d}/{f}'))}
def pj(vp,X): h=np.array(vp).reshape(4,4).T@np.array([X[0],X[1]+1.15,X[2],1]); return ((h[0]/h[3]*.5+.5)*1920,(.5-h[1]/h[3]*.5)*1080,h[3])
S={}; K=[k for k in range(lo,hi,st) if k in I]
for k in K:
    A=json.load(open(f'{d}/a{k:04d}.json')); vp=I[k]['vp']; print(k,I[k]['n'],dict(Counter(a[3] for a in A if a[5]>=0)))
    for a in A:
        if a[5]<0 or a[3] in('gone','dead'): continue
        e=A[a[5]]; p=pj(vp,a); r=pj(vp,e)
        if min(p[2],r[2])<5 or p[2]>32: continue
        if 100<p[0]<1800 and 250<p[1]<820 and 60<r[0]<1860 and 250<r[1]<850: S.setdefault(a[6],[]).append((k,p,r,a[3],e[6]))
R=[(len(L),round(float(np.median([np.hypot(p[0]-r[0],p[1]-r[1]) for _,p,r,_,_ in L]))),round(float(np.median([p[2] for _,p,*_ in L])),1),i,L[0][0],L[-1][0],L[-1][3],len(set(x[4] for x in L)),tuple(round(v) for v in L[0][1][:2]),tuple(round(v) for v in L[0][2][:2])) for i,L in S.items()]
for x in sorted(R,key=lambda x:(-x[0],x[2]))[:14]: print(x)
