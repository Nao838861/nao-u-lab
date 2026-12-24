import json,sys,glob
from collections import defaultdict
R=[]
for f in sys.argv[1:]:
    D=json.load(open(f)); F=[{a[0]:a for a in q} for q in D['F']]; B=D['brain']; ev=defaultdict(list)
    for b in B: ev[b[2]].append(b)
    T=lambda n:(n-6.12)/1.33333
    for i,L in list(ev.items()):
        for j,b in enumerate(L):
            if b[0]!='pick' or b[3]<0: continue
            t=T(b[1]); k=int(t*10)-1; 
            if k<15 or k+100>=len(F): continue
            h=[F[q].get(i) for q in range(k-15,k)]; 
            if any(x is None for x in h): continue
            near=b[6][0]; ch=next((c for c in b[5] if c[0]==b[3]),None)
            if ch is None or near[0]==b[3] or not (near[2] or near[3]): continue
            if h[-3][5]==near[0] or not all(i in F[q] for q in range(max(0,k-30),min(len(F),k+100))): continue
            du=next((x for x in ev[i]+ev[b[3]] if x[0]=='duel' and b[1]<x[1]<b[1]+14 and i in x[2:4]),None)
            if not du: continue
            same=b[3] in du[2:4]; win=(du[2]==i)==bool(du[5]); st=[x[4] for x in L[j+1:] if x[1]<du[1] and x[0]=='act']; rp=sum(x[0]=='pick' for x in L[j+1:] if x[1]<du[1])
            wait=sum(1 for q in range(max(0,k-40),k) if F[q].get(i) and F[q][i][4]=='support')/10
            rec=sum(1 for q in range(k,min(len(F),k+200)) if F[q].get(i) and F[q][i][4]=='recoil')/10
            R.append(((len(st)>0)*3+(same*6+win*2+min(wait,3)+(near[3]*2)+(du[4] in('d8','d1','d7','d3'))*2+(rec>0)*2-rp*3-(du[1]-b[1]<2.5)*2),f[-9:-5],round(t,1),i,h[-1][17],'種別',h[-1][6],h[-1][7],'待',wait,'選',ch,'近',near,'技',du[4],'勝' if win else '負','同じ相手' if same else '別の相手','組むまで',round((du[1]-b[1])*.75,1),st,'選直し',rp,'後退',rec,h[-1][1:3]))
R.sort(key=lambda r:-r[0]); [print(r) for r in R[:22]]
