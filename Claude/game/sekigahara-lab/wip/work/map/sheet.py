import sys; from PIL import Image, ImageDraw, ImageFont
out=sys.argv[1]; w,h,g,H=960,540,8,44
R=[('1441','14:41 西の遠景'),('1457','14:57 高い俯瞰'),('1522','15:22 退き口'),('1544','15:44 本多忠勝の追撃'),('1545','15:45 逃げた島津のその後'),('1549','15:49 終わり'),('over','高い俯瞰（真上に近い）')]
f=ImageFont.truetype('C:/Windows/Fonts/meiryo.ttc',24); c=Image.new('RGB',(w*2+g,(h+H)*len(R)),(24,24,24)); d=ImageDraw.Draw(c)
for i,(k,t) in enumerate(R):
    y=i*(h+H); d.text((10,y+6),t+'　前',font=f,fill='white'); d.text((w+g+10,y+6),t+'　後',font=f,fill='white')
    for j,D in enumerate('BN'): c.paste(Image.open(f'{D}/{k}.jpg').resize((w,h),3),(j*(w+g),y+H))
c.save(out,quality=90)
