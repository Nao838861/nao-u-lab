# 判断の記録から、話になる兵を探す：近い敵を避けて選ぶ → 間合い → 打つ → 組になる
import json,sys
from collections import defaultdict
for s in sys.argv[1:]:
    D=json.load(open(f'log/dry/s{s}.json')); F=[{a[0]:a for a in f} for f in D['F']]; B=D['brain']; t0=B[0][1]; ev=defaultdict(list)
    print('種',s,'判断',len(B),'選ぶ',sum(b[0]=='pick' for b in B),{k:sum(b[0]=='act' and b[4]==k for b in B) for k in('duel','strike','threat')},'t0',t0)
    for b in B: ev[b[2]].append(b)
    R=[]
    for i,L in ev.items():
        for j,b in enumerate(L):
            if b[0]!='pick' or b[3]<0 or b[1]-t0<2 or b[4]<6: continue
            near=b[6][0]; ch=next(c for c in b[5] if c[0]==b[3])
            if near[0]==b[3] or near[3]==0 and near[2]==0 : continue      # いちばん近い相手を、理由があって選ばなかった
            seq=[(x[0] if x[0]!='act' else x[4],round(x[1]-b[1],1)) for x in L[j+1:j+8]]+[('相手:'+(x[4] if x[0]=='act' else x[0]),round(x[1]-b[1],1)) for x in ev.get(b[3],[]) if x[1]>b[1]][:2]
            du=next((x for x in L[j+1:] if x[0]=='duel'),None)
            if not du or du[1]-b[1]>14 or any(x[0]=='pick' for x in L[j+1:L.index(du)]): continue
            k=int((b[1]-t0)*10); a=F[min(k,len(F)-1)].get(i); 
            if not a: continue
            R.append((round(b[1]-t0,1),i,'選',b[3],'候補',b[4],'点',ch[6],'近い',near[0],'距離',near[1],'点',near[6],'理由',near[2:6],'選んだ距離',ch[1],seq[:5],du[4],'勝' if du[5] else '負','位置',a[1:3]))
    for r in sorted(R): print(r)
