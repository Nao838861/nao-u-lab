import sys,json,numpy as np
import hs
from hs import *
from scipy.optimize import nnls
def prep(id,sig=3,st=4):
    g0,g1,P,D,dirs,I=hs.load(id);cls=np.floor(g1[...,3]*.5);skin=(cls==2)&(P[...,3]<1);nz=g1[...,:3];c,view,right,up=cam_axes(id);cam=np.array([0,1.5,.05])+view*1.5;V=cam-P[...,:3];V/=np.linalg.norm(V,axis=-1,keepdims=True)
    lum=I@[.25,.6,.15];ch=I[...,0]/np.maximum(I[...,2],1e-3);c0=np.median(ch[skin&(P[...,1]>1.45)&(P[...,1]<1.53)]);m=skin&(P[...,1]>1.42)&(P[...,1]<1.605)&(ch>.5*c0)&(lum>.01);m=binary_erosion(m,iterations=1);m=binary_erosion(m,iterations=2)
    lm=gaussian_filter(np.where(m,lum,0),9)/np.maximum(gaussian_filter(m*1.,9),.02);m&=(lum>.5*lm)&(lum<2*lm);Mw=gaussian_filter(m*1.,sig);b=lambda a:gaussian_filter(np.where(m,a,0).astype(np.float32),sig)[::st,::st]/np.maximum(Mw[::st,::st],.02)
    ok=(Mw[::st,::st]>.45);B=lambda A:np.stack([b(A[...,k])[ok] for k in range(A.shape[-1])],1)
    X=dict(I=B(I),n=B(nz),v=B(V),P=B(P[...,:3]),al=B(g0[...,:3]**2),D=np.stack([b(d)[ok] for d in D],1),ok=ok,dirs=dirs,ax=(view,right,up),yx=np.stack(np.nonzero(ok),1)*st);X['n']/=np.linalg.norm(X['n'],axis=1,keepdims=True);return X
if __name__=='__main__':
    X=prep(sys.argv[1]);Y=X['I']@[.25,.6,.15];D=X['D'];N=len(Y);dirs=X['dirs'];view,right,up=X['ax'];print(N)
    for reg in(.02,.1,.4):
        w=np.ones(N)
        for it in range(6):
            ww=w/np.maximum(Y,.03);A=np.vstack([D*ww[:,None],np.eye(len(dirs))*reg*np.sqrt(N)*.3]);x,_=nnls(A,np.append(Y*ww,np.zeros(len(dirs))));R=(Y-D@x)/np.maximum(Y,.03);s=1.48*np.median(abs(R));w=np.clip(1-(R/(4.7*s))**2,0,1)
        L=(x[:,None]*dirs).sum(0);L/=np.linalg.norm(L);t=np.argsort(-x)[:9]
        print(reg,'残差',round(float(s),3),'平ら',round(float(1.48*np.median(abs(Y/np.median(Y)-1))),3),'重心 camera az/el',np.degrees(np.arctan2(L@right,L@view)).round(),np.degrees(np.arcsin(L@up)).round(),[(int(np.degrees(np.arctan2(dirs[j]@right,dirs[j]@view))),int(np.degrees(np.arcsin(dirs[j]@up))),round(float(x[j]/x.sum()),2)) for j in t])
    # 肖像の明るさを法線で見る
    n=X['n'];a=np.degrees(np.arctan2(n@right,n@view));e=np.degrees(np.arcsin(np.clip(n@up,-1,1)))
    print('行=上下 列=左右');
    for e0 in(45,25,5,-15,-35,-60): print(e0,[ (round(float(np.median(Y[q])),3),int(q.sum())) if (q:=(abs(e-e0)<10)&(abs(a-a0)<10)).sum()>8 else None for a0 in(-70,-50,-30,-10,10,30,50,70)])
