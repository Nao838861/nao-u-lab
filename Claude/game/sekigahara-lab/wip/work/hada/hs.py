# 肖像の光を解く： python hs.py <id>
import json,sys,numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter,binary_erosion,binary_dilation
from scipy.optimize import nnls
W,H=480,558;B='D:/AI/Nao_u_BOT/GPT/.tmp/sekigahara-work/'
def load(id):
    f=lambda k:np.fromfile(f'hikari/{id}_{k}.bin',np.float32).reshape(H,W,4)[::-1]
    dirs=np.load('hikari/dirs.npy');D=np.fromfile(f'hikari/{id}_D.bin',np.uint8).reshape(len(dirs),H,W)[:,::-1].astype(np.float32)/255
    im=np.asarray(Image.open(B+f'face/pc/{id}.jpg').convert('RGB'),np.float32)/255
    return f('g0'),f('g1'),f('p'),D,dirs,np.where(im<=.04045,im/12.92,((im+.055)/1.055)**2.4)
ALB=np.array([.330,.172,.094]) # 日焼けした肌の下地（線形）。光の色と地の色の分け方を決める仮定
def cam_axes(id):
    c=json.load(open(B+'face/fit/fit.json',encoding='utf-8'))[id]['c1'];y,p=np.radians(c[0]),np.radians(c[1]);d=np.array([np.sin(y)*np.cos(p),np.sin(p),np.cos(y)*np.cos(p)]);r=np.array([np.cos(y),0,-np.sin(y)]);return c,d,r,np.cross(d,r)
