# 手を一から作る。骨格（指ごとの節の長さと太さ）→ 持つ物の太さに触れるまで各関節を曲げる → 距離関数でなめらかに肉付け → 面にする
# 左手、骨 LHA の休止位置の座標。D 指先へ、P 掌の側へ、L 親指の側へ。握る物の軸は D=.075 P=0 を L の向きに通る
import numpy as np, sys
from skimage.measure import marching_cubes
C=np.array([.075,0.])               # 握る物の中心 (D,P)
FING={'index':([.0835,-.0285],.0255,[.041,.0245,.0215],[.0104,.0092,.0084,.0068]),
      'middle':([.0870,-.0300],.0045,[.0445,.0280,.0225],[.0106,.0095,.0086,.0070]),
      'ring':([.0835,-.0285],-.0160,[.0415,.0265,.0225],[.0100,.0089,.0081,.0066]),
      'pinky':([.0760,-.0255],-.0345,[.0325,.0190,.0195],[.0090,.0079,.0071,.0059])}
def seg2(c,a,b): t=np.clip(((c-a)@(b-a))/((b-a)@(b-a)),0,1); return np.linalg.norm(c-(a+(b-a)*t))
def curl(m,ls,rs,R):
    a=np.array(m,float); th=-10.; pts=[a]; ang=[]; lim=[96,108,72]
    for i,l in enumerate(ls):
        r=(rs[i]+rs[i+1])/2; best=th
        for d in np.arange(0 if i else -12,lim[i],.5):
            t=np.radians(th+d); b=a+l*np.array([np.cos(t),np.sin(t)])
            if seg2(C,a,b)<=R+r-.0006: best=th+d; break
            best=th+d
        ang.append(best-th); th=best; t=np.radians(th); a=a+l*np.array([np.cos(t),np.sin(t)]); pts.append(a)
    return np.array(pts),ang
def smin(a,b,k): h=np.clip(.5+.5*(b-a)/k,0,1); return b*(1-h)+a*h-k*h*(1-h)
def cone(p,a,b,ra,rb,fl=1.):          # 太さの変わる丸棒。fl は掌と甲の向きの扁平
    a=np.asarray(a,float); b=np.asarray(b,float); ab=b-a; t=np.clip(((p-a)@ab)/(ab@ab),0,1); q=p-(a+t[:,None]*ab); return np.sqrt(q[:,0]**2+(q[:,1]/fl)**2*1+q[:,2]**2)-(ra+(rb-ra)*t) if fl!=1 else np.linalg.norm(q,axis=1)-(ra+(rb-ra)*t)
