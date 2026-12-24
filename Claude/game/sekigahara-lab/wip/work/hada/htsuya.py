# 光沢の位置からの確かめ：肖像の光沢（青の余り）が強い画素で、視線を法線で折り返した向き＝光の来る向き
import sys,json,numpy as np
import hs
from hs2 import cam_axes
from scipy.ndimage import gaussian_filter as g,binary_erosion
for i in sys.argv[1].split(','):
    g0,g1,P,D,d,I=hs.load(i);c,v,r,u=cam_axes(i);al=json.load(open('hikari/hikari.json'))[i]['albedo'];sk=binary_erosion((np.floor(g1[...,3]*.5)==2)&(P[...,3]<1),iterations=5)&(P[...,1]>1.485)&(P[...,1]<1.60)
    n=np.stack([g(np.where(sk,g1[...,k],0),1.5) for k in range(3)],-1);n/=np.maximum(np.linalg.norm(n,axis=-1,keepdims=True),1e-6);V=np.array([0,1.5,.05])+v*1.5-P[...,:3];V/=np.linalg.norm(V,axis=-1,keepdims=True);L=2*(n*V).sum(-1,keepdims=True)*n-V
    be=al[2]/al[0]*1.25;sp=np.maximum(0,I[...,2]-be*I[...,0]);sp=sp-g(sp,10);sp[~sk]=0;t=np.percentile(sp[sk],98.5);m=sp>t;w=sp[m];l=L[m];X=(l*w[:,None]).sum(0);X/=np.linalg.norm(X);a=lambda q:(np.degrees(np.arctan2(q@r,q@v)),np.degrees(np.arcsin(np.clip(q@u,-1,1))))
    A,E=a(l);print(i,'光沢の画素',int(m.sum()),'重み平均 方位/仰角 %.0f/%.0f'%a(X),'中央値 %.0f/%.0f'%(np.median(A),np.median(E)),'四分位 方位',np.percentile(A,[25,75]).round(),'仰角',np.percentile(E,[25,75]).round())
