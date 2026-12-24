# 打ち合う2人の手前を、だれかの体や旗がどれだけふさぐかを測る
import json,sys,os,numpy as np
for d in sys.argv[1:]:
    I={q['k']:q for f in os.listdir(d) if f[0]=='i' for q in json.load(open(f'{d}/{f}'))}; R={}
    K=[k for k in sorted(I) if 872<=k<=950 and os.path.exists(f'{d}/a{k:04d}.json')]
    for k in K:
        A=json.load(open(f'{d}/a{k:04d}.json')); vp=np.array(I[k]['vp']).reshape(4,4).T
        def pj(x,y,z): h=vp@np.array([x,y,z,1]); return (h[0]/h[3]*.5+.5)*1920,(.5-h[1]/h[3]*.5)*1080,h[3]
        B=[(a,pj(a[0],a[1]+.9,a[2])) for a in A if a[3]!='gone']; 
        for i,(a,p) in enumerate(B):
            if a[3]!='duel' or a[5]<0 or not(200<p[0]<1700 and 330<p[1]<850 and p[2]>4): continue
            e=A[a[5]]; occ=0
            for (o,q) in((a,p),(e,pj(e[0],e[1]+.9,e[2]))):
                for b,s in B:
                    if b[6] in(a[6],e[6]) or s[2]<1.2 or s[2]>q[2]-.6 or b[3]=='dead': continue
                    r=1484/s[2]; w,h=.45*r,1.3*r
                    if abs(s[0]-q[0])<w+.2*1484/q[2] and -h*1.5<q[1]-s[1]<h: occ+=1; break
            R.setdefault((min(a[6],e[6]),max(a[6],e[6])),{})[k]=(occ,round(p[0]),round(p[1]),round(p[2],1))
    for p,L in sorted(R.items(),key=lambda x:-len(x[1])+sum(v[0] for v in x[1].values())/2)[:4]: print(d,p,'コマ',len(L),'/',len(K),'遮り',round(sum(v[0] for v in L.values())/2/len(L),2),list(L.values())[0],list(L.values())[-1],''.join(str(v[0]) for v in L.values()))
