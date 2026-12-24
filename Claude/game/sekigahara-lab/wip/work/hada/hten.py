# 点ごとの明るさの比（3D÷肖像、線形の輝度）と、四つの光の内訳： python hten.py 画.jpg:枚目 …（480×558 の倍数の画）
import sys,json,numpy as np
from PIL import Image
P=dict(鼻梁=(90,190,4),頬=(215,260,10),頬骨=(250,200,8),顎=(100,410,8),小鼻=(145,262,3),眉骨外=(225,150,4),まぶた近=(185,151,3),まぶた外=(205,156,3),白目近=(190,167,3),虹彩下近=(171,176,2),眉芯=(150,140,3),眉尻=(215,125,3),もみあげ=(335,235,6))
lin=lambda f,n=0:(lambda a:np.where(a<=.04045,a/12.92,((a+.055)/1.055)**2.4))(np.asarray((lambda im:im.crop((n*round(im.height*480/558),0,(n+1)*round(im.height*480/558),im.height)).resize((480,558),Image.LANCZOS) )(Image.open(f).convert('RGB')),float)/255)@[.2126,.7152,.0722]
m=lambda A,p:float(np.median(A[p[1]-p[2]:p[1]+p[2]+1,p[0]-p[2]:p[0]+p[2]+1]))
S=lin('../face/pc/sakon.jpg');o={}
for a in sys.argv[1:]: f,n=a.split(':');A=lin(f,int(n));o[a]={k:round(m(A,p)/m(S,p),2) for k,p in P.items()};print(a,o[a])
C=[lin('hikari/c_sakon.jpg',k) for k in range(4)];print('内訳 当/補/空/下 %');H=json.load(open('hikari/hikari.json'))
for k,p in P.items(): v=np.array([m(c,p) for c in C]);print(k,(v/max(v.sum(),1e-6)*100).round().astype(int).tolist(),end=' ')
