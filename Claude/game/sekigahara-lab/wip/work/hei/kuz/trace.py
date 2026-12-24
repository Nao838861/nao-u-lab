import json,sys
s,i,a,b=sys.argv[1],int(sys.argv[2]),float(sys.argv[3]),float(sys.argv[4]); D=json.load(open(f'log/dry/{s}.json')); F=D['F']; T0=D['brain'][0][1]-0 ; t0=3.395
for x in D['brain']:
    if i in (x[2],x[3]) and a-1<=(x[1]-6.12)*.75<=b: print(round((x[1]-6.12)*.75,2), x[:5] if x[0]=='pick' else x)
last=None
for k,f in enumerate(F):
    t=k*.1
    if not a<=t<=b: continue
    m={q[0]:q for q in f}; q=m.get(i); 
    if not q: continue
    e=m.get(q[5]); d=((q[1]-e[1])**2+(q[2]-e[2])**2)**.5 if e else -1
    if q[4]!=last or k%10==0: print(round(t,1),q[4],'pos',q[1:3],'相手',q[5],round(d,1),'nerve',q[8],'tired',q[9],'role',q[10],'type',q[6],'set',q[7],'mate',q[12],'clip',q[13],q[14],q[17])
    last=q[4]
