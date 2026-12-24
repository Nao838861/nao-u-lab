# 記録を、画面の座標（1/8 画素の int16）と往復の回数にまとめる。→ comp/<clip>.bin, .json
import json,sys,numpy as np,glob,os; from ana import load,rev
os.makedirs('comp',exist_ok=True); G=3455
def proj(vp,X):
    M=np.array(vp).reshape(4,4).T; h=np.concatenate([X,np.ones(X.shape[:-1]+(1,))],-1)@M.T; w=h[...,3:4]; return np.concatenate([(h[...,:1]/w*.5+.5)*1920,(.5-h[...,1:2]/w*.5)*1080],-1)
out={}
for d in sys.argv[1:]:
    m,P=load(d); R=rev(P); r=R[-1]; c0=np.array(m['co']); X=P[:,:,:3].astype(float).copy(); X[:,:,1]+=1.0; S=proj(m['vp'],X); on=((S[...,0]>-40)&(S[...,0]<1960)&(S[...,1]>-40)&(S[...,1]<1120)).any(0); mv=np.hypot(*np.moveaxis(np.ptp(P[:,:,[0,2]],axis=0),1,0))>1.0
    k=np.where((on&mv)|(c0==G))[0]; np.clip(S[:,k]*8,-32000,32000).astype('<i2').tofile(f'comp/{d}.bin'); np.minimum(R[:,k],255).astype('u1').tofile(f'comp/{d}.rev')
    I=sum((json.load(open(f)) for f in sorted(glob.glob(d+'/info*.json'))),[]); j=[c['id'] for c in m['cohorts']].index(G); D=np.array([x['duel'][j] for x in I]); T=np.where((D[:,4]>0)[:,None],D[:,:2],D[:,:2]+D[:,8:10]); y=[]
    for f in range(len(T)):
        e=np.hypot(P[f,:,0]-T[f,0],P[f,:,2]-T[f,1]); y.append(float(P[f,np.argmin(e),1]))
    TT=np.stack([T[:,0],np.array(y)+.3,T[:,1]],1); g0=P[:,c0==G]; CC=np.stack([D[:,8],np.full(len(T),np.median(g0[0,:,1])+.3),D[:,9]],1); J=np.hypot(*np.diff(T,axis=0).T); w=np.hypot(*np.moveaxis(np.diff(g0[:,:,[0,2]],axis=0),2,0)).sum(0)
    st=np.array([x['simT'] for x in I]); gt=[x['t'] for x in I]; A=np.array([x['duel'] for x in I]); kind=np.where(A[:,:,4]>0,2,np.where((A[:,:,2]!=0)|(A[:,:,3]!=0),1,0)); s0=(kind==0).mean(0); s2=(kind==2).mean(0); ix={c['id']:i for i,c in enumerate(m['cohorts'])}; o=[ix[c] for c,q in zip(c0,r) if q>=3 and c in ix]
    out[d]=dict(n=len(k),frames=P.shape[0],osc=[int((q>=3).sum()) for q in R],all=len(r),grp=[int(i) for i in np.where(c0[k]==G)[0]],place=proj(m['vp'],TT).round(1).tolist(),center=proj(m['vp'],CC).round(1).tolist(),jump=[0]+J.round(1).tolist())
    print(d,'対象',len(k),'往復',(r>=3).sum(),len(r),'組の移動',np.hypot(*np.diff(D[:,8:10],axis=0).T).sum().round(1),'跳び>3m',(J>3).sum(),'中央',np.median(J[J>3]).round(1),'持ち場の道のり',J.sum().round(),'1人の道のり中央',np.median(w).round(1),'人',g0.shape[1],'戦況の刻み',(np.diff(st)!=0).sum(),'倍',(gt[-1]-gt[0])/(179/30),'往復者 控え8割超/入替/対',(s0[o]>.8).sum(),((s0[o]<=.8)&(s2[o]<=.8)).sum(),(s2[o]>.8).sum())
json.dump(out,open('comp/data.json','w'))
