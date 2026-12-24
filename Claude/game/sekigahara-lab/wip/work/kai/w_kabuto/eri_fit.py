# 白い襟の内と外の縁を、左右の形＋左右差（重ね着の分）で肖像の線へ合わせる → eri.json（m）
import json; from toku import *; from mune import B
v=json.load(open('mune.json'));R=rot([v['pi'],v['yw'],v['ro']]);T=lambda p:(np.asarray(p,float)*v['s'])@R.T+[v['tx'],v['ty'],v['tz']]
A0=np.array([[62,-64,-10],[52,-92,50],[26,-126,104],[2,-170,146]],float);B0=np.array([[72,-70,-12],[66,-100,55],[42,-140,108],[8,-172,149]],float)
SA=np.array([[10,10,12],[12,14,14],[12,14,10],[5,3,3]],float);SB=SA.copy()
def cr(P,n=40):
    P=np.vstack([2*P[0]-P[1],P,2*P[-1]-P[-2]]);o=[]
    for t in np.linspace(0,3-1e-6,n):
        i=int(t);u=t-i;a,b,c,d=P[i:i+4];o.append(.5*(2*b+(c-a)*u+(2*a-5*b+4*c-d)*u*u+(3*b-a-3*c+d)*u**3))
    return np.array(o)
def un(x):
    x=x.reshape(4,4,3);A=A0+x[0]*SA;Bq=B0+x[1]*SB;return [[(A+s*x[2]*4)*[s,1,1],(Bq+s*x[3]*4)*[s,1,1]] for s in(1,-1)]
siL=np.vstack([B['siL'],[[443,730],[452,761]]]);siR=np.vstack([B['siR'],[[443,730],[452,761]]])
def res(x,det=0):
    q=un(x);P=lambda c:proj(T(cr(c)));o=[seg(siR,P(q[0][0])),seg(siL,P(q[1][0])),seg(B['soR'],P(q[0][1])),seg(B['soL'],P(q[1][1]))]
    return o if det else np.concatenate([np.ravel(a) for a in o]+[x*1.2])
s=least_squares(res,np.zeros(48),loss='soft_l1',f_scale=5,max_nfev=60);o=res(s.x,1)
for n,a in zip(('内 右','内 左','外 右','外 左'),o):m=mag(a)*MM;print(n,'中央 %.2f 最大 %.2f mm'%(np.median(m),m.max()))
q=un(s.x);f=lambda P:[[round(float(p[0])/1000,4),round(1.5+float(p[1])/1000,4),round(float(p[2])/1000,4)] for p in P];J={'R':[f(q[0][0]),f(q[0][1])],'L':[f(q[1][0]),f(q[1][1])]};print(json.dumps(J));json.dump(J,open('eri.json','w'))
