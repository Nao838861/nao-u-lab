import json,sys,numpy as np
from scipy.optimize import least_squares
from scipy.spatial import ConvexHull
from sen import G
G={k:([np.array(q,float) for q in v] if k=='dan' else np.array(v,float)) for k,v in G.items()}
FIT=json.load(open('../../face/fit/fit.json',encoding='utf-8'))['sakon']['c1']
CW,CX,CY=378.7/480,155.2,170.0
r=np.pi/180
def proj(p,c=FIT):
    p=np.atleast_2d(p)/1000; ya,pt,ro=c[0]*r,c[1]*r,c[2]*r; x=p[...,0];y=p[...,1];z=p[...,2]-.05
    X=x*np.cos(ya)-z*np.sin(ya);Z0=x*np.sin(ya)+z*np.cos(ya);Y=y*np.cos(pt)-Z0*np.sin(pt);Z=y*np.sin(pt)+Z0*np.cos(pt);w=1.5/(1.5-Z)*c[3]
    return np.stack([(c[4]+(X*np.cos(ro)+Y*np.sin(ro))*w)*CW+CX,(c[5]-(-X*np.sin(ro)+Y*np.cos(ro))*w)*CW+CY],-1)
MM=1000/(FIT[3]*CW)   # 肖像の1画素が何 mm か
def rot(q):  # 兜だけの小さな向き（度）。中心は (0,60,0)
    a,b,c=np.array(q)*r; Rx=np.array([[1,0,0],[0,np.cos(a),-np.sin(a)],[0,np.sin(a),np.cos(a)]]);Ry=np.array([[np.cos(b),0,np.sin(b)],[0,1,0],[-np.sin(b),0,np.cos(b)]]);Rz=np.array([[np.cos(c),-np.sin(c),0],[np.sin(c),np.cos(c),0],[0,0,1]]);return Ry@Rx@Rz
C0=np.array([0,60,0.])
def seg(P,L):
    A=L[:-1];D=L[1:]-A;l=(D**2).sum(1)+1e-9;t=np.clip(((P[:,None]-A[None])*D[None]).sum(2)/l,0,1);q=A[None]+t[...,None]*D[None]-P[:,None];d=(q**2).sum(2);i=d.argmin(1);return q[np.arange(len(P)),i]
def hullray(px,T,O):
    h=px[ConvexHull(px).vertices];h=np.vstack([h,h[:1]]);o=[]
    for t in T:
        d=t-O;n=np.hypot(*d);d=d/n;s=(h-O)@np.array([-d[1],d[0]]);f=(h-O)@d;b=0
        for i in range(len(h)-1):
            if s[i]*s[i+1]<=0 and s[i]!=s[i+1]:
                k=s[i]/(s[i]-s[i+1]);b=max(b,f[i]+(f[i+1]-f[i])*k)
        o.append(b-n)
    return np.array(o)
