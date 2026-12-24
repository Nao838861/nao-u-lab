# 4K 等倍の切り抜きを native／75%／67% の3列に。python nara3.py <出力> <場面> <題> x,y,w,h x,y,w,h …（行ごと）
import sys,numpy as np; from PIL import Image,ImageDraw,ImageFont
B='D:/AI/Nao_u_BOT/GPT/.tmp/sekigahara-work/opt/'; out,k,ti,*R=sys.argv[1:]; R=[tuple(map(int,r.split(','))) for r in R]
F=lambda s:ImageFont.truetype('C:/Windows/Fonts/meiryo.ttc',s); I=[Image.fromarray(np.fromfile(f'{B}out/taau/{k}_{q}.rgb',np.uint8).reshape(2160,3840,3)[::-1]) for q in('n','t75','t67')]
W=R[0][2]*3+20; H=70+sum(r[3]+10 for r in R); C=Image.new('RGB',(W,H),(16,16,16)); d=ImageDraw.Draw(C); d.text((8,2),ti,font=F(22),fill='white')
for i,t in enumerate(('native 3840×2160','TAAU 75%（内部 2880×1620）','TAAU 67%（内部 2560×1440）')):
    d.text((8+i*(R[0][2]+10),36),t,font=F(20),fill=(255,220,120)); y=70
    for r in R: C.paste(I[i].crop((r[0],r[1],r[0]+r[2],r[1]+r[3])),(i*(R[0][2]+10),y)); y+=r[3]+10
C.save(f'{B}taau/{out}.png')
