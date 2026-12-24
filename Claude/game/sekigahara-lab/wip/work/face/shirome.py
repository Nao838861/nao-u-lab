import sys,numpy as np
from PIL import Image
lin=lambda c:np.where(c<=.04045,c/12.92,((c+.055)/1.055)**2.4)
A=lambda f:lin(np.asarray(Image.open(f).convert('RGB').resize((480,558),Image.LANCZOS))/255.)@[.2126,.7152,.0722]
P=dict(手前内=(185,166,2),手前中=(190,170,2),手前外=(196,170,1),奥=(56,186,2),奥右=(64,188,2),虹彩下=(168,175,2),上瞼=(185,152,2),下瞼=(185,189,2),目尻外=(222,170,4),頬=(200,215,3))
m=lambda i,q:i[q[1]-q[2]:q[1]+q[2]+1,q[0]-q[2]:q[0]+q[2]+1].mean()
for n in sys.argv[1:]:
    a,b=A(f'kiroku/sakon/{n}/0_shozo.jpg'),A(f'kiroku/sakon/{n}/3d.jpg');print(n,' '.join(f'{k} {m(a,q):.3f}/{m(b,q):.3f}' for k,q in P.items()))
