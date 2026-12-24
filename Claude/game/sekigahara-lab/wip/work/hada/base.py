# 向きごとに描いた画から、明暗の差（顔の担当の 32×32 の升、露出をそろえた log2 の差）を最小にする光を探す
import sys,json,numpy as np,hr,hs2
from PIL import Image
n=96;i=np.arange(n)+.5;y=1-2*i/n;p=np.pi*(1+5**.5)*i;q=np.sqrt(1-y*y);DB=np.stack([q*np.cos(p),y,q*np.sin(p)],1)
sys.path.insert(0,'../face');_a=sys.argv;sys.argv=['x'];
import io,contextlib
src=open('../face/bunkai.py',encoding='utf-8').read().split('for n in sys.argv')[0];ns={};exec(src,ns);sys.argv=_a;low,Rg,lin=ns['low'],ns['Rg'],ns['lin']
W=np.array([.2126,.7152,.0722]);T=low(lin(np.asarray(Image.open('../face/pc/sakon.jpg').convert('RGB'),float)/255)@W);ok=~np.isnan(T)
def lobe(d,rgb,rad=12,m=7):
    a=np.cross(d,[0,1,.01]);a/=np.linalg.norm(a);b=np.cross(d,a);o=[]
    for k in range(m): r=np.tan(np.radians(rad))*np.sqrt((k+.5)/m);t=2.39996*k;v=d+a*r*np.cos(t)+b*r*np.sin(t);o.append([*(v/np.linalg.norm(v)).round(5).tolist(),*[c/m for c in rgb]])
    return o
def sa(B,ex=None):
    g=np.nanmean(T)/np.nanmean(np.where(ok,B,np.nan));return np.log2((B*g+.004)/(T+.004))[ok]
def hyo(B,nm=''):
    d=sa(B);R=Rg[ok];print(nm,'明暗の差',round(float((d**2).mean()**.5),3),{r:(round(float(d[R==r].mean()),2),round(float((d[R==r]**2).sum()/(d**2).sum()*100),1)) for r in sorted(set(R))})
if __name__=='__main__' and _a[1]=='作る':
    cam=hr.O['sakon']['c1'];json.dump([dict(id='sakon',cam=cam,L=lobe(d,[2,2,2]),mode=0,bg=[0,0,0]) for d in DB],open('hikari/base.json','w'))
if __name__=='__main__' and _a[1]=='読む':
    im=Image.open('hikari/base.jpg').convert('RGB');B=np.stack([low(lin(np.asarray(im.crop((k%12*480,k//12*558,k%12*480+480,k//12*558+558)),float)/255)@W) for k in range(n)]);np.save('hikari/base.npy',B)
