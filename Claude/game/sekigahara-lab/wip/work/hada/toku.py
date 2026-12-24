from base import *
from scipy.optimize import minimize,nnls
import itertools
f=lambda p,n=0:low(lin(np.asarray((lambda im:im.crop((n*round(im.height*480/558),0,(n+1)*round(im.height*480/558),im.height)))(Image.open(p).convert('RGB')).resize((480,558),Image.LANCZOS),float)/255)@W)
B=np.load('hikari/base.npy')[:,ok]/2;t=T[ok];R=Rg[ok];_,v,r,u=hs2.cam_axes('sakon')
wt=np.where(R=='眉',1.,1.);SKY=B[DB[:,1]>0].mean(0)*2/1.;GND=B[DB[:,1]<=0].mean(0)*2
def err(P,s=False):
    g=t.mean()/P.mean();d=np.log2((P*g+.004)/(t+.004));return d if s else float((d*d).mean())
def show(P,nm):
    d=err(P,1);print(nm,'明暗の差',round(float((d**2).mean()**.5),3),{r:(round(float(d[R==r].mean()),2),round(float((d[R==r]**2).sum()/(d**2).sum()*100),1)) for r in sorted(set(R))})
def full(P): Z=np.full(T.shape,np.nan);Z[ok]=P;return Z
