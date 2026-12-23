import sys;sys.argv=['x'];sys.path.insert(0,'head')
from build import *
import json,struct
rng=np.random.default_rng(7)
s2l=lambda c:np.where(np.array(c)/255.<=.04045,np.array(c)/255./12.92,((np.array(c)/255.+.055)/1.055)**2.4)
S=.108
exp=T(('expression/units/asian/mouth-open',.85),('expression/units/asian/mouth-retraction',.5),('expression/units/asian/mouth-elevation',.5),*[(U+n,k) for n,k in [('eyebrows-left-down',.9),('eyebrows-right-down',.9),('nose-compression',.7),('eye-left-slit',.45),('eye-right-slit',.45),('nose-left-elevation',.6),('nose-right-elevation',.6)]])
blk=T(U+'eye-left-closure',U+'eye-right-closure')
Je=lambda k:B[np.unique([i for f in G[k] for i in f])].mean(0)
eyeL,eyeR=Je('joint-l-eye'),Je('joint-r-eye')
ev=np.unique([i for f in G['helper-l-eye'] for i in f]);er=(B[ev].max(0)-B[ev].min(0))/2;ec=(B[ev].max(0)+B[ev].min(0))/2;print('eye r',er,ec,eyeL)
O=np.array([0,ec[1],ec[2]]);D0=np.array([0,1.545,.068])
P=lambda p:(p-O)*S+D0
def sup(*n):
    m=np.linalg.norm(T(*n),axis=1);return np.clip(m/np.percentile(m[m>1e-4],70),0,1)
lipU=sup('mouth/mouth-upperlip-volume-incr');lipL=sup('mouth/mouth-lowerlip-volume-incr');nose=sup('nose/nose-volume-incr');ear=sup('ears/l-ear-scale-incr','ears/r-ear-scale-incr')if os.path.exists(D+'targets/ears/l-ear-scale-incr.target')else np.zeros(N)
bf=[f for f in G['body']]
yc=5.40;hf=[f for f in bf if min(B[i][1] for i in f)>yc and max(abs(B[i][0]) for i in f)<(.62 if min(B[i][1] for i in f)<5.9 else 1.35)]
vid=np.unique([i for f in hf for i in f]);print('head faces',len(hf),'verts',len(vid));p=P(B)
print('range',p[vid].min(0),p[vid].max(0))
# 法線（滑らか）
def normals(X,F):
    n=np.zeros_like(X)
    for f in F:
        a=X[f];c=np.cross(a[2]-a[0],(a[3]if len(f)>3 else a[1])-a[1]);
        for i in f:n[i]+=c
    l=np.linalg.norm(n,axis=1,keepdims=True);return n/np.maximum(l,1e-9)
n=normals(p,hf)
# 向きの確認：頭の外向き
ctr=p[vid].mean(0);
if (n[vid]*(p[vid]-ctr)).sum()<0:n=-n
G3=lambda v,c,w:np.exp(-((v-c)/w)**2)
x,y,z=p[:,0],p[:,1],p[:,2];mouth=np.array([0,(p[lipU>.6][:,1].mean()+p[lipL>.6][:,1].mean())/2,p[lipU>.6][:,2].max()]);nt=p[vid][np.argmax(p[vid][:,2])];print('mouth',mouth,'nose tip',nt)
skin=s2l([190,142,104]);col=np.tile(skin,(N,1))
def mixc(m,c):
    global col
    m=np.clip(m,0,1)[:,None];col=col*(1-m)+s2l(c)*m
