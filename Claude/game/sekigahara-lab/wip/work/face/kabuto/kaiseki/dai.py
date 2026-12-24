# 前立の台・燭台・吹返：左右対称の板として解く。向きは鉢の解と共有
import json; from toku import *
d=json.load(open('kai1.json'));v=d['v'];T,B,ring,br,sk,fr=build(v);P=lambda p:proj(T(p))
bz=lambda x,y:v['cz']+v['b']*np.sqrt(max(0,1-(x/v['a'])**2))
# 台：外の弧 7点・先・谷・内の先・内の弧 5点（右半分、mm）。z = z0 + k x² + s (y-yb)
O0=np.array([[0,68],[15,69],[30,73],[42,82],[52,95],[60,110],[66,124]],float);V0=np.array([[52,116]],float);I0=np.array([[42,126],[37,112],[30,101],[20,95],[0,92]],float)
n=[len(O0),1,len(I0)]
def unpack(x):
    q=x[:26].reshape(-1,2);O=O0+q[:7]*[10,12];O[0,0]=0;V=V0+q[7]*[10,12];I=I0+q[8:13]*[10,12];I[-1,0]=0;return O,V,I,bz(0,0)+9+x[26]*2,-.007+x[27]*.0015,-.12+x[28]*.1,x[29]*4,x[30]*4
def pl(Q,z0,k,s,x0,yw):
    a=yw*r;X=Q[:,0];Z=k*X**2+s*(Q[:,1]-70);return np.stack([x0+X*np.cos(a)+Z*np.sin(a),Q[:,1],z0-X*np.sin(a)+Z*np.cos(a)],-1)
def smooth(Q):
    t=np.linspace(0,len(Q)-1,len(Q)*6);i=np.clip(t.astype(int),0,len(Q)-2);f=(t-i)[:,None];g=lambda j:Q[np.clip(j,0,len(Q)-1)];return .5*(2*g(i)+(g(i+1)-g(i-1))*f+(2*g(i-1)-5*g(i)+4*g(i+1)-g(i+2))*f**2+(3*g(i)-g(i-1)-3*g(i+1)+g(i+2))*f**3)
mir=lambda Q:Q*[-1,1]
def rd(x,det=0):
    O,V,I,z0,k,s,x0,yw=unpack(x);f=lambda Q:P(pl(Q,z0,k,s,x0,yw));so=smooth(np.vstack([mir(O[:0:-1]),O]));si=smooth(np.vstack([mir(I[:-1]),I[::-1]]));o={}
    o['台の外の弧']=seg(G['daiO'],f(so));o['台の内の弧']=seg(G['daiI'],f(si))
    o['台の先と谷']=np.vstack([f(mir(O[-1:]))-G['daiO'][0],f(O[-1:])-G['daiO'][-1],f(mir(I[:1]))-G['daiI'][0],f(I[:1])-G['daiI'][-1],f(mir(V))-[198,182],f(V)-[395,173]])
    if det:return o,(O,V,I,z0,k,s,x0,yw)
    return np.concatenate([np.ravel(q) for q in o.values()]+[x*1.0,np.ravel(O[:-2]-2*O[1:-1]+O[2:])*.4,np.ravel(I[:-2]-2*I[1:-1]+I[2:])*.4])
s=least_squares(rd,np.zeros(31),loss='soft_l1',f_scale=4,max_nfev=100);o,D=rd(s.x,1)
for kk,q in o.items(): m=mag(q)*MM;print(kk,'中央 %.2f 最大 %.2f mm'%(np.median(m),m.max()))
O,V,I,z0,k,sl,x0,yw=D;print('台',np.round(O,1).tolist(),np.round(V,1).tolist(),np.round(I,1).tolist(),'z0 %.1f k %.4f s %.2f x0 %.1f yw %.1f'%(z0,k,sl,x0,yw),'鉢の前 z %.1f'%bz(0,0))
# 吹返：中心の線（根元 S→曲げ M→先 E）と、幅の向き、幅の5点。左右同じ形
F0=dict(sx=92,sy=38,sz=48,mx=112,my=62,mz=68,ex=128,ey=98,ez=52,ya=58,yb=48,w0=4,w1=11,w2=17,w3=17,w4=9,p=0);FS=dict(sx=12,sy=12,sz=8,mx=10,my=12,mz=8,ex=12,ey=12,ez=10,ya=7,yb=7,w0=2,w1=3,w2=4,w3=4,w4=3,p=8);FK=list(F0)
def fuk(f,s=1,U=(-1,1),nv=17):
    t=np.linspace(0,1,nv)[:,None];S,M,E=[np.array([f[k+c] for c in 'xyz'])*[s,1,1] for k in 'sme'];C=(1-t)**2*S+2*t*(1-t)*M+t*t*E;w=np.interp(t[:,0],np.linspace(0,1,5),[f['w%d'%i] for i in range(5)]);w=np.where(t[:,0]>.8,f['w4']+(f['w3']-f['w4'])*np.sqrt(np.clip(1-((t[:,0]-.75)/.25)**2,0,1)),w)
    a=(f['ya']+(f['yb']-f['ya'])*t[:,0])*r;d=np.stack([s*np.sin(a),np.full_like(a,np.sin(f['p']*r)),np.cos(a)],-1);return [C+d*(w*u)[:,None] for u in U]
def rf(x,det=0):
    f={k:F0[k]+x[i]*FS[k] for i,k in enumerate(FK)};o={}
    for s,g,nm in((1,'fukR','吹返 手前'),(-1,'fukL','吹返 奥')):
        a,b=fuk(f,s);L=P(np.vstack([a,b[::-1],a[:1]]));o[nm]=np.vstack([seg(G[g],L),seg(L[:-1:2],np.vstack([G[g],G[g][:1]]) if g=='fukR' else np.vstack([G[g],G[g][:1]]))*.6])
    if det:return o,f
    return np.concatenate([np.ravel(q) for q in o.values()]+[x*3.0])
best=None
for sd in range(6):
    q=least_squares(rf,np.random.RandomState(sd).randn(len(FK))*.6*(sd>0),loss='soft_l1',f_scale=4,max_nfev=120)
    if best is None or q.cost<best.cost:best=q
o,f=rf(best.x,1);print({k:round(float(q),1) for k,q in f.items()})
for kk,q in o.items(): m=mag(q)*MM;print(kk,'中央 %.2f 最大 %.2f mm'%(np.median(m),m.max()))
json.dump(dict(c1=d['c1'],v=v,dai=dict(O=O.tolist(),V=V.tolist(),I=I.tolist(),z0=z0,k=k,s=sl,x0=x0,yw=yw),fuk=f),open('kai2.json','w'))
from PIL import Image,ImageDraw
im=Image.open('miru.jpg');A=ImageDraw.Draw(im)
def L(p,c):A.line([tuple(q*2) for q in p],fill=c,width=2)
g=lambda Q:P(pl(Q,z0,k,sl,x0,yw));L(g(np.vstack([mir(V),mir(O[:0:-1]),O,V,I,mir(I[::-1]),mir(V)])),(255,120,255))
for s in(1,-1):
    a,b=fuk(f,s);L(P(np.vstack([a,b[::-1],a[:1]])),(255,160,60))
im.save('miru2.jpg',quality=88)