al=np.linspace(-np.pi,np.pi,121)
N0=dict(rx=0,ry=0,rz=0,tx=0, a=95,b=112,cz=-8,y0=75,h=118,e=2.0,f=0., A=74,o0=6,o1=12,d0=8,d1=10, oa=6,  Wa=175,Wb=140,wz=-20,wy=-65,wt=0, sc=0,fa0=60,fa1=70, q2=0,q3=0,t2=0,x2=0,fs=0,g=0,t3=0,u1=0,t4=0)
K=list(N0)
S0=dict(rx=8,ry=1.6,rz=6,tx=8,a=12,b=5,cz=12,y0=15,h=15,e=.5,f=.3,A=15,o0=6,o1=8,d0=8,d1=8,oa=4,Wa=20,Wb=3,wz=8,wy=25,wt=15,sc=6,fa0=20,fa1=20,q2=.05,q3=.03,t2=10,x2=10,fs=3,g=.3,t3=15,u1=8,t4=12)
def build(v):
    R=rot([v['rx'],v['ry'],v['rz']]);T=lambda p:(np.asarray(p)-C0)@R.T+C0+[v['tx'],0,0]
    t=np.linspace(0,1,15);th=t*np.pi/2;rr=np.cos(th)**(2/v['e'])*(1+v['f']*np.sin(2*th)*.15);yy=np.sin(th)**(2/v['e'])
    B=np.array([[v['a']*q*np.sin(x),v['y0']+v['h']*y,v['cz']+v['b']*q*np.cos(x)] for q,y in zip(rr,yy) for x in al[::3]])
    ring=lambda g:np.stack([(v['a']+g)*np.sin(al),0*al+v['y0'],v['cz']+(v['b']+g)*np.cos(al)],-1)
    A=np.linspace(-1,1,41)*v['A']*r;br=np.stack([(v['a']+v['o0']+v['o1']*np.cos(A))*np.sin(A),v['y0']-(v['d0']+v['d1']*np.cos(A)),v['cz']+(v['b']+v['o0']+v['o1']*np.cos(A))*np.cos(A)],-1)
    def sk(k,a):
        m=1+k*(v['q2']*np.cos(2*a)+v['q3']*np.cos(3*a))
        q=k+v['sc']*k*(1-k)/100;ax=v['a']+v['oa']+(v['Wa']-v['a']-v['oa'])*q;bz=v['b']+v['oa']+(v['Wb']-v['b']-v['oa'])*q;cz=v['cz']+(v['wz']-v['cz'])*k;return np.stack([ax*m*np.sin(a)+v['x2']*k,v['y0']+(v['wy']-v['y0'])*k+k*(v['wt']*(np.cos(a)+.3)+v['t2']*np.cos(2*a)+v['t3']*np.cos(3*a)+v['t4']*np.cos(4*a)+v['u1']*np.sin(a)),cz+bz*m*np.cos(a)],-1)
    fr=lambda k,s=1:(v['fa0']+(v['fa1']-v['fa0'])*k+s*v['fs']*k)*r
    return T,B,ring,br,sk,fr
def res(x,det=0):
    v={k:N0[k]+x[i]*S0[k] for i,k in enumerate(K)};T,B,ring,br,sk,fr=build(v);P=lambda p:proj(T(p));o={}
    o['鉢の外形']=hullray(P(B),G['hachi'],np.array([360,190.]));o['鉢の下端']=seg(G['koshi'],P(ring(2)));o['庇の下縁']=seg(G['hisashi'],P(br));o['庇の端']=(P(br)[0]-G['hisashi'][0])*.6
    ks=np.linspace(0,1,13)
    side=[sk(k,np.linspace(fr(k),2*np.pi-fr(k,-1),61)) for k in ks];allp=np.vstack([P(np.vstack(side)),P(ring(6))]);O=np.array([375,400.])
    o['錣の外形']=np.r_[hullray(allp,G['shiS'],O),hullray(allp,G['shiSL'],O)]
    o['裾の輪']=seg(G['suso'],P(side[-1]))
    o['前の端']=np.vstack([seg(G['maeR'],P(np.array([sk(k,fr(k)) for k in ks]))),seg(G['maeL'],P(np.array([sk(k,-fr(k,-1)) for k in ks])))])
    o['角']=np.vstack([P(sk(1.,fr(1.)))-G['maeR'][-1],P(sk(1.,-fr(1.,-1)))-G['maeL'][-1]])
    o['段の線']=.7*np.vstack([seg(q,P(sk((lambda k:k+v['g']*k*(1-k))((i+1)/6),np.linspace(fr(0),np.pi,40)))) for i,q in enumerate(G['dan'])])
    if det:return v,o
    return np.concatenate([np.ravel(q) for q in o.values()]+[x*1.6])
mag=lambda q:np.abs(q) if q.ndim==1 else np.hypot(q[...,0],q[...,1])
if __name__=='__main__':
    s=least_squares(res,np.zeros(len(K)),loss='soft_l1',f_scale=4,max_nfev=150);v,o=res(s.x,1)
    json.dump({'c1':FIT,'v':{k:float(q) for k,q in v.items()}},open('kai1.json','w'))
    print('c1',np.round(FIT,2),'1px=%.3f mm'%MM);print({k:round(float(q),2) for k,q in v.items()})
    for k,q in o.items(): m=mag(q)*MM;print(k,'中央 %.2f  最大 %.2f mm'%(np.median(m),m.max()))
