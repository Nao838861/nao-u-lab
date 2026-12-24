from PIL import Image,ImageDraw,ImageFont
import sys
f=ImageFont.truetype('C:/Windows/Fonts/meiryob.ttc',22)
def sheet(L,out,w=960,h=540):
    im=Image.new('RGB',(w*2,(h+0)*len(L)))
    for i,(n,t) in enumerate(L):
        for k,(d,s) in enumerate((('shot_b','前'),('shot_a','後'))):
            a=Image.open(f'{d}/{n}.jpg').resize((w,h)); g=ImageDraw.Draw(a); g.rectangle((0,0,300,34),fill=(0,0,0)); g.text((8,2),f'{s}  {t}',font=f,fill=(255,255,255)); im.paste(a,(k*w,i*h))
    im.save(out,quality=88)
N=dict(ishida_yori='石田 寄り 8:12',ieyasu_yori='家康 寄り 8:12',otani_yori='大谷 寄り 12:12',ukita_yori='宇喜多 寄り 10:30',ishida_naka='石田 中 10:30',ieyasu_naka='家康 中 8:12',otani_naka='大谷 中 12:12',ukita_naka='宇喜多 中 10:30',hikae='控えの列 10:20',kuzure='対陣 13:03')
L=list(N.items()); sheet(L[:4],'h1.jpg'); sheet(L[4:8],'h2.jpg'); sheet(L[8:],'h3.jpg'); sheet(L,'hikaku.jpg',800,450)
