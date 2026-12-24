# 毛と、すぐ隣の肌の明るさの比： python ke_hi.py <回> …
import sys,numpy as np
from PIL import Image
F='D:/AI/Nao_u_BOT/GPT/.tmp/sekigahara-work/face/';lin=lambda c:np.where(c<=.04045,c/12.92,((c+.055)/1.055)**2.4)
P=dict(眉芯=((150,139,5),(150,157,2)),眉中=((180,128,4),(182,143,3)),眉尻=((210,125,5),(222,146,4)),口髭右=((185,337,8),(225,320,6)),口髭左=((45,335,7),(36,285,4)),口髭中=((112,303,6),(150,285,4)),もみ上=((345,175,8),(290,190,6)),もみ下=((334,250,8),(295,250,6)))
A=lambda f:lin(np.asarray(Image.open(f).convert('RGB').resize((480,558),Image.LANCZOS))/255.);m=lambda a,q:a[q[1]-q[2]:q[1]+q[2]+1,q[0]-q[2]:q[0]+q[2]+1].mean((0,1));Y=np.array([.2126,.7152,.0722])
for n in sys.argv[1:]:
    K=F+f'kiroku/sakon/{n}/';a,b=A(K+'0_shozo.jpg'),A(K+'3d.jpg');print('==',n)
    for k,(h,s) in P.items():
        x,y,u,v=m(a,h),m(a,s),m(b,h),m(b,s);c=lambda q:(q/q[1]).round(2)
        print(f'{k}\t毛/肌 肖像{x@Y/(y@Y):.2f} 3D{u@Y/(v@Y):.2f}\t倍 {(u@Y/(v@Y))/(x@Y/(y@Y)):.2f}\t毛の色 肖像{c(x)} 3D{c(u)}\t隣の肌の明るさ 3D/肖像 {v@Y/(y@Y):.2f}')
