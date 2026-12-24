# 差が一番出る所：4K を 240×180 のマスに切り、native と 75% の差（平均）が最大のマスを場面ごとに選んで3倍に拡大し、3列に並べる
import numpy as np; from PIL import Image,ImageDraw,ImageFont
B='D:/AI/Nao_u_BOT/GPT/.tmp/sekigahara-work/opt/'; L=lambda k,q:np.fromfile(f'{B}out/taau/{k}_{q}.rgb',np.uint8).reshape(2160,3840,3)[::-1]
F=lambda s:ImageFont.truetype('C:/Windows/Fonts/meiryo.ttc',s); W,H=240,180; J=[('a','(a) 武将の寄り'),('f','(b) 晴れた乱戦'),('c','(c) 俯瞰'),('d','(d) 横へ動く兵')]
C=Image.new('RGB',(3*W*3+20,70+4*(H*3+40)),(16,16,16)); D=ImageDraw.Draw(C); D.text((8,2),'差が一番大きい所（native と 75% の差が最大の 240×180 マス）　4K を3倍に拡大',font=F(24),fill='white')
for i,t in enumerate(('native 3840×2160','TAAU 75%（内部 2880×1620）','TAAU 67%（内部 2560×1440）')): D.text((8+i*(W*3+10),38),t,font=F(20),fill=(255,220,120))
y=70
for k,t in J:
    n,a,b=[L(k,q) for q in('n','t75','t67')]; m=lambda u:np.abs(u.astype(np.int16)-n).mean(2).reshape(12,H,16,W).mean((1,3)); d,e=m(a),m(b); j,i=np.unravel_index(d.argmax(),d.shape); s=f'{t}　画素 ({i*W}, {j*H})　平均差 75%: {d[j,i]:.1f} / 67%: {e[j,i]:.1f}（画面全体 {d.mean():.1f} / {e.mean():.1f}、255 段階）'; print(s); D.text((8,y+4),s,font=F(20),fill='white')
    for c,u in enumerate((n,a,b)): C.paste(Image.fromarray(u[j*H:j*H+H,i*W:i*W+W]).resize((W*3,H*3),0),(c*(W*3+10),y+36))
    y+=H*3+40
C.save(B+'taau/sa_saidai_3bai.png')
