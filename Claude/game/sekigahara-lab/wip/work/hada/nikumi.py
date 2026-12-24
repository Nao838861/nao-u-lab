# head.bin / hands.bin の肉の厚みを、頂点から法線の裏へ光線を飛ばして実測する（解析式の照合用）
import numpy as np
b=open('w_ha/site/data/head.bin','rb').read(); H=np.frombuffer(b,np.uint32,4); print(H); n,ni=int(H[0]),int(H[1]); o=16
def take(t,c):
    global o; a=np.frombuffer(b,t,c,o); o+=-(-a.nbytes//4)*4; return a
p=take(np.int16,n*3).reshape(-1,3)/16000.; q=take(np.int8,n*3).reshape(-1,3)/127.; c=take(np.uint8,n*3).reshape(-1,3)/255.; a=take(np.uint8,n*2).reshape(-1,2); bn=take(np.uint8,n*3); m=take(np.int8,n*18); ix=take(np.uint16,ni).reshape(-1,3)
print('範囲',p.min(0),p.max(0),'種',np.unique(a[:,0],return_counts=True),'艶',np.unique(a[:,1],return_counts=True))
sk=a[:,0]==1; T=ix[sk[ix].all(1)]; A,B,C=p[T[:,0]],p[T[:,1]],p[T[:,2]]; e1,e2=B-A,C-A
V=np.unique(T); th=np.full(n,.2)
for i in V:
    d=-q[i]/np.linalg.norm(q[i]); O=p[i]+d*2e-4; h=np.cross(d,e2); det=(e1*h).sum(1); ok=np.abs(det)>1e-12; f=np.where(ok,1/np.where(ok,det,1),0); s=O-A; u=f*(s*h).sum(1); Q=np.cross(s,e1); v=f*(Q@d); t=f*(e2*Q).sum(1); g=ok&(u>=0)&(v>=0)&(u+v<=1)&(t>3e-4); 
    if g.any(): th[i]=t[g].min()
np.save('th.npy',th); X=np.abs(p[:,0])
def reg(nm,k):
    k=k&sk; print(nm,k.sum(),np.round(np.percentile(th[k]*1000,[10,25,50,75,90]),1) if k.any() else '')
reg('耳',(X>.0815)&(p[:,1]>1.488)&(p[:,1]<1.572)); 
for lo,hi in [(.076,.08),(.08,.084),(.084,.088),(.088,.092),(.092,.1)]: reg(f'耳 x{lo}',(X>lo)&(X<=hi)&(p[:,1]>1.488)&(p[:,1]<1.572))
for y in np.arange(1.49,1.53,.005): reg(f'鼻 y{y:.3f}',(X<.022)&(X>.006)&(abs(p[:,1]-y)<.0025)&(p[:,2]>.08))
k=sk&(th<.009)&(X<.07); print('頬より内の薄い所',np.round(np.c_[p[k],th[k]*1000][::max(1,k.sum()//30)],4))
z=sk&(X<.004); o2=np.argsort(p[z][:,1]); L=p[z][o2]; print('正中',np.round(L[L[:,2]>.04][::6],3).tolist())
e=~sk; print('眼など',[(int(g),np.round(p[(a[:,1]==g)&e].min(0),4).tolist(),np.round(p[(a[:,1]==g)&e].max(0),4).tolist()) for g in np.unique(a[e,1])])
