from PIL import Image,ImageDraw,ImageFont
import os
O='D:/AI/Nao_u_BOT/GPT/.tmp/sekigahara-work/uk/'; f=ImageFont.truetype('C:/Windows/Fonts/meiryob.ttc',22)
def sheet(K,o,c=3,w=800):
    K=[k for k in K if os.path.exists(O+f'v7/{k:05d}.jpg')]; h=450; W=Image.new('RGB',(w*c,(h+32)*((len(K)+c-1)//c)),(24,24,24)); d=ImageDraw.Draw(W)
    for i,k in enumerate(K):
        x,y=(i%c)*w,(i//c)*(h+32); d.text((x+8,y+2),f'寄りから {k/24:.1f} 秒',font=f,fill=(230,210,160)); W.paste(Image.open(O+f'v7/{k:05d}.jpg').resize((w,h),Image.LANCZOS),(x,y+32))
    W.save(O+o,quality=86); print(o,K)
sheet([60,100,140,180,220,240,280,320,380,440,500,560,600,640,680,720,760],'宇喜多_連続写真.jpg')
