import json,numpy as np
D={}
for k in('G0','G1'):
    L=json.load(open(f'kuz/{k}/g.json')); ids=set.intersection(*[{q[0] for q in f['r']} for f in L]); A=np.array([[v[1:] for v in sorted(q for q in f['r'] if q[0] in ids)] for f in L]); I=sorted(ids); vp=np.array(L[0]['vp']).reshape(4,4).T
    P=np.c_[A[50][:,:3]+[0,1,0],np.ones(len(I))]@vp.T; s=np.c_[(P[:,0]/P[:,3]*.5+.5)*1920,(.5-P[:,1]/P[:,3]*.5)*1080]
    v=np.hypot(np.diff(A[:,:,0],axis=0),np.diff(A[:,:,2],axis=0))*30; ln=np.abs(np.diff(A[:,:,4],2,axis=0)).mean(0); a2=np.abs(np.diff(v,2,axis=0)).mean(0); mv=v.mean(0)>.4; ok=mv&(P[:,3]>0)&(s[:,0]>0)&(s[:,0]<1920)&(s[:,1]>0)&(s[:,1]<1080)&(A[:,:,5]>.5).all(0)
    print(k,len(I),'歩く・映る',ok.sum(),'傾き二階差分 中央',np.median(ln[ok]).round(3),'速さ',np.median(a2[ok]).round(3)); D[k]={i:(ln[n],s[n],v[:,n].mean(),P[n,3]) for n,i in enumerate(I) if ok[n]}
B=[(i,*[round(float(D[k][i][0]),3) for k in D],[D[k][i][1].round().tolist() for k in D],round(float(D['G0'][i][3]),1),round(float(D['G0'][i][2]),2)) for i in D['G0'] if i in D['G1']]
print(len(B)); print(*sorted(B,key=lambda q:q[4])[:14],sep='\n')
