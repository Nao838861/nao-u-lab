# python memori.py <画> <出力> x0 y0 x1 y1 [刻み=10]  肖像座標(480幅)の目盛り付き拡大
import sys
from PIL import Image,ImageDraw
f,o=sys.argv[1:3];x0,y0,x1,y1=map(float,sys.argv[3:7]);st=int(sys.argv[7]) if len(sys.argv)>7 else 10
I=Image.open(f).convert('RGB');k=I.width/480;z=min(1500/(x1-x0),1500/(y1-y0));c=I.crop((int(x0*k),int(y0*k),int(x1*k),int(y1*k))).resize((int((x1-x0)*z),int((y1-y0)*z)),Image.LANCZOS);d=ImageDraw.Draw(c,'RGBA')
for v,a in((x0,0),(y0,1)):
    e=(x1,y1)[a];t=int(v//st*st+st)
    while t<e:
        p=(t-v)*z;big=t%(st*5)==0
        if a==0: d.line([(p,0),(p,c.height)],fill=(0,255,220,110 if big else 38));d.text((p+2,2),str(t),fill=(0,255,220))
        else: d.line([(0,p),(c.width,p)],fill=(0,255,220,110 if big else 38));d.text((2,p-10),str(t),fill=(0,255,220))
        t+=st
c.save(o,quality=90)
