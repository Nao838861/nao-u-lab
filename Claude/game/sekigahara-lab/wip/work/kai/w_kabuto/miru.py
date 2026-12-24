# 解いた形の線を肖像へ重ねる
import json; from toku import *; from PIL import Image,ImageDraw
d=json.load(open('kai1.json'));v=d['v'];T,B,ring,br,sk,fr=build(v);P=lambda p:proj(T(p),d['c1'])*2
im=Image.open('../../main/w_g1/site/img/faces/sakon.jpg').convert('RGB').resize((1440,1800)).point(lambda q:int(q*.75));D=ImageDraw.Draw(im)
def L(p,c,w=2):D.line([tuple(q) for q in p],fill=c,width=w)
for i in range(0,120,6):L(P(B.reshape(15,-1,3)[:,i//3]),(70,140,90),1)
h=P(B);h=h[ConvexHull(h).vertices];L(np.vstack([h,h[:1]]),(90,255,140));L(P(ring(2)),(90,255,140));L(P(br),(255,220,60))
for k in np.linspace(0,1,7):
    k=k+v['g']*k*(1-k);L(P(sk(k,np.linspace(fr(k),2*np.pi-fr(k,-1),80))),(90,190,255))
ks=np.linspace(0,1,20);L(P(np.array([sk(k,fr(k)) for k in ks])),(90,190,255));L(P(np.array([sk(k,-fr(k,-1)) for k in ks])),(90,190,255))
for k,g in G.items():
    for q in (g if k=='dan' else [g]):
        for x,y in q*2:D.ellipse([x-2.5,y-2.5,x+2.5,y+2.5],fill=(255,80,80))
im.crop((0,0,1440,1200)).save('miru.jpg',quality=88)
