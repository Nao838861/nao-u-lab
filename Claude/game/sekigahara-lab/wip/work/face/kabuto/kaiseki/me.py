# 顔の担当と同じ点・同じ画角で、明るさの比（3D÷肖像、線形）
import sys,json,numpy as np
from PIL import Image
F='D:/AI/Nao_u_BOT/GPT/.tmp/sekigahara-work/face/'
P=dict(白目近=(190,167,3),まぶた近=(185,151,3),まぶた外=(205,156,3),眉骨外=(225,150,4),額=(170,110,4),鼻梁=(90,190,4),頬=(215,260,10),頬骨=(250,200,8),下唇=(100,351,3),顎=(100,410,8),眉芯=(150,140,3),眉尻=(215,125,3))
def L(p):
    x=np.asarray(Image.open(p).convert('RGB').resize((480,558),Image.LANCZOS),float)/255;return np.where(x<.04045,x/12.92,((x+.055)/1.055)**2.4)@[.2126,.7152,.0722]
A=L(F+'kiroku/sakon/23_ke_kage/0_shozo.jpg');B=[L(p) for p in sys.argv[1:]]
for n,(x,y,r) in P.items():
    f=lambda a:a[y-r:y+r+1,x-r:x+r+1].mean();print(n,*['%.2f'%(f(b)/f(A)) for b in B])
