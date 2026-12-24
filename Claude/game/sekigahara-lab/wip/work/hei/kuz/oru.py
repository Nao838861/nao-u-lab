import json,sys,numpy as np
n,k,uid=sys.argv[1],int(sys.argv[2]),sys.argv[3]; m=json.load(open(f'{n}/meta.json')) if len(sys.argv)<5 else json.load(open('K/meta.json')); P=np.fromfile(f'{n}/g{k:04d}.bin','f4').reshape(-1,8); u=[q['id'] for q in m['units']].index(uid)
E=[i for i,c in enumerate(m['co']) if m['units'][c[0]]['side']!=m['units'][u]['side'] and P[i,3]>8 and P[i,7]>4]
R=[(round(float(min(np.hypot(P[E,0]-P[i,0],P[E,2]-P[i,2])))),i,round(float(P[i,0])),round(float(P[i,2])),round(float(P[i,3])),c[2]) for i,c in enumerate(m['co']) if c[0]==u and P[i,7]>4]
print(sorted(R)[:14])
