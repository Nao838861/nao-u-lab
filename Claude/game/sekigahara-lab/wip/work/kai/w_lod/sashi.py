# 動画のための測り直し：①段どうしの輪郭の差（替わる距離の実寸の画素） ②部品を1つ消すと何画素変わるか
import numpy as np, json
from PIL import Image
V='katachi/b30221ea09_yari_'; L=['H','0','1','2','3']
T={l:np.fromfile(V+l+'.bin','<f4').reshape(-1,3,14) for l in L}
def grp(t):
    b=np.round(t[:,0,13]).astype(int); k=np.round(t[:,0,11]).astype(int); y=t[:,0,10]; g=np.full(len(t),0)
    g[np.isin(b,[0,1])]=1; g[b==2]=2; g[np.isin(b,[3,4,6,7])]=3; g[np.isin(b,[9,10,12,13])]=4; g[np.isin(b,[11,14])]=5; g[np.isin(b,[5,8])]=6; g[b==15]=7; g[b==16]=9; g[(k==5)|(y>.5)]=8
    c=t[:,:,0:3].mean(1); g[(b==0)&(c[:,2]<-.24)]=10; return g
N={1:'torso',2:'hat + head',3:'arms',4:'legs',5:'feet',6:'hands',7:'spear',8:'flag',10:'sword'}
G={l:grp(T[l]) for l in L}
def ras(t,g,yaw,s,W,H,cy,ss=1):
    c,n=np.cos(yaw),np.sin(yaw); P=t[:,:,:3]; X=(P[...,0]*c+P[...,2]*n)*s*ss+W*ss/2; Y=H*ss-(P[...,1]-cy)*s*ss; Z=-P[...,0]*n+P[...,2]*c
    zb=np.full((H*ss,W*ss),-1e9); ib=np.zeros((H*ss,W*ss),np.int16)
    for i in range(len(t)):
        if g[i]==9: continue
        x,y,z=X[i],Y[i],Z[i]; x0,x1=max(0,int(np.ceil(x.min()-.5))),min(W*ss-1,int(np.floor(x.max()-.5))); y0,y1=max(0,int(np.ceil(y.min()-.5))),min(H*ss-1,int(np.floor(y.max()-.5)))
        if x0>x1 or y0>y1: continue
        d=(x[1]-x[0])*(y[2]-y[0])-(y[1]-y[0])*(x[2]-x[0])
        if abs(d)<1e-9: continue
        px,py=np.meshgrid(np.arange(x0,x1+1)+.5,np.arange(y0,y1+1)+.5); u=((px-x[0])*(y[2]-y[0])-(py-y[0])*(x[2]-x[0]))/d; v=((x[1]-x[0])*(py-y[0])-(y[1]-y[0])*(px-x[0]))/d
        m=(u>=0)&(v>=0)&(u+v<=1); zz=z[0]+u*(z[1]-z[0])+v*(z[2]-z[0]); a=zb[y0:y1+1,x0:x1+1]; b=ib[y0:y1+1,x0:x1+1]; m&=zz>a; a[m]=zz[m]; b[m]=g[i]
    return ib
R={'pair':[],'part':{}}
for a,b,px in (('H','0',172),('0','1',144),('1','2',37),('2','3',7)):
    s=px/1.72; W,H=int(1.5*s)+4,int(4.2*s)+4; D=[]
    for k in range(8):
        A=ras(T[a],G[a],k*np.pi/4-.5,s,W,H,-.05,4)>0; B=ras(T[b],G[b],k*np.pi/4-.5,s,W,H,-.05,4)>0
        f=lambda m:m.reshape(H,4,W,4).mean((1,3)); fa,fb=f(A),f(B); D.append([np.abs(fa-fb).sum(),fa.sum()])
        if k==0:
            o=np.zeros((H,W,3)); c=np.minimum(fa,fb)[...,None]; o+=c*np.array([92,96,88]); o+=np.maximum(fa-fb,0)[...,None]*np.array([255,92,70])+np.maximum(fb-fa,0)[...,None]*np.array([90,165,255]); o+=np.array([24,27,22])*(1-np.maximum(fa,fb))[...,None]
            Image.fromarray(o.clip(0,255).astype(np.uint8)).save(f'zu/sa_{a}{b}.png'); sz=(W,H)
    D=np.array(D); R['pair'].append(dict(a=a,b=b,px=px,size=sz,diff=round(float(D[:,0].mean()),1),area=round(float(D[:,1].mean()),1))); print(R['pair'][-1],flush=True)
for l,px in (('0',144),('1',37)):
    s=px/1.72; W,H=int(1.5*s)+4,int(4.2*s)+4; C={}
    for k in range(8):
        ib=ras(T[l],G[l],k*np.pi/4-.5,s,W,H,-.05,8)
        for q in N: C[q]=C.get(q,0)+(ib==q).sum()/64/8
    R['part'][l]={N[q]:[int((G[l]==q).sum()),round(float(C[q]),1)] for q in N}; print(l,px,R['part'][l],flush=True)
json.dump(R,open('zu/sashi.json','w'))
