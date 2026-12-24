# python pair.py <回> <出力> x0 y0 x1 y1 [高さ]  同じ枠を肖像／3Dで並べる（目盛り付き、480×558 の座標）
import sys
from PIL import Image,ImageDraw
n,o,*b=sys.argv[1:];x0,y0,x1,y1=map(int,b[:4]);h=int(b[4]) if len(b)>4 else 800;k=h/(y1-y0);w=round((x1-x0)*k);S=Image.new('RGB',(w*2+8,h))
for j,f in enumerate(('0_shozo','3d')):
    im=Image.open(f'kiroku/sakon/{n}/{f}.jpg').convert('RGB');s=im.width/480;S.paste(im.crop((x0*s,y0*s,x1*s,y1*s)).resize((w,h),Image.LANCZOS),(j*(w+8),0));d=ImageDraw.Draw(S)
    for x in range(x0-x0%20+20,x1,20): d.line([(j*(w+8)+(x-x0)*k,0),(j*(w+8)+(x-x0)*k,8)],fill=(60,240,220));d.text((j*(w+8)+(x-x0)*k+2,8),str(x),fill=(60,240,220))
    for y in range(y0-y0%20+20,y1,20): d.line([(j*(w+8),(y-y0)*k),(j*(w+8)+8,(y-y0)*k)],fill=(60,240,220));d.text((j*(w+8)+10,(y-y0)*k-5),str(y),fill=(60,240,220))
S.save(o,quality=92)
