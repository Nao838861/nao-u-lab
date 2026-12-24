# 光を探す。四つの光（当たる・補助・空・下）の向きと強さで、明暗の差を最小に。続けて「どんな遠い光でも」の下限を出す
from toku import *
def mixw(d,k=60): w=np.exp(k*(DB@np.asarray(d)-1));return (B*(w/w.sum())[:,None]).sum(0)
az=np.arange(-100,101,10);el=np.arange(-20,81,10)
C=[(a,e,np.sin(np.radians(a))*np.cos(np.radians(e))*r+np.sin(np.radians(e))*u+np.cos(np.radians(a))*np.cos(np.radians(e))*v) for a in az for e in el];M=np.stack([mixw(c[2]) for c in C])
def errs(P): g=t.mean()/P.mean(-1,keepdims=True);d=np.log2((P*g+.004)/(t+.004));return (d*d).mean(-1)
def saga(robust=False):
    G=[(f_,s,g) for f_ in(0,.1,.2,.35) for s in(.2,.35,.5) for g in(0,.08,.2)];res=[]
    for i,c in enumerate(C):
        if not(abs(c[0])<=90 and 10<=c[1]<=70): continue
        for f_,s,g in G: e=errs(M[i]+f_*M+s*SKY+g*GND);j=int(e.argmin());res.append((float(e[j]),i,j,f_,s,g))
    res.sort();out=[];seen=set()
    for q in res:
        if (q[1],q[2]) in seen: continue
        seen.add((q[1],q[2]));
        if len(out)>=25: break
        i,j=q[1:3];fn=lambda x:errs(M[i]+abs(x[0])*M[j]+abs(x[1])*SKY+abs(x[2])*GND)+.02*(np.log((abs(x[1])+.02)/.35))**2*.3+.01*abs(x[2]);o=minimize(fn,q[3:],method='Nelder-Mead');out.append((float(errs(M[i]+abs(o.x[0])*M[j]+abs(o.x[1])*SKY+abs(o.x[2])*GND)),i,j,*map(abs,o.x)))
    return sorted(out)
if __name__=='__main__':
    S=saga();
    for q in S[:10]: print(round(q[0]**.5,3),'当',C[q[1]][:2],'補',C[q[2]][:2],[round(float(z),3) for z in q[3:]])
    q=S[0];show(M[q[1]]+q[3]*M[q[2]]+q[4]*SKY+q[5]*GND,'最良')
    # 下限：96 向きの光を自由に（負は不可）
    def fg(x): P=np.exp(x)@B;g=t.mean()/P.mean();d=np.log2((P*g+.004)/(t+.004));w=2*d/np.log(2)*g/(P*g+.004)/len(t);s=(w@P)/P.mean()/len(t);return float((d*d).mean()),np.exp(x)*(B@w-s*B.sum(1))
    o=minimize(fg,np.full(96,-3.),jac=True,method='L-BFGS-B',bounds=[(-12,4)]*96,options=dict(maxiter=600));P=np.exp(o.x)@B;show(P,'下限');k=np.argsort(-o.x)[:10];print([(np.round(np.degrees([np.arctan2(DB[a]@r,DB[a]@v),np.arcsin(DB[a]@u)])).tolist(),round(float(np.exp(o.x[a])/np.exp(o.x).sum()),2)) for a in k])
