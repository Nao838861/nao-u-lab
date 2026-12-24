import json,sys,math
# 囲みを1つずつ追う：始まり、人数、結末（倒れる・逃げる・勝つ・抜け出す）、突いた者の順
for s in sys.argv[1:]:
    R=json.load(open(f'rec_t{s}.json')); ep={}; done=[]
    for f,row in enumerate(R):
        P={a[0]:a for a in row}; cur={}
        for a in row:
            if a[2]=='gang' and a[11] in P and P[a[11]][2]=='beset': cur.setdefault(a[11],[]).append(a[0])
        for v,L in cur.items():
            e=ep.setdefault(v,dict(v=v,f0=f,m=0,who=set(),thr=[],mn=9)); e['m']=max(e['m'],len(L)); e['who']|=set(L); e['f1']=f; p=P[v]; e['pos']=(p[5],p[6]); e['n']=len(L)
            for i in L:
                a=P[i]
                if a[8]>=0 and a[10]>.5 and a[9]<.12 and (not e['thr'] or e['thr'][-1][1]!=i or f-e['thr'][-1][0]>6): e['thr'].append((f,i,a[8]))
            q=[P[i] for i in L]+[p]; e['mn']=min([e['mn']]+[math.hypot(a[5]-b[5],a[6]-b[6]) for k,a in enumerate(q) for b in q[:k]])
        for v in [v for v in ep if v not in cur]:
            e=ep.pop(v); p=P.get(v); e['end']=p[2] if p else '消'; e['left']=sum(1 for i in e['who'] if i in P and P[i][2]=='dead'); done.append(e)
    for e in done+list(ep.values()):
        if e['f1']-e['f0']<25: continue
        x,z=e['pos']; print(f"種{s} v{e['v']} コマ{e['f0']*3}-{e['f1']*3} {e['m']}人 終{e.get('end','続')} 囲む側の倒れ{e.get('left')} 突き{len(e['thr'])} 突いた人数{len({t[1] for t in e['thr']})} 最小間隔{e['mn']:.2f} ({x:.1f},{z:.1f})")
