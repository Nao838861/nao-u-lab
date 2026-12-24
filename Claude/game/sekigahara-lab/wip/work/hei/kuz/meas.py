# 記録の位置に、1mごとの目盛りを重ねて切り出す（描かれた位置とのずれを測る）
import json,sys,subprocess
from PIL import Image,ImageDraw
P=json.load(open('hito_plan.json')); V=P['V']; vps=json.load(open('vp4.json')); L=[int(v) for v in sys.argv[2:]]; ID=int(sys.argv[1]); C=[]
for v in L:
    n=V[v]; vp=vps[v]['vp']; a=next(a for a in json.load(open(f'H/n{n:04d}.json')) if a[0]==ID)
    def pj(X,Y,Z): w=vp[3]*X+vp[7]*Y+vp[11]*Z+vp[15]; return ((vp[0]*X+vp[4]*Y+vp[8]*Z+vp[12])/w*.5+.5)*1920,(.5-(vp[1]*X+vp[5]*Y+vp[9]*Z+vp[13])/w*.5)*1080
    im=Image.open(f'H4/f{v:04d}.jpg').convert('RGB'); d=ImageDraw.Draw(im)
    for i in range(-3,4):
        for A,B,c in(((i,-3),(i,3),(255,90,90)),((-3,i),(3,i),(90,200,255))):
            d.line([pj(a[1]+A[0],a[3]+.05,a[2]+A[1]),pj(a[1]+B[0],a[3]+.05,a[2]+B[1])],fill=c,width=3 if i==0 else 1)
    d.text(pj(a[1]+3,a[3],a[2]),'x+3',fill=(255,255,0),font_size=26); d.text(pj(a[1],a[3],a[2]+3),'z+3',fill=(255,255,0),font_size=26)
    x,y=pj(a[1],a[3]+.8,a[2]); c=im.crop((int(x)-300,int(y)-270,int(x)+300,int(y)+270)); ImageDraw.Draw(c).text((8,8),f'v{v} n{n} {a[4]} clip{a[16]} ct{a[17]:.1f} yaw{a[15]:.2f}',fill=(255,255,255),font_size=28); C.append(c)
W=4; H=(len(C)+W-1)//W; o=Image.new('RGB',(600*W,540*H))
for i,c in enumerate(C): o.paste(c,(600*(i%W),540*(i//W)))
o.save('log/meas.jpg',quality=88)
