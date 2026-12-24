# まぶたの縁と眼球の隙間（mm）を、画素の位置から測る： python me_suki.py（先に meas を hikari/suki へ）
import numpy as np
w,h=960,1116;f='hikari/suki/sakon_';g1=np.fromfile(f+'g1.bin',np.float32).reshape(h,w,4)[::-1];P=np.fromfile(f+'p.bin',np.float32).reshape(h,w,4)[::-1];g0=np.fromfile(f+'g0.bin',np.float32).reshape(h,w,4)[::-1]
k=np.floor(g1[...,3]*.5);sk=k==2;al=g0[...,:3]**2
Y,X=np.mgrid[0:h,0:w]
for nm,(x0,x1,y0,y1) in dict(左目=(295,420,310,380),右目=(30,160,345,400)).items():
    b=np.zeros((h,w),bool);b[y0:y1,x0:x1]=1;e=b&~sk&(P[...,3]<1)&(al.sum(-1)>.015)&(abs(P[...,1]-1.545)<.012)
    for side,d in dict(上=-1,下=1).items():
        o=[]
        for x in range(x0,x1,5):
            ys=np.nonzero(e[:,x])[0]
            if len(ys)<4: o.append((x,None));continue
            y=ys.min() if d<0 else ys.max();p=P[y-d*2,x,:3]
            for t in range(1,26):
                q=y+d*t
                if sk[q,x]: o.append((x,round(float(np.linalg.norm(P[q+d,x,:3]-p)*1000),1),round(float((P[q+d,x,2]-p[2])*1000),1)));break
            else:o.append((x,'毛'))
        print(nm,side,'(画のx, 隙間mm, 前後mm)',o)