def ell(p,c,r): r=np.asarray(r); q=(p-np.asarray(c)); k0=np.linalg.norm(q/r,axis=1); k1=np.linalg.norm(q/(r*r),axis=1); return k0*(k0-1)/np.maximum(k1,1e-9)
def build(R,h=.0024,name='h'):
    J={}
    for n,(m,lat,ls,rs) in FING.items():
        q,ang=curl(m,ls,rs,R); sp={'index':-.002,'middle':0,'ring':.0015,'pinky':.004}[n]; J[n]=(np.array([[d,p,lat+sp*i/3] for i,(d,p) in enumerate(q)]),rs); print(name,n,[round(a) for a in ang])
    k=R+.0095
    # 親指：柄を掌の側から押さえ、人差し指の先へ重ねる
    th=[np.array([.016,-.006,.021]),np.array([.047,.0035,.0425]),np.array([.0690,k*.86,.0455]),np.array([.0905,k+.0045,.0300])]; tr=[.0150,.0118,.0102,.0078]
    def own(p,q,rs):                     # 指一本だけの形（爪はこの面に沿わせる）
        s=None
        for i in range(len(rs)-1): d=cone(p,q[i],q[i+1],rs[i],rs[i+1]); s=d if s is None else smin(s,d,.003)
        return s
    def f(p):
        fing=None
        for n,(q,rs) in J.items():
            s=None
            for i in range(3):
                d=cone(p,q[i],q[i+1],rs[i],rs[i+1]*(1. if i<2 else 1.)); s=d if s is None else smin(s,d,.0028)
            tip=q[3]; pad=(q[3]*.62+q[2]*.38); s=smin(s,np.linalg.norm(p-pad,axis=1)-rs[3]*1.16,.003)
            s=smin(s,np.linalg.norm(p-(q[1]),axis=1)-rs[1]*.99,.003)
            for i in (0,1):             # 節と節のあいだの肉。掌の側へふくらむ
                m=(q[i]+q[i+1])/2; c=np.array([C[0],C[1],m[2]])-m; c/=np.linalg.norm(c)+1e-9; m=m+c*(.0012 if i else .0016); ax_=(q[i+1]-q[i]); l=np.linalg.norm(ax_); ax_/=l; s=smin(s,cone(p,m-ax_*l*.22,m+ax_*l*.22,(rs[i]+rs[i+1])/2*1.05,(rs[i]+rs[i+1])/2*1.02),.005)
            fing=(n,s) if fing is None else ('',smin(fing[1],s,.0011))
        fg=fing[1]; pal=None
        for n,(q,rs) in J.items():       # 中手骨と掌の肉
            L=q[0][2]; w=np.array([.004,-.004,L*.50]); d=cone(p,w,q[0]+np.array([-.004,.0015,0]),.0150,.0128 if n!='pinky' else .0112); pal=d if pal is None else smin(pal,d,.012)
        pal=smin(pal,ell(p,[.044,.0035,.0265],[.033,.0135,.0165]),.012)   # 母指球
        pal=smin(pal,ell(p,[.043,.0015,-.0265],[.034,.0120,.0125]),.012)  # 小指球
        q=p-np.array([0,0,0]); t=np.clip(-p[:,0]/.062,0,1); wr=np.sqrt((p[:,1]/(.0195-.0015*t))**2+(p[:,2]/(.0275-.002*t))**2); wr=(wr-1)*(.0195-.0015*t); wr=np.maximum(wr,np.maximum(p[:,0]-.012,-.062-p[:,0]))
        pal=smin(pal,wr,.016)
        for n,(q,rs) in J.items():       # 甲の腱と、拳の頭
            m=q[0]; pal=smin(pal,cone(p,[.012,-.0155,m[2]*.45],m+np.array([-.006,-.0088,0]),.0016,.0024),.006); pal=smin(pal,np.linalg.norm(p-(m+np.array([.001,-.0035,0])),axis=1)-rs[0]*.98,.007)
        pal=np.maximum(pal,-(np.sqrt((p[:,0]-C[0])**2+(p[:,1]-C[1])**2)-(R-.0006))) # 掌は握る物の形に沿ってへこむ
        o=smin(pal,fg,.0045); s=None
        for i in range(3): d=cone(p,th[i],th[i+1],tr[i],tr[i+1]); s=d if s is None else smin(s,d,.004)
        s=smin(s,np.linalg.norm(p-(th[3]*.6+th[2]*.4)-np.array([0,-.0012,0]),axis=1)-tr[3]*1.22,.004)
        # 親指の付け根は掌と、先のほうは指と混ざらない
        a=smin(o,s,.010); b=smin(o,s,.0010); g=np.clip((p[:,0]-.040)/.018,0,1); return a*(1-g)+b*g
    lo=np.array([-.064,-.052,-.052]); hi=np.array([.130,.058,.066]); n=np.ceil((hi-lo)/h).astype(int); ax=[lo[i]+h*np.arange(n[i]+1) for i in range(3)]; G=np.stack(np.meshgrid(*ax,indexing='ij'),-1).reshape(-1,3)
    v,t,_,_=marching_cubes(f(G).reshape([len(a) for a in ax]),0,spacing=(h,)*3); v=v+lo; e=2e-4
    grad=lambda x: np.stack([f(x+np.eye(3)[i]*e)-f(x-np.eye(3)[i]*e) for i in range(3)],1)/(2*e)
    for _ in range(3): g=grad(v); v=v-g*(f(v)/np.maximum((g*g).sum(1),.2))[:,None]
    keep=np.array([(v[q][:,0].max()>-.0605) for q in t]); t=t[keep]; g=grad(v); nn=g/np.maximum(np.linalg.norm(g,axis=1),1e-6)[:,None]
    ao=np.clip(f(v+nn*.007)/.007,0,1)*.55+np.clip(f(v+nn*.016)/.016,0,1)*.45
    # 肌：関節と指先は赤く、甲の皺は暗く、掌は明るい
    base=np.array([.318,.188,.122])*.80; col=np.tile(base,(len(v),1)); red=np.zeros(len(v)); wr=np.zeros(len(v))
    for n_,(q,rs) in J.items():
        for i in range(4): d=np.linalg.norm(v-q[i],axis=1); red=np.maximum(red,np.exp(-(d/(rs[min(i,3)]*1.25))**2)*(1. if i in(0,1,3) else .6))
        for i in (1,2): # 節の横皺
            ax_=(q[i+1]-q[i-1]); ax_/=np.linalg.norm(ax_); s=(v-q[i])@ax_; d=np.linalg.norm(v-q[i],axis=1); wr+=np.exp(-(d/(rs[i]*1.3))**2)*(.5+.5*np.cos(s/.0011))*.5
    col=col*(1+red[:,None]*np.array([.13,-.06,-.07])); palm=np.clip(nn[:,1]*1.4-.2,0,1)[:,None]; col=col*(1+palm*np.array([.12,.10,.10])); col=col*(1-.22*np.clip(wr,0,1))[:,None]; col=col*(.34+.66*ao)[:,None]
    V=[v];N=[nn];CO=[col];T=[t];o=len(v); GL=[np.full(len(v),25)]
    ok=[(n_,q[2],q[3],rs[3],None) for n_,(q,rs) in J.items()]+[('thumb',th[2],th[3],tr[3]*1.05,1)]
    for n_,a,b,r,tm in ok:
        fo=(lambda x,q=J[n_][0],rs=J[n_][1]: own(x,q[1:],rs[1:])) if tm is None else (lambda x: own(x,np.array(th[1:]),tr[1:])) # 爪
        d=(b-a)/np.linalg.norm(b-a); 
        if tm is None: w=np.array([0,0,1.]); up=np.cross(w,d); up=up if up@(b-np.array([C[0],C[1],b[2]]))>0 else -up
        else: up=np.array([.10,.97,.12]); up-=d*(up@d); up/=np.linalg.norm(up)
        w=np.cross(d,up); W=r*(.80 if tm is None else .92); Ln=r*(1.35 if tm is None else 1.5); nu,nv=6,6; pts=[]
        for j in range(nv+1):
            for i in range(nu+1):
                x=i/nu*2-1; y=j/nv*2-1; xx=x*np.sqrt(max(0,1-.32*y*y)); pts.append(b+d*(-r*.22+Ln*.50*y)+w*W*xx+up*r*1.6)
        pts=np.array(pts)
        for _ in range(24): pts=pts-up*(fo(pts)-(.0004))[:,None]*.8
        g=np.stack([fo(pts+np.eye(3)[i]*e)-fo(pts-np.eye(3)[i]*e) for i in range(3)],1); g/=np.maximum(np.linalg.norm(g,axis=1),1e-6)[:,None]; q0=[]
        for j in range(nv):
            for i in range(nu): k0=j*(nu+1)+i; q0+=[[k0,k0+1,k0+nu+1],[k0+1,k0+nu+2,k0+nu+1]]
        q0=np.array(q0); fn=np.cross(pts[q0[0,1]]-pts[q0[0,0]],pts[q0[0,2]]-pts[q0[0,0]]); q0=q0 if fn@up>0 else q0[:,::-1]
        yy=np.repeat(np.arange(nv+1),nu+1)/nv; c=np.array([.40,.245,.185])*(1+.0*yy[:,None]); c=c*(1+np.where(yy>.9,.25,0)[:,None]); V.append(pts);N.append(g);CO.append(c);T.append(q0+o);GL.append(np.full(len(pts),40)); o+=len(pts)
    v=np.concatenate(V);nn=np.concatenate(N);col=np.concatenate(CO);t=np.concatenate(T);gl=np.concatenate(GL)
    use=np.unique(t); mp=np.full(len(v),-1); mp[use]=np.arange(len(use)); v,nn,col,gl=v[use],nn[use],col[use],gl[use]; t=mp[t]
    # 向きをそろえる（座標の入れ替えで裏返る）
    P=np.stack([.200-v[:,1],.79-v[:,0],v[:,2]],1); NN=np.stack([-nn[:,1],-nn[:,0],nn[:,2]],1); f0=np.cross(P[t[:,1]]-P[t[:,0]],P[t[:,2]]-P[t[:,0]]); bad=(f0*NN[t].mean(1)).sum(1)<0; t[bad]=t[bad][:,::-1]
    bw=np.clip((-v[:,0]+.004)/.030,0,1); bw=bw*bw*(3-2*bw)
    print(name,'頂点',len(P),'三角形',len(t)); return dict(p=P,n=NN,c=col,gl=gl,bw=bw,ix=t)
if __name__=='__main__':
    k=sys.argv[1]; R,h=dict(A=(.0150,.0050),B=(.0098,.0036),C=(.0150,.0036))[k]; m=build(R,h,name=k); np.savez('hand/%s.npz'%k,**m)
