# 目の縦の並び（線形輝度×100）。列ごとに 肖像／3D
import sys,numpy as np
from PIL import Image
lin=lambda c:np.where(c<=.04045,c/12.92,((c+.055)/1.055)**2.4)
A=lambda f:lin(np.asarray(Image.open(f).convert('RGB').resize((480,558),Image.LANCZOS))/255.)@[.2126,.7152,.0722]
K=f'kiroku/sakon/{sys.argv[1]}/';a,b=A(K+'0_shozo.jpg'),A(K+'3d.jpg')
for t,xs,ys in(('手前',(160,168,176,186,196,206,216,226),range(130,192,4)),('奥',(28,36,44,54,62,70,78),range(150,204,4))):
    print(t,'y  ',' '.join(f'{y:3}' for y in ys))
    for x in xs:
        for n,m in(('肖',a),('３',b)): print(f'{x:4}{n}',' '.join(f'{100*m[y-1:y+2,x-1:x+2].mean():3.0f}' for y in ys))
