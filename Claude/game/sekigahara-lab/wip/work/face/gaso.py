# 肖像と 3D の同じ場所の線形RGBを比べる： python gaso.py <名前>
import sys,numpy as np
from PIL import Image
F='D:/AI/Nao_u_BOT/GPT/.tmp/sekigahara-work/face/';K=F+'kiroku/sakon/'+sys.argv[1]+'/'
A,B=[np.asarray(Image.open(K+n).convert('RGB').resize((480,558),Image.LANCZOS),float)/255 for n in('0_shozo.jpg','3d.jpg')]
A,B=[np.where(x<.04045,x/12.92,((x+.055)/1.055)**2.4) for x in(A,B)]
P=dict(白目近=(190,167,3),白目遠=(59,186,3),虹彩下近=(171,176,2),虹彩上近=(168,164,2),まぶた近=(185,151,3),まぶた外=(205,156,3),眉骨外=(225,150,4),額=(170,110,4),鼻梁=(90,190,4),頬=(215,260,10),頬骨=(250,200,8),下唇=(100,351,3),上唇=(95,338,3),鼻の下=(130,287,3),小鼻=(145,262,3),顎=(100,410,8),口髭右=(180,335,6),口髭中=(110,305,4),もみあげ=(335,235,6),眉芯=(150,140,3),眉尻=(215,125,3))
R={}
for n,(x,y,r) in P.items():
    a=A[y-r:y+r+1,x-r:x+r+1].mean((0,1));b=B[y-r:y+r+1,x-r:x+r+1].mean((0,1));L=lambda v:v@[.2126,.7152,.0722];R[n]=L(b)/L(a)
    print(f'{n}\t肖像 {np.round(a,3)}\t3D {np.round(b,3)}\t明るさの比 {L(b)/L(a):.2f}')
