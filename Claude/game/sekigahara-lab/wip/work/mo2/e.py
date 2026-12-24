import json,sys
from PIL import Image,ImageDraw,ImageFont
import math
f=ImageFont.truetype('C:/Windows/Fonts/meiryo.ttc',18)
A,B,clip,out=sys.argv[1:5]; d=[json.load(open(x))[clip] for x in (A,B)]; N=len(d[0]['F']); C=8; R=math.ceil(N/C); W,H=235,230
im=Image.new('RGB',(W*C,(H*R+26)*2),(24,26,30)); g=ImageDraw.Draw(im); S=78
def rot(q,v):
    x,y,z,w=q; t=[2*(y*v[2]-z*v[1]),2*(z*v[0]-x*v[2]),2*(x*v[1]-y*v[0])]
    return [v[0]+w*t[0]+y*t[2]-z*t[1],v[1]+w*t[1]+z*t[0]-x*t[2],v[2]+w*t[2]+x*t[1]-y*t[0]]
for r,(D,nm) in enumerate(zip(d,('前','後'))):
    y0=r*(H*R+26); g.text((6,y0+1),f'{clip} {nm}',font=f,fill='white')
    for i,F in enumerate(D['F']):
        ox=(i%C)*W+W/2; oy=y0+26+(i//C)*H+H-22; b=F['b']; P=lambda p:(ox+p[2]*S,oy-p[1]*S)
        g.line([ox-W/2,oy,ox+W/2,oy],fill=(70,74,80))
        L=lambda ps,c,w=3:g.line([P(b[p]) if isinstance(p,int) else P(p) for p in ps],fill=c,width=w)
        L([21,18,19,20],(190,190,190),5)
        for k,(a,c) in enumerate(((22,'#ff9b50'),(25,'#7a4a28'),(28,'#5fb4ff'),(31,'#2c5a86'))):
            q=F['q'][k]; toe=[b[a+2][j]+rot(q,[0,-.13,.09])[j] for j in range(3)]
            L([18 if a>27 else 18,a],(90,90,90),1); L([a,a+1,a+2,toe],c,4)
        L([0,1,2],'#d8d060',4); L([0,9,10,11],'#d8d060',2); L([1,3,4,5],'#90d870',2); L([1,6,7,8],'#d87090',2)
im.save(out,quality=88)