chk=G3(np.abs(x),.042,.020)*G3(y,1.505,.026)*(z>.02);mixc(chk*.45,[196,116,86]);mixc(nose*.40,[190,112,84]);mixc(ear*.5,[186,104,78])
d2=np.minimum(np.linalg.norm(p-P(eyeL),axis=1),np.linalg.norm(p-P(eyeR),axis=1));er2=er[0]*S;mixc(G3(d2,er2*1.05,.007)*.55*(z>.0),[122,74,56]);mixc(G3(np.abs(x),abs(P(eyeL)[0]),.018)*G3(y,1.525,.006)*(z>.04)*.35,[120,76,62])
jaw=np.clip((mouth[1]+.030-y)/.03,0,1)*np.clip((y-(mouth[1]-.075))/.02,0,1)*np.clip((z+.02)/.04,0,1);mixc(jaw*.40,[112,92,82])
import re as _r
mixc(np.clip((lipU-.30)*1.8,0,1)*.85,[140,78,68]);mixc(np.clip((lipL-.30)*1.8,0,1)*.80,[152,86,76])
seam=G3(y,mouth[1],.0022)*(np.abs(x)<.027)*(z>mouth[2]-.022);mixc(seam*.75,[60,26,24])
hairline=1.545+.075-.06*np.clip((np.abs(x)-.045)/.03,0,1);sc=np.clip((y-hairline)/.012,0,1);mixc(sc*.75,[104,98,96]) # 月代の青み
back=np.clip((.012-z)/.012,0,1)*np.clip((y-1.470)/.012,0,1)*(1-ear);side=np.clip((.034-z)/.006,0,1)*np.clip((y-1.545)/.008,0,1)*(1-np.clip(ear*2,0,1));mixc(np.maximum(back*(1-np.clip(ear*2,0,1)),side)*.94,[22,18,17])
# 口の奥
gz={}
for i in vid:
    k=(round(x[i]/.004),round(y[i]/.004))
    for dx in(-1,0,1):
        for dy in(-1,0,1): gz[(k[0]+dx,k[1]+dy)]=max(gz.get((k[0]+dx,k[1]+dy),-9),z[i])
inn=np.zeros(N)
for i in vid:
    if abs(x[i])<.040 and abs(y[i]-mouth[1])<.045 and z[i]>-.03: inn[i]=np.clip((gz[(round(x[i]/.004),round(y[i]/.004))]-z[i]-.007)/.006,0,1)
mixc(inn,[58,18,18])
bw=np.clip((1.47-y)/.05,0,1);bw=bw*bw*(3-2*bw)
M6=[d*S for d in (old,fat,A,C,exp,blk)]
out=[] # rows: pos3 nrm3 uv2 col3 a04 bn3 morph18
def tri(X,NN,CC,A0,BN,MO):
    out.append(np.concatenate([X,NN,np.zeros((3,2)),CC,np.tile(A0,(3,1)),BN,MO],1))
def quadfaces(F,X,NN,CC,A0):
    for f in F:
        for t in ([0,1,2],[0,2,3])[:len(f)-2]:
            i=[f[k] for k in t];tri(X[i],NN[i],CC[i],A0,np.stack([np.full(3,2.),np.full(3,1.),bw[i]],1),np.concatenate([m[i] for m in M6],1))
quadfaces(hf,p,n,col,[0,0,1,.25])
# 歯
for g in ('helper-upper-teeth','helper-lower-teeth'):
    F=G[g];nn=normals(p,F);quadfaces(F,p,nn,np.tile(s2l([112,100,82]),(N,1)),[0,0,0,.5])
# 眼球：白目・虹彩・瞳
for e in (eyeL,eyeR):
    c=P(np.array([np.sign(e[0])*ec[0],ec[1],ec[2]]));r=er2*1.0;nu,nv=28,20;R=[];U2=[]
    for j in range(nv+1):
        a=(j/nv)**1.35*np.pi*.62
        for i in range(nu): th=i/nu*2*np.pi;R.append([np.sin(a)*np.cos(th),np.sin(a)*np.sin(th),np.cos(a)]);U2.append(a)
    R=np.array(R);U2=np.array(U2);cc=np.tile(s2l([206,196,184]),(len(R),1));iris=.46;m=U2<iris;cc[m]=s2l([62,34,18]);cc[(U2>.36)&(U2<=iris+.02)]=s2l([26,14,10]);cc[U2<.20]=s2l([5,4,4]);red=np.clip((U2-1.0)/.4,0,1)[:,None];cc=cc*(1-red*.6)+s2l([170,90,80])*red*.6
    X=c+R*r*np.array([1,1,1+.0]);X[:,2]+=np.where(U2<iris,r*.05*(1-(U2/iris)**2),0)
    mo=np.zeros((len(R),18));ne=np.argmin(np.linalg.norm(p[vid]-c,axis=1));ring=vid[np.linalg.norm(p[vid]-c,axis=1)<r*1.5]
    for k in range(4): mo[:,k*3:k*3+3]=M6[k][ring].mean(0)
    for j in range(nv):
        for i in range(nu):
            q=[j*nu+i,(j+1)*nu+i,(j+1)*nu+(i+1)%nu,j*nu+(i+1)%nu]
            for t in ([0,1,2],[0,2,3]):
                w=[q[k] for k in t];tri(X[w],R[w],cc[w],[0,0,0,.45],np.tile([2.,2.,0],(3,1)),mo[w])
