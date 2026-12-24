# 地の色の直し：本描画の肌と肖像の肌の、色ごとの中央値の比を iro.json へ掛ける（明るさは変えない）： python iro.py 画.jpg:枚目
import sys,json,numpy as np
from PIL import Image
from scipy.ndimage import binary_erosion
import hs
f,n=sys.argv[1].split(':');im=Image.open(f).convert('RGB');w=round(im.height*480/558);im=im.crop((int(n)*w,0,int(n)*w+w,im.height)).resize((480,558),Image.LANCZOS);L=lambda a:(lambda a:np.where(a<=.04045,a/12.92,((a+.055)/1.055)**2.4))(np.asarray(a,float)/255)
A=L(im);g0,g1,P,D,d,I=hs.load('sakon');sk=binary_erosion((np.floor(g1[...,3]*.5)==2)&(P[...,3]<1)&(P[...,1]>1.44)&(P[...,1]<1.53),iterations=5);ch=I[...,0]/np.maximum(I[...,2],1e-3);sk&=ch>.6*np.median(ch[sk]);r=np.median(I[sk]/np.maximum(A[sk],1e-3),0);l=r@[.25,.6,.15];T=json.load(open('hikari/iro.json'));print('肖像÷描画',r.round(3),'明るさ',round(float(l),3));T['sakon']=(np.array(T['sakon'])*r/l).round(3).tolist();print(T['sakon']);json.dump(T,open('hikari/iro.json','w'))
