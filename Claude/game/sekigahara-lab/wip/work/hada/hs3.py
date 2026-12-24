# 肖像の光を解く： python hs3.py ids 。向きは法線だけで探し（庇の形の違いに引きずられない）、強さは影と遮蔽を入れて解く
import sys,json,numpy as np
from hs2 import *
import hs
def rob(R,k=4.): s=1.48*np.median(abs(R))+1e-6; return np.clip(1-(R/(k*s))**2,0,1)**2,s
PS=float(__import__("os").environ.get("PS","20"))
PRI=np.array([[0,0,0,0],[-.1,.5,0,0],[-.45,0,1,0],[-.12,0,0,.6]]) # 空の光は当たる光の .45、下からは .2 を目安に、画の側の根拠が弱い時だけ引き寄せる
def solve(id):
    X=prep(id);I=X['I'];Y=I@[.25,.6,.15];n=X['n'];D=X['D'];dirs=X['dirs'];view,right,up=X['ax'];N=len(Y)
    # 法線の向きごとに数をそろえる重み（広い頬に偏らせない）
    a=np.degrees(np.arctan2(n@right,n@view));e=np.degrees(np.arcsin(np.clip(n@up,-1,1)));b=(np.round(a/15)*100+np.round(e/15)).astype(int);u,inv,cnt=np.unique(b,return_inverse=True,return_counts=True);W0=1/np.sqrt(np.maximum(cnt[inv],12));W0/=W0.mean()
    # 当たる向きは半球の見え（遮られ方）で 6 割ほど効かせる
    vis=(D/np.maximum(n@dirs.T,.15)).clip(0,1);front=n@dirs.T>.15;ao=(D.sum(1)/np.maximum(n@dirs.T,0).sum(1)).clip(.1,1)
    sky=(.5+.5*n[:,1])*ao;gnd=(.5-.5*n[:,1])*ao
    lam=lambda l,s=.30:(lambda x:np.where(x>s,x,np.where(x<-s,0,(x+s)**2/(4*s))))(n@l)
    yn=Y/np.median(Y);best=[];wt=np.ones(N)
    az=np.arange(-100,101,10);el=np.arange(-10,81,10)
    yk=lambda c:abs(c[0])<=80 and 10<=c[1]<=70;cd=[(p,q,(np.sin(np.radians(p))*np.cos(np.radians(q)))*right+np.sin(np.radians(q))*up+np.cos(np.radians(p))*np.cos(np.radians(q))*view) for p in az for q in el]
    K=np.stack([lam(c[2]) for c in cd],1)
    for it in range(5):
        w=wt*W0/np.maximum(yn,.25)**.8;Kw=K*w[:,None];S=np.stack([sky,gnd],1)*w[:,None];b=yn*w;res=[];G=Kw.T@Kw;g=Kw.T@b;C=Kw.T@S;GS=S.T@S;gS=S.T@b;bb=b@b;lamb=.01*N
        for i in range(len(cd)):
            if not yk(cd[i]): continue
            for j in range(len(cd)):
                if cd[i][2]@cd[j][2]>.5: continue
                A=np.array([[G[i,i],G[i,j],*C[i]],[G[i,j],G[j,j],*C[j]],[C[i,0],C[j,0],*GS[0]],[C[i,1],C[j,1],*GS[1]]])+np.diag([0,lamb*4,lamb*PS,lamb*PS]);r=np.array([g[i],g[j],*gS]);act=[0,1,2,3];x=np.zeros(4)
                while act:
                    s=np.linalg.solve(A[np.ix_(act,act)],r[act])
                    if (s>=-1e-9).all(): x[act]=s;break
                    act=[t for t,q in zip(act,s) if q>0]
                if x[0]>=x[1]: res.append((bb-2*x@r+x@A@x,i,j,x))
        res.sort(key=lambda t:t[0]);E0,i,j,x=res[0];pr=np.stack([K[:,i],K[:,j],sky,gnd],1)@x;wt,sg=rob((yn-pr)/np.maximum(yn,.25)**.8)
    # 同じくらい合う向きの中から、兜の庇や鼻の影まで入れて最も合うものを選ぶ
    KD=lambda l:(lambda q:(D[:,q]).mean(1))(np.argsort(-(dirs@l))[:7]);kd={}
    r2=[]
    for t in [t for t in res if t[0]<E0*1.12][:400]:
        i,j=t[1],t[2]
        for q in(i,j):
            if q not in kd: kd[q]=KD(cd[q][2])
        A=np.stack([kd[i],kd[j],sky,gnd],1);w=W0/np.maximum(yn,.25)**.8;x=nnls(np.vstack([A*w[:,None],PRI*np.sqrt(N)*.45]),np.append(yn*w,[0]*4))[0];q=(yn-A@x)*w;sg=1.48*np.median(abs(q));r2.append((float(np.minimum(q*q,(3*sg)**2).mean()),i,j,x))
    r2.sort(key=lambda t:t[0]);print('影入り',[(round(t[0],4),cd[t[1]][:2],cd[t[2]][:2]) for t in r2[:4]]);_,i,j,x=r2[0]
    near=[cd[t[1]][2] for t in r2 if t[0]<r2[0][0]*1.05];dev=np.degrees(np.arccos(np.clip(np.array(near)@cd[i][2],-1,1))).max();l,l2=cd[i][2],cd[j][2]
    # 強さと色：色ごとに。遮蔽は見えの地図から。光の色と地の色は、影の側と日の側の色の差で分ける
    F=np.stack([kd[i],kd[j],sky,gnd],1);TINT=np.array([[1.06,1.,.90],[1.02,1.,.95],[.97,1.,1.03],[1.10,1.,.86]]);al=ALB.copy();am=x*np.median(Y)/(ALB@[.25,.6,.15])
    for _ in range(12): # 強さと地の色を交互に。光の色味は決め打ち（画だけからは地の色と分けられない）
        for ch in range(3): p=F@(am*TINT[:,ch]);w=wt*W0/np.maximum(p*al[ch],np.median(I[:,ch])*.25);al[ch]=(p*w*I[:,ch]*w).sum()/((p*w)**2).sum()
        k0=(al@[.25,.6,.15])/.175;al/=k0;am=am*k0
        A=np.vstack([(F@np.diag(TINT[:,ch])*al[ch])*(wt*W0/np.maximum(I[:,ch],np.median(I[:,ch])*.25))[:,None] for ch in range(3)]);bv=np.concatenate([I[:,ch]*(wt*W0/np.maximum(I[:,ch],np.median(I[:,ch])*.25)) for ch in range(3)]);am=nnls(np.vstack([A,PRI*np.linalg.norm(A)/2*.35]),np.append(bv,[0]*4))[0]
    Q=am[:,None]*TINT;ALB_=al;pr=F@Q*al;enc=lambda x:np.where(x<.0031308,x*12.92,1.055*np.maximum(x,1e-6)**(1/2.4)-.055)*255;er=enc(pr)-enc(I);flat=enc(np.median(I,0))-enc(I);q=wt>.05;R=lambda e:round(float(np.sqrt((e**2).mean())),2)
    A2=lambda v:[round(float(np.degrees(np.arctan2(v@right,v@view))),1),round(float(np.degrees(np.arcsin(np.clip(v@up,-1,1)))),1)];lum=lambda v:float(np.dot(v,[.25,.6,.15]))
    out=dict(key=dict(dir=l.round(4).tolist(),az_el_camera=A2(l),az_el_world=[round(float(np.degrees(np.arctan2(l[0],l[2]))),1),round(float(np.degrees(np.arcsin(l[1]))),1)],rgb=Q[0].round(4).tolist()),fill=dict(dir=l2.round(4).tolist(),az_el_camera=A2(l2),rgb=Q[1].round(4).tolist()),sky=Q[2].round(4).tolist(),ground=Q[3].round(4).tolist(),albedo=ALB_.round(4).tolist(),ratio_fill_key=round(lum(Q[1])/lum(Q[0]),3),ratio_amb_key=round(lum(Q[2]+Q[3])/2/lum(Q[0]),3),rms8=R(er[q]),rms8_all=R(er),rms8_flat=R(flat[q]),used=round(float(q.mean()),3),blocks=N,key_spread_deg=round(float(dev),1))
    im=np.zeros((*X['ok'].shape,3));im2=im.copy();im[X['ok']]=enc(pr);im2[X['ok']]=enc(I);Image.fromarray(np.hstack([im2,im]).clip(0,255).astype(np.uint8)).resize((960,560),0).save(f'hikari/{id}_fit.jpg',quality=92);return out
if __name__=='__main__':
    p='hikari/hikari.json';O={}
    for i in sys.argv[1].split(','):
        o=solve(i);print(i,json.dumps({k:o[k] for k in o}))
        try:O=json.load(open(p))
        except Exception:O={}
        O[i]=o;json.dump(O,open(p,'w'),indent=1)
