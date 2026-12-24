import numpy as np,os,sys; from PIL import Image,ImageDraw,ImageFont
D='D:/AI/Nao_u_BOT/GPT/.tmp/sekigahara-work/opt/doga/p240_75/'; F=ImageFont.truetype('C:/Windows/Fonts/meiryob.ttc',30)
P={'hiki_chukuu':[(900,3380),(1500,2300),(100,1000)],'yori_busho':[(1080,1420),(1600,1420),(500,1700)]}
for nm,ps in P.items():
    im=[(t,Image.open(f'{D}{nm}_{v}.png')) for v,t in (('100','100%'),('75_v2','75% v2'),('75_v5','75% v5'))]
    for i,(y,x) in enumerate(ps):
        W=320*3; C=Image.new('RGB',(W*3+40,W+60),(16,16,18)); d=ImageDraw.Draw(C)
        for j,(t,a) in enumerate(im): C.paste(a.crop((x,y,x+320,y+320)).resize((W,W),0),(j*(W+20),60)); d.text((j*(W+20)+8,10),f'{t}   ×3   x={x} y={y}',(235,235,235),F)
        C.save(f'{D}kirinuki_{nm}_{i+1}.png')