# 毛：皮膚の上に一本ずつ
tris=np.array([[f[a],f[b],f[c]] for f in hf for a,b,c in ([0,1,2],[0,2,3])[:len(f)-2]]);tc=p[tris].mean(1);ta=np.linalg.norm(np.cross(p[tris[:,1]]-p[tris[:,0]],p[tris[:,2]]-p[tris[:,0]]),axis=1)
def hair(dens,num,dirf,ln,wd,c,kind,lift=.35):
    pr=ta*np.array([dens(q) for q in tc]);pr/=pr.sum()
    for t in rng.choice(len(tris),num,p=pr):
        u,v=rng.random(2)
        if u+v>1:u,v=1-u,1-v
        i=tris[t];w=np.array([1-u-v,u,v]);r=w@p[i];nn=w@n[i];d=np.array(dirf(r),float)+rng.normal(0,.18,3);d-=nn*(d@nn);d/=np.linalg.norm(d);d=d+nn*lift*rng.uniform(.5,1.3);d/=np.linalg.norm(d);sd=np.cross(d,nn);sd/=np.linalg.norm(sd);L=ln*rng.uniform(.6,1.25);W=wd*rng.uniform(.7,1.3);r=r+nn*.0004;mid=r+d*L*.55;tip=r+d*L+np.array([0,-1,0])*L*.12
        mo=np.concatenate([w@m[i] for m in M6]);cc=np.tile(np.maximum(s2l(c)*rng.uniform(.6,1.6),0),(3,1));b=np.tile([2.,1.,w@bw[i]],(3,1));nh=nn*.8+sd*rng.normal(0,.4)
        for X in ([r-sd*W,r+sd*W,mid+sd*W*.8],[r-sd*W,mid+sd*W*.8,mid-sd*W*.8],[mid-sd*W*.8,mid+sd*W*.8,tip]):tri(np.array(X),np.tile(nh,(3,1)),cc,[0,0,kind,0],b,np.tile(mo,(3,1)))
ex,ey=abs(P(eyeL)[0]),P(eyeL)[1];
def brow(q):
    if q[2]<.03:return 0
    k=(abs(q[0])-ex*.42)/(ex*1.25);
    if k<0 or k>1:return 0
    yb=ey+.0185+.006*np.sin(np.pi*min(1,k*1.15))-.004*k;return float(abs(q[1]-yb)<.0031*(1.15-.75*k)+.0008)
hair(brow,430,lambda r:(np.sign(r[0]),.35-.5*(abs(r[0])/ex-.4),0),.0072,.00036,[26,19,15],0)
my=mouth[1];mz=mouth[2]
hair(lambda q:float(q[2]>.05 and my+.0045<q[1]<my+.0165-abs(q[0])*.12 and .0025<abs(q[0])<.034),700,lambda r:(np.sign(r[0])*.9,-.55,.1),.0125,.00055,[20,16,14],2)
hair(lambda q:float(q[2]>.02 and q[1]<my-.013 and q[1]>my-.055 and abs(q[0])<.021),800,lambda r:(0,-1,.12),.024,.00065,[22,18,15],22)
def full(q):
    if q[2]<-.005 or q[1]>my+.045 or q[1]<my-.062:return 0
    a=abs(q[0]);lim=my+.012-(.055-a)*.9 if a<.055 else my+.045
    return float(q[1]<lim and a>.018 or (q[1]<my-.016))
