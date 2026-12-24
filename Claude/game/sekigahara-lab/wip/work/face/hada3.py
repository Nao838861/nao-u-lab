# 肌の図の、兜が写り込んだ所を肌で埋める（家康・石田・福島）。 python hada3.py  → n22/site/img/hada_map.jpg（元は fit/x/hada_map_moto.jpg）
import numpy as np
from PIL import Image,ImageFilter
from scipy.ndimage import gaussian_filter as gf
im=np.asarray(Image.open('fit/x/hada_map_moto.jpg').convert('RGB')).astype(float);out=im.copy()
# 升 400×384 の中の、庇の縁（写り込みの下端）の線 (x,y)
L={11:[(0,150),(70,146),(100,141),(140,139),(200,138),(260,139),(300,141),(330,146),(400,150)],0:[(0,128),(90,126),(110,123),(200,121),(290,123),(310,126),(400,128)],12:[(0,150),(90,146),(140,131),(170,124),(200,121),(230,124),(260,131),(310,146),(400,150)]}
for q,P in L.items():
    x0,y0=q%5*400,q//5*384;c=im[y0:y0+384,x0:x0+400];yy=np.arange(384)[:,None];e=np.interp(np.arange(400),*zip(*P))[None]
    m=1/(1+np.exp((yy-e-3)/2.2))                       # 1＝埋める所
    # 色は、眉間と頬の肌のならした値。粒は頬の細かい模様を上下に折り返して使う
    base=np.median(c[215:262,120:280].reshape(-1,3),0);fine=c-np.stack([gf(c[...,k],7) for k in range(3)],-1);g=fine[205:275,110:290];g=np.concatenate([g,g[::-1]],0);g=np.concatenate([g,g[:,::-1]],1);t=np.tile(g,(3,2,1))[:384,:400]
    t=t.mean(-1,keepdims=True)*np.clip(1-abs(np.arange(400)[None,:,None]-200)/170,0,1);f=128+(base-128)*.35+t*.18
    out[y0:y0+384,x0:x0+400]=c*(1-m[...,None])+f*m[...,None]
Image.fromarray(out.clip(0,255).astype(np.uint8)).save('n22/site/img/hada_map.jpg',quality=93)
S=Image.new('RGB',(1200,384))
for k,q in enumerate(L): S.paste(Image.fromarray(out[q//5*384:q//5*384+384,q%5*400:q%5*400+400].clip(0,255).astype(np.uint8)),(k*400,0))
S.save('fit/zz.jpg')
