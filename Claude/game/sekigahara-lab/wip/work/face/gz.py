# 目もと・鼻・口の拡大に目盛り（元の画素の座標）
import sys,json
from PIL import Image,ImageDraw,ImageFont
F='D:/AI/Nao_u_BOT/GPT/.tmp/sekigahara-work/face/';M=json.load(open(F+'fit/marks.json'));ft=ImageFont.truetype('C:/Windows/Fonts/arial.ttf',13)
out,ids=sys.argv[1],sys.argv[2].split(',');K=3.0
Z=Image.new('RGB',(960*len(ids),1000))
for n,i in enumerate(ids):
    v=M[i];p=Image.open(F+f'pc/{i}.jpg').convert('RGB');xs=[q[0] for q in v['e']+v['m']];cx=(min(xs)+max(xs))/2;ey=sum(q[1] for q in v['e'])/4;my=v['m'][1][1]
    for (y0,h,oy) in((ey-28,150/3+20,0),(v['n'][0][1]-45,(1000-215)/3,215)):
        x0=int(max(0,cx-160));y0=int(y0);w=320;hh=int((215 if oy==0 else 785)/K);c=p.crop((x0,y0,x0+w,y0+hh)).resize((960,int(hh*K)),Image.LANCZOS);d=ImageDraw.Draw(c)
        for x in range((x0//10+1)*10,x0+w,10): d.line([((x-x0)*K,0),((x-x0)*K,c.height)],fill=(255,255,0) if x%50==0 else (120,120,120),width=1); (x%20==0) and d.text(((x-x0)*K+1,0),str(x),font=ft,fill='white')
        for y in range((y0//10+1)*10,y0+hh,10): d.line([(0,(y-y0)*K),(960,(y-y0)*K)],fill=(255,255,0) if y%50==0 else (120,120,120),width=1); (y%20==0) and d.text((0,(y-y0)*K),str(y),font=ft,fill='white')
        q=p.crop((x0,y0,x0+w,y0+hh)).resize(c.size,Image.LANCZOS);c=Image.blend(q,c,.42);Z.paste(c,(n*960,oy))
Z.save(F+f'fit/{out}.jpg',quality=88)
