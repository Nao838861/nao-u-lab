import json,sys,numpy as np,glob
def load(d,a=0,b=None):
    m=json.load(open(d+'/meta.json')); f=sorted(glob.glob(d+'/p*.bin'))[a:b]; P=np.stack([np.fromfile(x,'f4').reshape(-1,4) for x in f]); return m,P
def rev(P,step=1.2):
    # osc.mjs と同じ数え方：1.2m 以上動くごとに向きを取り、前の向きと逆なら1回
    F,N=P.shape[:2]; s=P[0,:,[0,2]].T.copy(); d=np.zeros((N,2)); r=np.zeros(N,int); R=np.zeros((F,N),int)
    for k in range(1,F):
        ok=P[k,:,3]>.3; e=P[k][:,[0,2]]-s; L=np.hypot(*e.T); mv=(L>step)&ok; b=mv&((d*e).sum(1)<0); r[b]+=1; d[mv]=e[mv]/L[mv,None]; s[mv]=P[k][mv][:,[0,2]]; R[k]=r
    return R
if __name__=='__main__':
    for d in sys.argv[1:]:
        m,P=load(d); R=rev(P); C={c['id']:c for c in m['cohorts']}; r=R[-1]; print(d,P.shape,'3回以上',(r>=3).sum(),'/',len(r),'info t')
        B={}
        for i,c in enumerate(m['co']):
            if c in C: q=B.setdefault(C[c]['unit']+' '+C[c]['role'],[0,0,[]]); q[0]+=1; q[1]+=r[i]>=3; r[i]>=3 and q[2].append(P[-1,i,[0,2]])
        for k,q in sorted(B.items(),key=lambda x:-x[1][1])[:8]: print('  ',k,q[0],q[1],np.median(q[2],0).round() if q[2] else '')
