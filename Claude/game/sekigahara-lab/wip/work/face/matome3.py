# python matome3.py <id…>  全部の回を、同じ範囲・同じ線・同じ目印で測り直して kiroku/<id>_trace.json へ
import json,os,re,sys,math,subprocess,numpy as np
from PIL import Image
import hikaku_masuku as hm
F='D:/AI/Nao_u_BOT/GPT/.tmp/sekigahara-work/face/';J=lambda p:json.load(open(p,encoding='utf-8')) if os.path.exists(p) else None
NAME={'uL':'上まぶた','uR':'上まぶた','dL':'下まぶた','dR':'下まぶた','iL':'虹彩','iR':'虹彩','bL':'眉','bR':'眉','aL':'鼻','aR':'鼻','ba':'鼻','se':'合わせ目','up':'唇の縁','lo':'唇の縁','co':'輪郭','fL':'法令線','fR':'法令線','jw':'下顎の縁','ea':'耳'}
def segd(q,L):
    m=1e9
    for a,b in zip(L,L[1:]):
        dx,dy=b[0]-a[0],b[1]-a[1];l=dx*dx+dy*dy or 1;t=max(0,min(1,((q[0]-a[0])*dx+(q[1]-a[1])*dy)/l));m=min(m,math.hypot(q[0]-a[0]-dx*t,q[1]-a[1]-dy*t))
    return m
dens=lambda L,n=6:[[a[0]+(c[0]-a[0])*t/n,a[1]+(c[1]-a[1])*t/n] for a,c in zip(L,L[1:]) for t in range(n)]+[L[-1]]
lin=lambda c:np.where(c<=.04045,c/12.92,((c+.055)/1.055)**2.4)
def meian(i,a,b,N=32):
    M=hm.mask(i);w=np.asarray(M)/255.;x0,y0,x1,y1=M.getbbox();R=lambda f:lin(np.asarray(Image.open(f).convert('RGB').resize((480,558),Image.LANCZOS),float)/255)
    def low(c):
        O=np.full((N,N),np.nan);c=c[y0:y1,x0:x1];q=w[y0:y1,x0:x1];h,z=q.shape
        for y in range(N):
            for x in range(N):
                s=np.s_[h*y//N:h*(y+1)//N,z*x//N:z*(x+1)//N];k=q[s].sum()
                if k>q[s].size*.4: O[y,x]=(c[s]*q[s]).sum()/k
        return O
    A,B=R(a),R(b);Y=np.array([.2126,.7152,.0722]);la,lb=low(A@Y),low(B@Y);g=np.nanmean(la)/np.nanmean(lb);d=np.log2((lb*g+.004)/(la+.004));ca,cb=[np.stack([low(q[...,k]) for k in range(3)],-1) for q in(A,B)];ch=lambda c:c/(c.sum(-1,keepdims=True)+1e-6)
    return round(float(np.nanmean(d*d)**.5),3),round(float(np.nanmean(np.linalg.norm(ch(cb)-ch(ca),axis=-1)**2)**.5),4)
for i in sys.argv[1:]:
    G=J(F+'fit/guide.json')[i];O=[];K=F+f'kiroku/{i}/'
    for d in sorted(os.listdir(K)):
        P=K+d+'/'
        if not re.match(r'\d\d_',d) or not os.path.isdir(P) or 'shippai' in d or not os.path.exists(P+'kao.js'): continue
        t=P+'sen_onaji.json';subprocess.run(['node',F+'fit/ev.mjs',P+'kao.js',P+'fit.json',i,t],capture_output=True);E=J(t)[i];sc=E['cam'][3];L=E['lines'];T={}
        for k,v in G.items():
            if k not in NAME or not L.get(k): continue
            if k[0]=='i': T.setdefault(NAME[k],[]).append(max(math.hypot(v[0]-L[k][0],v[1]-L[k][1]),abs(v[2]-L[k][2]))/sc*1000);continue
            c=k in('bL','bR');T.setdefault(NAME[k],[]).extend(segd(q,L[k]+([L[k][0]] if c else []))/sc*1000 for q in dens(v+[v[0]] if c else v))
        m,ch=meian(i,P+'0_shozo.jpg',P+'3d.jpg');sp=J(P+'spec.json');h=None
        if sp and 'L' in sp[0]: q=np.array(sp[0]['L']);w=q[:,3:].sum(1);h={'gokei':q[:,3:].sum(0).round(3).tolist(),'muki':((q[:,:3]*w[:,None]).sum(0)/w.sum()).round(3).tolist()}
        O.append(dict(kai=d,cam=E['cam'],mm={k:dict(tyuo=round(float(np.median(v)),2),p90=round(float(np.percentile(v,90)),2)) for k,v in T.items()},meian=m,sikido=ch,hikari=h,sen=L))
    json.dump(dict(id=i,setsumei='全部の回を、最後のガイド・同じ目印・同じ範囲（庇の下から顎まで）で測り直した値。mm は中央値と90%値。meian は露出をそろえた32×32の升の明暗の差（log2 の RMS）。hikari が変わった回の前後は、明暗の差に光の違いも入る',shozo=G,kai=O),open(F+f'kiroku/{i}_trace.json','w',encoding='utf-8'),ensure_ascii=False)
    print('==',i)
    for e in O: print(e['kai'],'明暗',e['meian'],'色度',e['sikido'],' '.join(f"{k}{v['tyuo']}/{v['p90']}" for k,v in e['mm'].items()),'光',e['hikari'] and e['hikari']['muki'])
