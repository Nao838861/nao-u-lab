# 3人の光：向き 96 の光で一枚ずつ描き、明暗の差（32×32 の升、log2 の RMS）を最小にする光を探す。肌の担当の base.py・saga.py と同じ解き方。結果は face/fit/hikari3.json
import os,sys,json,copy,numpy as np;sys.dont_write_bytecode=True
from PIL import Image,ImageDraw
from scipy.optimize import minimize
F='D:/AI/Nao_u_BOT/GPT/.tmp/sekigahara-work/face/';os.chdir(F)
n=96;i_=np.arange(n)+.5;y_=1-2*i_/n;p_=np.pi*(1+5**.5)*i_;q_=np.sqrt(1-y_*y_);DB=np.stack([q_*np.cos(p_),y_,q_*np.sin(p_)],1)
Wl=np.array([.2126,.7152,.0722]);lin=lambda c:np.where(c<=.04045,c/12.92,((c+.055)/1.055)**2.4)
CAM=lambda i:json.load(open('fit/fit.json'))[i]['c1']
def lobe(d,rgb,rad=12,m=7):
    a=np.cross(d,[0,1,.01]);a/=np.linalg.norm(a);b=np.cross(d,a);o=[]
    for k in range(m): r=np.tan(np.radians(rad))*np.sqrt((k+.5)/m);t=2.39996*k;v=d+a*r*np.cos(t)+b*r*np.sin(t);o.append([*(v/np.linalg.norm(v)).round(5).tolist(),*[c/m for c in rgb]])
    return o
def mask(i):
    import hikaku_masuku as h;return h.mask(i)
