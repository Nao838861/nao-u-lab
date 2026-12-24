# 四つの光（当たる光・補助・空・下）を別々に描いた画から、肖像に合う強さを解き直す： python hc.py 準備|解く id
import json,sys,numpy as np
from PIL import Image
from scipy.optimize import nnls
from scipy.ndimage import gaussian_filter,binary_erosion
import hr,hs
c,i=sys.argv[1:3];H=hr.Hk();h=H[i];z=[0,0,0]
if c=='準備':
    S=[]
    for k in('key','fill','sky','ground'):
        q=json.loads(json.dumps(h))
        for j in('key','fill'):
            if j!=k:q[j]['rgb']=z
        for j in('sky','ground'):
            if j!=k:q[j]=z
        S.append(dict(id=i,cam=hr.O[i]['c1'],L=[v for v in hr.L(q) if max(v[3:])>0],mode=0,bg=z))
    json.dump(S,open(f'hikari/c_{i}.json','w'))
else:
    im=np.asarray(Image.open(f'hikari/c_{i}.jpg').convert('RGB'),np.float32)/255;lin=lambda im:np.where(im<=.04045,im/12.92,((im+.055)/1.055)**2.4);C=lin(im).reshape(558,4,480,3).transpose(1,0,2,3)
    g0,g1,P,D,d,I=hs.load(i);ch=I[...,0]/np.maximum(I[...,2],1e-3);m=(np.floor(g1[...,3]*.5)==2)&(P[...,3]<1)&(P[...,1]>1.43)&(P[...,1]<1.605);m&=ch>.5*np.median(ch[m]);m=binary_erosion(m,iterations=3);w=gaussian_filter(m*1.,5);B=lambda a:np.stack([gaussian_filter(np.where(m,a[...,k],0),5) for k in range(3)],-1)[::3,::3][(w>.5)[::3,::3]]/w[::3,::3][(w>.5)[::3,::3]][:,None]
    Y=B(I);F=np.stack([B(x) for x in C],-1);wt=1/np.maximum(Y,np.median(Y,0)*.4);A=(F*wt[...,None]).reshape(-1,4);b=(Y*wt).reshape(-1);r=np.ones(len(b));lum=lambda v:float(np.dot(v,[.25,.6,.15]));k0=lum(h['key']['rgb']);am=[k0,lum(h['fill']['rgb']),lum(h['sky']),lum(h['ground'])]
    PR=np.array([[0,0,0,0],[-.12*k0,am[1],0,0],[-.40*k0,0,am[2],0],[-.10*k0,0,0,max(am[3],.25*k0)]])*1.2
    for _ in range(8): W=r[:,None];x=nnls(np.vstack([A*W,PR*np.sqrt(len(b))*.35]),np.append(b*r,[0]*4))[0];e=b-A@x;s=1.48*np.median(abs(e));r=np.clip(1-(e/(4*s))**2,0,1)
    enc=lambda x:np.where(x<.0031308,x*12.92,1.055*np.maximum(x,1e-6)**(1/2.4)-.055)*255;p=F@x;rm=lambda a:round(float(np.sqrt((a**2).mean())),1);h['key']['rgb']=(np.array(h['key']['rgb'])*x[0]).round(4).tolist();h['fill']['rgb']=(np.array(h['fill']['rgb'])*x[1]).round(4).tolist();h['sky']=(np.array(h['sky'])*x[2]).round(4).tolist();h['ground']=(np.array(h['ground'])*x[3]).round(4).tolist()
    h['rms8_render']=rm(enc(p)-enc(Y));h['rms8_render_flat']=rm(enc(np.median(Y,0))-enc(Y));h['bias_rgb8']=(enc(p)-enc(Y)).mean(0).round(1).tolist();k=lum(h['key']['rgb']);h['ratio_fill_key']=round(lum(h['fill']['rgb'])/k,3);h['ratio_amb_key']=round(lum(np.array(h['sky'])+h['ground'])/2/k,3)
    b0=(np.median(Y/np.maximum(p,1e-3),0));T=json.load(open('hikari/iro.json')) if __import__('os').path.exists('hikari/iro.json') else {};t=np.array(T.get(i,[1,1,1]))*b0/(b0@[.25,.6,.15]);T[i]=t.round(3).tolist();json.dump(T,open('hikari/iro.json','w')) # 地の色の直し
    H=hr.Hk();H[i]=h;json.dump(H,open('hikari/hikari.json','w'),indent=1);print(i,'倍率',x.round(2),h['rms8_render'],h['rms8_render_flat'],h['bias_rgb8'],h['ratio_fill_key'],h['ratio_amb_key'])
