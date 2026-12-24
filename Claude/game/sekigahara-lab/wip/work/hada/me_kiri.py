# 目のまわりを拡大して並べる（左：肖像、右：描画）。点は hten の白目近・虹彩下近： python me_kiri.py 出力 画.jpg:枚目 …
import sys
from PIL import Image,ImageDraw
B=(130,125,240,200);K=6;T=[(190,167),(171,176),(185,151),(205,156)]
def c(im,mark):
    s=im.height/558;q=im.crop([round(v*s) for v in B]).resize(((B[2]-B[0])*K,(B[3]-B[1])*K),Image.LANCZOS)
    if mark:
        d=ImageDraw.Draw(q)
        for x,y in T: X,Y=(x-B[0])*K,(y-B[1])*K;d.ellipse([X-3,Y-3,X+3,Y+3],outline=(0,255,0))
    return q
L=[c(Image.open('../face/pc/sakon.jpg').convert('RGB'),1)]
for a in sys.argv[2:]:
    f,n=a.split(':');im=Image.open(f).convert('RGB');w=round(im.height*480/558);L.append(c(im.crop((int(n)*w,0,int(n)*w+w,im.height)),1))
n=min(3,len(L));o=Image.new('RGB',(n*L[0].width,-(-len(L)//n)*L[0].height))
for i,q in enumerate(L): o.paste(q,(i%n*q.width,i//n*q.height))
o.save(sys.argv[1],quality=92)
