# 肖像から、光を割り戻した肌の色むら・しみ・しわの図を、人ごとに作る： python hk.py ids
# 図は頭を円筒に開いた 400×384（横 −80〜80°、縦 y 1.40〜1.66）。値は「その人の肌の平均色に対する比」を .5 中心で入れる
import sys,json,numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter,binary_erosion,binary_dilation,zoom,map_coordinates
import hs
from hs2 import cam_axes
W,H=960,1116;TW,TH=400,384;AZ=80;Y0,Y1=1.40,1.66
def nb(a,m,s): # マスクつきぼかし
    w=gaussian_filter(m.astype(np.float32),s);return np.stack([gaussian_filter(np.where(m,a[...,k],0).astype(np.float32),s) for k in range(a.shape[-1])],-1)/np.maximum(w,1e-4)[...,None],w
GLS={}
def make(id):
    f=lambda k:np.fromfile(f'hikari/hi/{id}_{k}.bin',np.float32).reshape(H,W,4)[::-1]
    g1,P=f('g1'),f('p');h=json.load(open('hikari/hikari.json'))[id];_,_,p0,D,dirs,I0=hs.load(id);sk0=p0[...,3]<1
    d=np.array(h['key']['dir']);avg=lambda l,k:D[np.argsort(-(dirs@l))[:k]].mean(0);l2=np.array(h['fill']['dir']);n0=hs.load(id)[1][...,:3]
    E=avg(d,9)[...,None]*h['key']['rgb']+avg(l2,14)[...,None]*h['fill']['rgb']+(D[dirs[:,1]>0].sum(0)*4/len(dirs))[...,None]*h['sky']+(D[dirs[:,1]<=0].sum(0)*4/len(dirs))[...,None]*h['ground']
    E,_=nb(E,sk0,2.);E=np.stack([zoom(E[...,k],2,order=1) for k in range(3)],-1);im=Image.open(hs.B+f'face/pc/{id}.jpg').convert('RGB').resize((W,H),Image.LANCZOS);I=np.asarray(im,np.float32)/255;I=np.where(I<=.04045,I/12.92,((I+.055)/1.055)**2.4)
    cls=np.floor(g1[...,3]*.5);skin=(cls==2)&(P[...,3]<1);N=g1[...,:3];c,view,r,u=cam_axes(id);V=np.array([0,1.5,.05])+view*1.5-P[...,:3];V/=np.linalg.norm(V,axis=-1,keepdims=True);nv=(N*V).sum(-1)
    lum=I@[.25,.6,.15];ch=I[...,0]/np.maximum(I[...,2],1e-3);Y=P[...,1];core=skin&(Y>1.45)&(Y<1.53);c0=np.median(ch[core]);l0=np.median(lum[core])
    m=skin&(Y>1.41)&(Y<1.612)&(ch>.42*c0)&(lum>.10*l0)&(lum<6*l0);m=binary_erosion(m,iterations=5) # 髪・紐・兜・目の縁を外す
    lb=gaussian_filter(np.where(m,lum,0),22)/np.maximum(gaussian_filter(m*1.,22),.03);m&=(lum>.30*lb)
    al=np.array(h['albedo']);be=al[2]/al[0]*1.25;sp=np.maximum(0,I[...,2]-be*I[...,0])/(1-be);sp=np.minimum(sp,.6*I[...,2]);I2=np.maximum(I-.65*sp[...,None],1e-4) # 光沢（光の色のまま返る分）を除く
    gl=sp[core&m]/np.maximum(lum[core&m],1e-3);top=(m&(Y>1.49)&(nv>.4));GLS[id]=[round(float(np.percentile(sp[top]/l0,q)),3) for q in(50,90,98)]
    R=I2/np.maximum(E,.06)/al;w=np.clip((nv-.22)/.35,0,1)*m*np.clip((80-abs(np.degrees(np.arctan2(P[...,0],P[...,2]+.03))))/6,0,1)*np.clip((Y-1.428)/.008,0,1)
    R=np.clip(R,.05,6);med=np.array([np.median(R[...,k][w>.6]) for k in range(3)]);R/=med
    # 明るさの大きなむら（25mm 以上）は光の誤差と区別できないので弱める。色のむらと細かい明暗はそのまま使う
    Lr=np.log(np.maximum(R@[.35,.5,.15],.05));mm=2*c[3]/1000;big,_=nb(Lr[...,None],w>.2,mm*11);big=big[...,0];fine=Lr-big;C=np.log(np.maximum(R,.05))-Lr[...,None];C=nb(C,w>.2,1.5)[0]
    G=np.concatenate([C+(big*.7+fine)[...,None]],-1)
    az=np.degrees(np.arctan2(P[...,0],P[...,2]+.03));tx=(az+AZ)/(2*AZ)*TW;ty=(Y1-Y)/(Y1-Y0)*TH;q=w>.02;acc=np.zeros((TH,TW,4),np.float64);xi=tx[q];yi=ty[q];ww=w[q];val=G[q]
    for ox in(0,1):
        for oy in(0,1):
            x=np.floor(xi-.5).astype(int)+ox;y=np.floor(yi-.5).astype(int)+oy;fx=1-abs(xi-.5-x);fy=1-abs(yi-.5-y);o=(x>=0)&(x<TW)&(y>=0)&(y<TH);k=(ww*fx*fy)[o]
            for a in range(3): np.add.at(acc[...,a],(y[o],x[o]),k*val[o][:,a])
            np.add.at(acc[...,3],(y[o],x[o]),k)
    A=acc[...,:3]/np.maximum(acc[...,3:],1e-6);M=np.clip(acc[...,3]/np.percentile(acc[...,3][acc[...,3]>0],60),0,1);M=np.minimum(M,gaussian_filter((acc[...,3]>.02).astype(float),2.5)**2)
    # 見えない側は、見える側を左右に返して使う（細かい模様は弱める）
    Bm=A[:,::-1];Mm=M[:,::-1]*(1-M);T=A*M[...,None]+Bm*Mm[...,None]*.85;K=M+Mm
    lo=T.copy();kk=K.copy()
    for s in(3,8,20,50): g=gaussian_filter(kk,s);fill=np.stack([gaussian_filter(T[...,a]*(K>.0),s) for a in range(3)],-1)/np.maximum(gaussian_filter(K,s),1e-3)[...,None];o=np.clip(1-kk,0,1);lo=lo+fill*o[...,None]*np.clip(g*3,0,1)[...,None];kk=kk+o*np.clip(g*3,0,1)
    out=np.clip(np.exp(lo),.25,4);np.save(f'hikari/{id}_map.npy',out.astype(np.float32));np.save(f'hikari/{id}_mk.npy',K.astype(np.float32))
    enc=np.clip(.5*np.sqrt(out/1.),0,1) # .5=平均色。√で暗い側の段を細かく
    Image.fromarray((enc*255+.5).astype(np.uint8)).save(f'hikari/{id}_map.png');return round(float(K.mean()),3)
for i in sys.argv[1].split(','): print(i,make(i))

try:o=json.load(open('hikari/gls.json'))
except Exception:o={}
o.update(GLS);json.dump(o,open('hikari/gls.json','w'));print(GLS)
