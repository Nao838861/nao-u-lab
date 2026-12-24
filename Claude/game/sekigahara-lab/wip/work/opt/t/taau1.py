# ユーザーに見せる1枚：native 4K と TAAU 75%（1620p）を、止まった場面と動きのある場面で、等倍の切り抜きで並べる
import numpy as np; from PIL import Image,ImageDraw,ImageFont
C='D:/AI/Nao_u_BOT/GPT/.tmp/sekigahara-work/opt/out/cmp/'; F=ImageFont.truetype('C:/Windows/Fonts/meiryo.ttc',22); S=ImageFont.truetype('C:/Windows/Fonts/meiryo.ttc',16)
st={k:np.fromfile(C+'開戦_T/s_%s.rgb'%f,np.uint8).reshape(2160,3840,3)[::-1] for k,f in (('n','base'),('t','t75'))}
mv={k:np.fromfile(C+'開戦%s/m_%s.rgb'%(d,f),np.uint8).reshape(-1,1080,1920,3)[:,::-1] for k,d,f in (('n','_Tb','base'),('t','_Tt','t75'))}
i=20; w,h=620,400; A=[('止まった場面：旗・槍',st['n'],st['t'],3120,740),('止まった場面：兵・草',st['n'],st['t'],1230,1420),('動く場面（21コマ目）：左',mv['n'][i],mv['t'][i],40,430),('動く場面（21コマ目）：右',mv['n'][i],mv['t'][i],1240,560)]
T=Image.new('RGB',(w*2+30,60+len(A)*(h+34)),(18,18,18)); d=ImageDraw.Draw(T); d.text((10,14),'native 3840x2160',font=F,fill='white'); d.text((w+30,14),'TAAU 2880x1620 -> 3840x2160',font=F,fill='white'); y=60
for t,a,b,x0,y0 in A:
    d.text((10,y+4),t+'（同じコマ・等倍）',font=S,fill=(200,200,200)); T.paste(Image.fromarray(a[y0:y0+h,x0:x0+w]),(10,y+28)); T.paste(Image.fromarray(b[y0:y0+h,x0:x0+w]),(w+20,y+28)); y+=h+34
T.save('D:/AI/Nao_u_BOT/GPT/.tmp/sekigahara-work/opt/taau_narabe.png')
q=np.abs(mv['n'].astype(np.int16)-mv['t']); print('動き 平均差 %.2f 8超 %.2f%%'%(q.mean(),(q.max(3)>8).mean()*100),'PSNR %.1f'%(10*np.log10(65025/(q.astype(np.float32)**2).mean())),[round(float(z),2) for z in q.mean((1,2,3))[::5]]); 
for k in mv: a=mv[k].astype(np.int16); print(k,'前のコマとの差 %.3f 二階差 %.3f'%(np.abs(np.diff(a,axis=0)).mean(),np.abs(a[2:]-2*a[1:-1]+a[:-2]).mean()))
