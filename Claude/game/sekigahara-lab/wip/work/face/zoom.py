# python zoom.py <kiroku/sakon/名前> x0 y0 x1 y1 [倍率] [grid]  肖像｜3D を同じ範囲で
import sys,json
from PIL import Image,ImageDraw,ImageFont
F='D:/AI/Nao_u_BOT/GPT/.tmp/sekigahara-work/face/';n=sys.argv[1];b=list(map(int,sys.argv[2:6]));Z=float(sys.argv[6]) if len(sys.argv)>6 else 5;g=int(sys.argv[7]) if len(sys.argv)>7 else 10
w,h=int((b[2]-b[0])*Z),int((b[3]-b[1])*Z);v=h<w*.62;S=Image.new('RGB',(w,h*2+6) if v else (w*2+6,h));ft=ImageFont.truetype('C:/Windows/Fonts/arial.ttf',13)
p=Image.open(F+'pc/sakon.jpg').convert('RGB');m=Image.open(F+f'kiroku/sakon/{n}/3d.jpg').resize((480,558),Image.LANCZOS) if 0 else Image.open(F+f'kiroku/sakon/{n}/3d.jpg').convert('RGB')
for k,(im,s) in enumerate(((p,1),(m,m.width/480))):
    q=im.crop([int(c*s) for c in b]).resize((w,h),Image.BICUBIC);d=ImageDraw.Draw(q,'RGBA')
    if g:
        for x in range(b[0]-b[0]%g+g,b[2],g): d.line([((x-b[0])*Z,0),((x-b[0])*Z,h)],fill=(255,255,0,70 if x%50 else 170)); d.text(((x-b[0])*Z+1,0),str(x),font=ft,fill='white')
        for y in range(b[1]-b[1]%g+g,b[3],g): d.line([(0,(y-b[1])*Z),(w,(y-b[1])*Z)],fill=(255,255,0,70 if y%50 else 170)); d.text((0,(y-b[1])*Z),str(y),font=ft,fill='white')
    S.paste(q,(0,k*(h+6)) if v else (k*(w+6),0))
S.save(F+'fit/zz.jpg',quality=90);print(S.size)
