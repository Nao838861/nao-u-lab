# まぶたの縁の位置（肖像のカメラの右 a・上 b、mm）と眼球からの浮き（視線方向 mm）の表： python me_hyo.py
import numpy as np,hs2
w,h=960,1116;f='hikari/suki/sakon_';R=lambda k:np.fromfile(f+k+'.bin',np.float32).reshape(h,w,4)[::-1]
g0,g1,P=R('g0'),R('g1'),R('p');_,v,r,u=hs2.cam_axes('sakon');sk=np.floor(g1[...,3]*.5)==2;al=g0[...,:3]**2;q=P[...,:3]*1000-[0,1545,0];A,B,T=q@r,q@u,q@v
def hyo(x0,x1,y0,y1):
    b=np.zeros((h,w),bool);b[y0:y1,x0:x1]=1;e=b&~sk&(P[...,3]<1)&(al.sum(-1)>.015)&(abs(q[...,1])<12);O=[]
    for x in range(x0,x1,5):
        ys=np.nonzero(e[:,x])[0]
        if len(ys)<4: continue
        l=[x]
        for y,d in((ys.min(),-1),(ys.max(),1)):
            for t in range(1,30):
                if sk[y+d*t,x]: k=y+d*(t+1);l+=[A[k,x],B[k,x],T[k,x]-T[y-d*2,x]];break
            else: l+=[np.nan]*3
        O.append(l)
    return np.array(O)
if __name__=='__main__':
    np.set_printoptions(suppress=True,precision=1,linewidth=150)
    for n,z in dict(左目=(295,420,310,380),右目=(45,160,345,400)).items(): print(n,'x | 上 a b 浮き | 下 a b 浮き');print(hyo(*z))
