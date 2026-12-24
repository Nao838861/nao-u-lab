# python narab.py <id> <回>   肖像｜3D｜半分ずつ、目元の拡大、縮小
import sys,json
from PIL import Image,ImageDraw
i,n=sys.argv[1:3];P=f'kiroku/{i}/{n}/';a,b=[Image.open(P+f'{f}.jpg').convert('RGB').resize((960,1116),Image.LANCZOS) for f in('0_shozo','3d')];g=json.load(open('fit/guide.json'))[i]
S=Image.new('RGB',(1800,1400),(30,30,30));w,h=640,744
S.paste(a.resize((w,h),Image.LANCZOS),(0,0));S.paste(b.resize((w,h),Image.LANCZOS),(w+4,0))
for k,q in enumerate((a,b)): S.paste(q.resize((230,267),Image.LANCZOS),(w*2+20+k*236,0))
Y=[p[1] for k in('uL','uR','dL','dR') for p in g[k]];X=[p[0] for k in('uL','uR') for p in g[k]];x0,x1=min(X)-22,max(X)+22;y0,y1=min(Y)-34,max(Y)+16
for k,q in enumerate((a,b)): c=q.crop(tuple(int(v*2) for v in(x0,y0,x1,y1)));z=min(895/c.width,640/c.height);S.paste(c.resize((int(c.width*z),int(c.height*z)),Image.LANCZOS),(k*903,752))
S=S.crop((0,0,1800,752+int(c.height*z)));S.save(f'kiroku/{i}/{n}_narabi.jpg',quality=90);S.save(f'fit/n_{i}.jpg',quality=90)
