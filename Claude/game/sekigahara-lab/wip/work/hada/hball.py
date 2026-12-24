# 解いた光の確認画：肖像｜解いた光での描画｜光だけ｜球  python hball.py id 描画.jpg(3枚: 仕上がり,光だけ) 出力
import sys,numpy as np,json
from PIL import Image
import hr
from hs2 import cam_axes
i,src,out=sys.argv[1:4];h=hr.Hk()[i];L=np.array(hr.L(h));_,v,r,u=cam_axes(i);S=560;y,x=np.mgrid[1:-1:S*1j,-1:1:S*1j];rr=x*x+y*y;z=np.sqrt(np.maximum(0,1-rr));N=x[...,None]*r+y[...,None]*u+z[...,None]*v;c=np.zeros((S,S,3))
al=np.array(h['albedo'])
for l in L: c+=np.maximum(N@l[:3],0)[...,None]*l[3:]
c=c*al;H=L[:48,:3]+v
for l,q in zip(L[:48],H/np.linalg.norm(H,axis=1,keepdims=True)): c+=(np.maximum(N@q,0)**40)[...,None]*l[3:]*.35*(np.maximum(N@l[:3],0)>0)[...,None]
c=np.where((rr<1)[...,None],c,.06);e=np.where(c<.0031308,c*12.92,1.055*np.maximum(c,1e-6)**(1/2.4)-.055).clip(0,1);b=Image.fromarray((e*255).astype(np.uint8)).resize((480,480),Image.LANCZOS)
a=Image.open(src);w=a.width//(a.width//a.height+0 or 1);A=a.resize((round(a.width*558/a.height),558),Image.LANCZOS);p=Image.open(hs_p:=f'../face/pc/{i}.jpg').convert('RGB');W=480+A.width+480;o=Image.new('RGB',(W,558),(14,18,17));o.paste(p,(0,0));o.paste(A,(480,0));o.paste(b,(480+A.width,39));o.save(out,quality=93)
