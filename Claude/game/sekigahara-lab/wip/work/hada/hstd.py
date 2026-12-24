# 細かい明暗のばらつき：肖像と描画（どちらも 480×558 に縮めて）の、頬・顎・額・鼻での局所の標準偏差を帯ごとに比べる： python hstd.py id 描画.jpg(1枚目)
import sys,numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter as g,binary_erosion
import hs
i,f=sys.argv[1:3];a=Image.open(f).convert('RGB');n=int(sys.argv[3]) if len(sys.argv)>3 else 0;h=a.height;w=round(h*480/558);a=a.crop((n*w,0,n*w+w,h)).resize((480,558),Image.LANCZOS);p=Image.open(f'../face/pc/{i}.jpg').convert('RGB')
Y=lambda im:np.asarray(im,float)@[.25,.6,.15];A,B=Y(p),Y(a);ca,cb=np.asarray(p,float),np.asarray(a,float);g0,g1,P,D,d,I=hs.load(i);X,Yy,Z=abs(P[...,0])*1000,P[...,1]*1000-1500,P[...,2];sk=(np.floor(g1[...,3]*.5)==2)&(P[...,3]<1);sk=binary_erosion(sk,iterations=5);c,v,r,u=__import__('hs2').cam_axes(i);nv=(g1[...,:3]*v).sum(-1);sk&=nv>.45
RG={'頬':(X>32)&(X<66)&(Yy>-32)&(Yy<16),'顎':(X<30)&(Yy>-72)&(Yy<-42),'鼻':(X<15)&(Yy>-2)&(Yy<32),'額':(X<50)&(Yy>66)&(Yy<82)}
out={}
for k,m in RG.items():
    m=m&sk
    if m.sum()<150: continue
    q=[]
    for s0,s1 in((0,1.2),(1.2,3),(3,8)):
        e=[]
        for M in(A,B): t=(g(M,s0) if s0 else M)-g(M,s1);l=g(M,8);e.append(float(np.sqrt(np.mean((t[m]/l[m])**2))*100))
        q.append('%.1f/%.1f'%tuple(e))
    out[k]=q;print(k,'肖像/描画 %：細',q[0],' 中',q[1],' 大',q[2],'| 平均色',ca[m].mean(0).round().astype(int).tolist(),cb[m].mean(0).round().astype(int).tolist())
