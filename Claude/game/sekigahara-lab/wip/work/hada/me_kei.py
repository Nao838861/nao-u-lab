import json,numpy as np,hs2
from collections import Counter,defaultdict
d=json.load(open('hikari/suki/kit.json'));V=np.array(d['v']);F=np.array(d['f']);_,v,r,u=hs2.cam_axes('sakon')
P=V[:,1:4]*1000;hd=(V[:,5]<.5)&(abs(V[:,7]-.25)<.01);ey=(V[:,5]<.5)&(abs(V[:,7]-.45)<.01)
# 位置で溶接して縁の辺を探す
key=[tuple(k) for k in P.round(2)];ids={};w=np.array([ids.setdefault(k,len(ids)) for k in key]);f=w[F[hd[F].all(1)]];E=Counter()
for t in f:
    for a,b in((0,1),(1,2),(2,0)): E[tuple(sorted((t[a],t[b])))]+=1
Q=np.zeros((len(ids),3));Q[w]=P;bd=[e for e,n in E.items() if n==1];G=defaultdict(list)
for a,b in bd: G[a].append(b);G[b].append(a)
seen=set();loops=[]
for s in G:
    if s in seen: continue
    st=[s];c=[]
    while st:
        x=st.pop()
        if x in seen: continue
        seen.add(x);c.append(x);st+=G[x]
    loops.append(np.array(c))