hair(full,1500,lambda r:(np.sign(r[0])*.15,-1,.25),.020,.00065,[22,18,15],23)
a=np.concatenate(out).astype(np.float32);print('head tris',len(a)//3)
np.save('head/head.npy',a)
# ── 手：指を曲げて握らせる
W=json.load(open(D+'rigs/default_weights.mhw'))['weights'];jt=lambda k:B[np.unique([i for f in G[k] for i in f])].mean(0)
wr=jt('joint-l-hand');m2,m5=jt('joint-l-finger-2-1'),jt('joint-l-finger-5-1');m3=jt('joint-l-finger-3-1')
X=B.copy();rot=lambda q,o,ax,an:o+(q-o)*np.cos(an)+np.cross(ax,(q-o))*np.sin(an)+np.outer((q-o)@ax,ax)*(1-np.cos(an))
ydn=(m3-wr)/np.linalg.norm(m3-wr);fr=(m2-m5);fr-=ydn*(fr@ydn);fr/=np.linalg.norm(fr);lat=np.cross(-ydn,fr) # x = y×z
hand=[f for f in bf if all(np.linalg.norm(B[i]-(wr*.5+m3*.5))<1.75 and (B[i]-wr)@ydn>-.55 and B[i][0]>0 for i in f)]
hv=np.unique([i for f in hand for i in f]);print('hand faces',len(hand))
wn=lambda b:(lambda d:np.bincount([int(i) for i,_ in d],[w for _,w in d],N))(W[b])
keys=[k for k in W if 'finger' in k and k.endswith('.L')];print(keys)
for fi in range(1,6):
    js=[jt(f'joint-l-finger-{fi}-{k}') for k in (1,2,3,4)];axd=(js[3]-js[0]);axd/=np.linalg.norm(axd)
    if fi>1: ax=-fr;ang=[62,88,48]
    else: ax=None;ang=[14,42,46]
    ws=[wn(f'finger{fi}-{k}.L') for k in (1,2,3)]
    cum=[ws[0]+ws[1]+ws[2],ws[1]+ws[2],ws[2]]
    for k in (2,1,0):
        if fi==1: # 親指は人差し指の側面へ被せる
            ax2=fr
        else: ax2=ax
        Y=rot(X,js[k],ax2,np.radians(ang[k]));X=X*(1-cum[k][:,None])+Y*cum[k][:,None]
S2=.098;Q=(X-wr);q=np.stack([Q@lat,-(Q@ydn),Q@fr],1)*S2;print('hand range',q[hv].min(0),q[hv].max(0))
hp=q+np.array([.20,.79,0]);hn=normals(hp,hand)
if (hn[hv]*(hp[hv]-hp[hv].mean(0))).sum()<0:hn=-hn
hc=np.tile(skin*.92,(N,1));out=[]
tipm=np.zeros(N)
for fi in range(1,6):
    tj=jt(f'joint-l-finger-{fi}-4');tipm=np.maximum(tipm,np.exp(-(np.linalg.norm(B-tj,axis=1)/.09)**2))
hc=hc*(1-tipm[:,None]*.35)+s2l([200,150,125])*tipm[:,None]*.35
for f in hand:
    for t in ([0,1,2],[0,2,3])[:len(f)-2]:
        i=[f[k] for k in t];tri(hp[i],hn[i],hc[i],[0,0,1,.25],np.tile([5.,5.,0],(3,1)),np.zeros((3,18)))
h=np.concatenate(out).astype(np.float32);print('hand tris',len(h)//3);np.save('head/hand.npy',h)
# 書き出し：頂点をまとめて添字つきに
def pack(a,name):
    k=np.round(a*20000).astype(np.int64);_,ix,inv=np.unique(k,axis=0,return_index=True,return_inverse=True);v=a[ix];return v,inv.reshape(-1).astype(np.uint32)
bl=b'';hd=[]
for a in (np.load('head/head.npy'),h):
    v,i=pack(a,'');mo=np.clip(np.round(v[:,18:]/.04*127),-127,127).astype(np.int8);hd+=[len(v),len(i)]
    pos=np.round(v[:,:3]*16000).astype(np.int16);nr=np.clip(np.round(v[:,3:6]/np.maximum(np.linalg.norm(v[:,3:6],axis=1,keepdims=True),1e-6)*127),-127,127).astype(np.int8);co=np.clip(np.round(np.sqrt(np.clip(v[:,8:11],0,1))*255),0,255).astype(np.uint8);a0=np.stack([v[:,13],np.round(v[:,14]*100)],1).astype(np.uint8);bn=np.stack([v[:,15],v[:,16],np.round(v[:,17]*255)],1).astype(np.uint8)
    for q in (pos,nr,co,a0,bn,mo,i.astype(np.uint16)): b=q.tobytes();bl+=b+b'\0'*(-len(b)%4)
    print('verts',len(v))
open('new/data/head.bin','wb').write(struct.pack('<4I',*hd)+bl);print(os.path.getsize('new/data/head.bin'))
