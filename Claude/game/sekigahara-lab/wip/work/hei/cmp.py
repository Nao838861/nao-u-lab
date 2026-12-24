import json,numpy as np; from ana import load,rev
for d in ('v0w','v0c','v1w'):
    m,P=load(d); r=rev(P)[-1]; print(d,P.shape,(r>=3).sum(),len(r),m['scene']['at'])
a,A=load('v0w'); b,B=load('v0c'); ia={i:k for k,i in enumerate(a['ids'])}; k=[(ia[i],j) for j,i in enumerate(b['ids']) if i in ia]; x=np.array(k); D=np.abs(A[:,x[:,0],:3]-B[:,x[:,1],:3]).max(2); print('w と c の位置の差 最大',D.max(1)[[0,60,89,90,120,179]])
