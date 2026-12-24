# 跳ね返りの量： python hane.py 作る / 読む
import sys
from toku import *
import hs
g0,g1,P,D,d,I=hs.load('sakon');w=ns['w'];y0,x0=ns['y0'],ns['x0'];y1,x1=ns['y1'],ns['x1'];N=32;pts=[];cell=[]
for a in range(N):
    for b in range(N):
        if not ok[a,b]: continue
        Y0,Y1,X0,X1=y0+(y1-y0)*a//N,y0+(y1-y0)*(a+1)//N,x0+(x1-x0)*b//N,x0+(x1-x0)*(b+1)//N
        for fy in(.25,.75):
            for fx in(.25,.75):
                y,x=int(Y0+(Y1-Y0)*fy),int(X0+(X1-X0)*fx);n=g1[y,x,:3]
                if P[y,x,3]>=1 or np.linalg.norm(n)<.5: continue
                pts.append([*P[y,x,:3].round(5).tolist(),*n.round(4).tolist()]);cell.append((a,b,y,x))
if sys.argv[1]=='作る':
    h=hr.Hk()['sakon'];json.dump(dict(s=dict(id='sakon',key=h['key'],fill=h['fill'],sky=h['sky'],ground=h['ground']),pts=pts),open('hikari/hane.json','w'));L=hr.L(h);cam=hr.O['sakon']['c1'];json.dump([dict(id='sakon',cam=cam,L=L,mode=0,bg=[0,0,0],hb=q) for q in(0,.6)],open('hikari/hane_e.json','w'));print(len(pts))
else:
    Eb=np.array(json.load(open('hikari/hane_out.json')));al=np.array([g0[y,x,:3]**2 for _,_,y,x in cell]);ad=(al*Eb[:,:3])@W;Z=np.zeros((N,N));C=np.zeros((N,N))
    for (a,b,_,_),q in zip(cell,ad): Z[a,b]+=q;C[a,b]+=1
    Z=Z/np.maximum(C,1);A=f('hikari/hane_e.jpg',0);B6=f('hikari/hane_e.jpg',1);z=Z[ok];show(A[ok],'跳ね返り 0');show(B6[ok],'いまの式(.6)');show(A[ok]+z,'測った一回反射');zz=z/(1-.2);show(A[ok]+zz,'多重に伸ばす')
    print('部位ごとの 直接の光に対する跳ね返りの比（測定／いまの式）',{r_:(round(float(np.median(z[R==r_]/A[ok][R==r_])),2),round(float(np.median((B6[ok]-A[ok])[R==r_]/A[ok][R==r_])),2)) for r_ in sorted(set(R))});print('塞がれた割合',{r_:round(float(np.mean([Eb[i,3] for i,c in enumerate(cell) if Rg[c[0],c[1]]==r_])),2) for r_ in sorted(set(R))})