def solve(id,verbose=1):
    g0,g1,P,D,dirs,I=load(id);cls=np.floor(g1[...,3]*.5);skin=(cls==2)&(P[...,3]<1)
    nz=g1[...,:3];nz=nz/np.maximum(np.linalg.norm(nz,axis=-1,keepdims=True),1e-6);c,view,right,up=cam_axes(id);cam=np.array([0,1.5,.05])+view*1.5;V=cam-P[...,:3];V/=np.linalg.norm(V,axis=-1,keepdims=True);nv=(nz*V).sum(-1)
    lum=I@[.25,.6,.15];chroma=I[...,0]/np.maximum(I[...,2],1e-3);hd=P[...,1]>1.42
    m=binary_erosion(skin,iterations=4)&hd&(nv>.25)&(chroma>1.9)&(lum>.012)   # 紐・髭・目・背景を外す
    lm=gaussian_filter(np.where(skin,lum,0),7)/np.maximum(gaussian_filter(skin.astype(float),7),.05);m&=lum>.45*lm
    al=(g0[...,:3]**2);  # モデル側の部位の色（唇・頬）の相対値だけ使う
    ys,xs=np.nonzero(m);sel=np.random.RandomState(0).permutation(len(ys))[:9000];ys,xs=ys[sel],xs[sel];Y=I[ys,xs]/ALB;N=len(ys)
    d=D[:,ys,xs].T.astype(np.float64);sky=(d*(np.clip(dirs[:,1]*.5+.5,0,1))).mean(1)*4;gnd=(d*(np.clip(.5-dirs[:,1]*.5,0,1))).mean(1)*4
    # 向きを少し広げた光（面光源）
    cosd=dirs@dirs.T;Wd=np.exp((cosd-1)/.03);Wd/=Wd.sum(1,keepdims=True);K=d@Wd.T
    n=nz[ys,xs];v=V[ys,xs];vis=np.clip(d/np.maximum(n@dirs.T,.08),0,1);SP=np.zeros((N,len(dirs)),np.float32)
    ro=.48
    for j in range(len(dirs)):
        h=dirs[j]+v;h/=np.maximum(np.linalg.norm(h,axis=1,keepdims=True),1e-6);nh=np.clip((n*h).sum(1),0,1);vh=np.clip((v*h).sum(1),0,1);nl=np.clip(n@dirs[j],0,1);a=ro*ro;a2=a*a;q=nh*nh*(a2-1)+1;k=a*.5;nvv=np.clip((n*v).sum(1),.02,1)
        SP[:,j]=a2/(np.pi*q*q)*.25/((nvv*(1-k)+k)*(nl*(1-k)+k)+1e-4)*(.028+.972*(1-vh)**5)*np.pi*nl*vis[:,j]
    KS=SP@Wd.T
    yl=Y@[.3,.5,.2];al1=(ALB@[.25,.6,.15]);w=np.ones(N);best=None
    hist=[]
    for it in range(6):
        ww=w/np.maximum(yl,.12)
        def gram(cols): A=np.stack(cols,1)*ww[:,None];return A
        b=yl*ww;sc=[];g2=gram([sky,gnd]);KA=(K+KS*.9/ .19*.19)*ww[:,None];GG=KA.T@KA;Gb=KA.T@b;G2=g2.T@g2;G2b=g2.T@b;C=KA.T@g2;bb=b@b;res=[]
        top=range(len(dirs)) if it==0 else cand
        for j in top:
            for k in range(len(dirs)):
                if cosd[j,k]>.6: continue
                A=np.array([[GG[j,j],GG[j,k],*C[j]],[GG[j,k],GG[k,k],*C[k]],[C[j,0],C[k,0],*G2[0]],[C[j,1],C[k,1],*G2[1]]]);A=A+np.diag([0,.02*GG[k,k],.002*N*.1,.002*N*.1]);r=np.array([Gb[j],Gb[k],*G2b])
                act=[0,1,2,3];x=np.zeros(4)
                while act:
                    s=np.linalg.solve(A[np.ix_(act,act)],r[act])
                    if (s>=-1e-9).all(): x[act]=s;break
                    act=[a for a,q in zip(act,s) if q>0]
                res.append((bb-2*x@r+x@A@x,j,k,x))
        res.sort(key=lambda t:t[0]);cand=sorted({t[1] for t in res[:400]});e,j,k,x=res[0]
        pred=np.stack([K[:,j]+KS[:,j]*.9,K[:,k]+KS[:,k]*.9,sky,gnd],1)@x;R=(yl-pred)/np.maximum(yl,.12);s=1.48*np.median(abs(R-np.median(R)));w=np.where(abs(R)<4.7*s,(1-(R/(4.7*s))**2)**2,0);hist.append((round(float(s),4),j,k))
        if len(hist)>1 and hist[-1][1:]==hist[-2][1:] and it>2: break
    F=np.stack([K[:,j],K[:,k],sky,gnd],1);Fs=np.stack([KS[:,j],KS[:,k],0*sky,0*gnd],1);cols=[]
    for ch in range(3):
        ww=w/np.maximum(Y[:,ch],.12);A=np.vstack([(F+Fs/ALB[ch])*ww[:,None],np.diag([.0,.3,.5,.5])*np.sqrt(N)*.12]);cols.append(nnls(A,np.append(Y[:,ch]*ww,[0]*4))[0])
    X=np.array(cols).T # 光×色
    pr=F@X;ps=Fs@X;out=pr*ALB+ps;tgt=I[ys,xs];enc=lambda x:np.where(x<.0031308,x*12.92,1.055*np.maximum(x,1e-6)**(1/2.4)-.055);er=(enc(out)-enc(tgt))*255;ok=w>.05
    base=tgt[ok].mean(0);rm=lambda e:float(np.sqrt((e**2).mean()));cmp0=rm((enc(tgt[ok].mean(0))-enc(tgt[ok]))*255)
    def ang(v): x,y,z=v@right,v@up,v@view;return round(float(np.degrees(np.arctan2(x,z))),1),round(float(np.degrees(np.arcsin(y))),1)
    info=dict(key=dict(dir=dirs[j].tolist(),az_el_from_camera=ang(dirs[j]),az_el_from_face=(round(float(np.degrees(np.arctan2(dirs[j][0],dirs[j][2]))),1),round(float(np.degrees(np.arcsin(dirs[j][1]))),1)),rgb=X[0].tolist()),fill=dict(dir=dirs[k].tolist(),az_el_from_camera=ang(dirs[k]),rgb=X[1].tolist()),sky=X[2].tolist(),ground=X[3].tolist(),albedo=ALB.tolist(),rms8=rm(er[ok]),rms8_flat=cmp0,rms8_all=rm(er),inlier=float(ok.mean()),n=N,spread=.03)
    if verbose: print(id,hist);print(json.dumps(info,indent=0)[:1500])
    # 近い候補の広がり＝向きの確かさ
    e0=res[0][0];near=[dirs[t[1]] for t in res if t[0]<e0*1.05];info['key_uncertain_deg']=round(float(np.degrees(np.arccos(np.clip(np.min(np.array(near)@dirs[j]),-1,1)))),1);print('5%以内の向きの広がり',info['key_uncertain_deg'])
    full=np.zeros((H,W,3));DD=D.reshape(len(dirs),-1).T;msk=skin.reshape(-1);d2=DD[msk];f2=np.stack([d2@Wd[j],d2@Wd[k],(d2*np.clip(dirs[:,1]*.5+.5,0,1)).mean(1)*4,(d2*np.clip(.5-dirs[:,1]*.5,0,1)).mean(1)*4],1);full.reshape(-1,3)[msk]=(f2@X)*ALB
    Image.fromarray((enc(np.hstack([I,full,np.where(m[...,None],I,0)])).clip(0,1)*255).astype(np.uint8)).save(f'hikari/{id}_fit.jpg',quality=92)
    return info
if __name__=='__main__':
    O={}
    try:O=json.load(open('hikari/hikari.json'))
    except Exception:pass
    for i in sys.argv[1].split(','):O[i]=solve(i)
    json.dump(O,open('hikari/hikari.json','w'),indent=1)