class S:
    def __init__(s,i):
        s.i=i;M=mask(i);s.w=np.asarray(M)/255.;s.box=M.getbbox();s.T=s.low(lin(np.asarray(Image.open(f'pc/{i}.jpg').convert('RGB').resize((480,558),Image.LANCZOS),float)/255)@Wl);s.ok=~np.isnan(s.T);s.t=s.T[s.ok]
        c=CAM(i);r=np.radians
        # カメラの軸（頭の座標で）：右・上・手前
        cy,sy,cp,sp,cr,sr=[f(r(a)) for a in c[:3] for f in(np.cos,np.sin)]
        def un(X,Y,Z): a=X*cr-Y*sr;b=X*sr+Y*cr;y=b*cp+Z*sp;z=-b*sp+Z*cp;return np.array([a*cy+z*sy,y,-a*sy+z*cy])
        s.r,s.u,s.v=un(1,0,0),un(0,1,0),un(0,0,1)
    def low(s,c,N=32):
        x0,y0,x1,y1=s.box;R=np.full((N,N),np.nan);c=c[y0:y1,x0:x1];q=s.w[y0:y1,x0:x1];h,z=q.shape
        for y in range(N):
            for x in range(N):
                g=np.s_[h*y//N:h*(y+1)//N,z*x//N:z*(x+1)//N];k=q[g].sum()
                if k>q[g].size*.4: R[y,x]=(c[g]*q[g]).sum()/k
        return R
PN=24 # 一回の描画（100秒で打ち切り）に収まるよう、96枚を4回に分ける
def make(i):
    J=[dict(id=i,cam=CAM(i),L=lobe(d,[2,2,2]),mode=0,bg=[0,0,0],me=1) for d in DB]
    for k in range(0,n,PN): json.dump(J[k:k+PN],open(f'fit/x/base_{i}_{k//PN}.json','w'))
def solve(i):
    s=S(i);IM=[Image.open(f'fit/x/base_{i}_{k}.jpg').convert('RGB') for k in range(n//PN)];cw,ch=IM[0].width//12,IM[0].height//(PN//12)
    f=lambda k:np.asarray(IM[k//PN].crop((k%12*cw,k%PN//12*ch,k%12*cw+cw,k%PN//12*ch+ch)).resize((480,558),Image.LANCZOS),float)/255
    B=np.stack([s.low(lin(f(k))@Wl) for k in range(n)])[:,s.ok]/2;t=s.t;SKY=B[DB[:,1]>0].mean(0)*2;GND=B[DB[:,1]<=0].mean(0)*2
    def mixw(d,k=60): w=np.exp(k*(DB@np.asarray(d)-1));return (B*(w/w.sum())[:,None]).sum(0)
    az=np.arange(-100,101,10);el=np.arange(-20,81,10);C=[(a,e,np.sin(np.radians(a))*np.cos(np.radians(e))*s.r+np.sin(np.radians(e))*s.u+np.cos(np.radians(a))*np.cos(np.radians(e))*s.v) for a in az for e in el];M=np.stack([mixw(c[2]) for c in C])
    def errs(P): g=t.mean()/P.mean(-1,keepdims=True);d=np.log2((P*g+.004)/(t+.004));return (d*d).mean(-1)
    res=[];LOW=np.array([9. if c[1]<-10 else 0. for c in C])
    for a,c in enumerate(C):
        if not(abs(c[0])<=90 and 10<=c[1]<=70): continue
        for f_ in(0,.1,.2,.35):
            for sk in(.2,.35,.5):
                for g in(0,.08,.2): e=errs(M[a]+f_*M+sk*SKY+g*GND)+LOW;j=int(e.argmin());res.append((float(e[j]),a,j,f_,sk,g))
    res.sort();out=[];seen=set()
    for q in res:
        if (q[1],q[2]) in seen: continue
        seen.add((q[1],q[2]))
        if len(out)>=25: break
        a,j=q[1:3];mx=lambda x:M[a]+abs(x[0])*M[j]+abs(x[1])*SKY+abs(x[2])*GND;o=minimize(lambda x:errs(mx(x))+.006*(np.log((abs(x[1])+.02)/.35))**2+.01*abs(x[2])+9*max(0,abs(x[0])-.8)**2,q[3:],method='Nelder-Mead');out.append((float(errs(mx(o.x))),a,j,*map(abs,o.x)))
    out.sort();q=out[0];P=M[q[1]]+q[3]*M[q[2]]+q[4]*SKY+q[5]*GND;g=float(np.exp(np.median(np.log(t/P))))
    def fg(x): P=np.exp(x)@B;g=t.mean()/P.mean();d=np.log2((P*g+.004)/(t+.004));w=2*d/np.log(2)*g/(P*g+.004)/len(t);z=(w@P)/P.mean()/len(t);return float((d*d).mean()),np.exp(x)*(B@w-z*B.sum(1))
    lo=minimize(fg,np.full(96,-3.),jac=True,method='L-BFGS-B',bounds=[(-12,4)]*96,options=dict(maxiter=600)).fun**.5
    TINT=dict(key=[1.06,1,.90],fill=[1.02,1,.95],sky=[.97,1,1.03],ground=[1.10,1,.86]);rgb=lambda k,z:[round(float(z*g*c),4) for c in np.array(TINT[k])/np.dot(TINT[k],Wl)]
    h=dict(key=dict(dir=C[q[1]][2].round(4).tolist(),az_el_camera=[float(z) for z in C[q[1]][:2]],rgb=rgb('key',1)),fill=dict(dir=C[q[2]][2].round(4).tolist(),az_el_camera=[float(z) for z in C[q[2]][:2]],rgb=rgb('fill',q[3])),sky=rgb('sky',q[4]),ground=rgb('ground',q[5]),meian=round(q[0]**.5,3),kagen=round(float(lo),3),hi=dict(hojo=round(q[3],3),sora=round(q[4],3),shita=round(q[5],3)))
    p='fit/hikari3.json';A=json.load(open(p)) if os.path.exists(p) else {};A[i]=h;json.dump(A,open(p,'w'),indent=1);print(i,'明暗の差',h['meian'],'下限',h['kagen'],'当',C[q[1]][:2],'補',C[q[2]][:2],h['hi'],'倍率',round(g,3))
if __name__=='__main__': [dict(make=make,solve=solve)[sys.argv[1]](i) for i in sys.argv[2:]]
