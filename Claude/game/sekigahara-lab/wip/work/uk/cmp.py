# 前後の比較画像。python cmp.py 寄り1 寄り2 引き1 引き2 引き3 引き4（変更後のコマ番号）
import sys
from PIL import Image,ImageDraw,ImageFont
O='D:/AI/Nao_u_BOT/GPT/.tmp/sekigahara-work/uk/'; f=ImageFont.truetype('C:/Windows/Fonts/meiryob.ttc',26); g=ImageFont.truetype('C:/Windows/Fonts/meiryob.ttc',34)
N=[int(x) for x in sys.argv[1:7]]; B=['019000','021000','027000','031000','037000','043000']; b0=23.0; a0=float(sys.argv[7])
name=['寄り（家臣の台詞）','寄り（家臣の台詞）']+['']*4; w,h=960,540; W=Image.new('RGB',(w*2+30,(h+44)*6+60),(24,24,24)); d=ImageDraw.Draw(W); d.text((20,8),'変更前',font=g,fill='white'); d.text((w+50,8),'変更後',font=g,fill='white')
for i,(b,n) in enumerate(zip(B,N)):
    y=60+i*(h+44); tb='寄り' if i<2 else f'台詞が終わって {int(b)/1000-b0:.0f} 秒後'; ta='寄り' if i<2 else f'台詞が終わって {(n-a0)/24:.0f} 秒後'
    d.text((20,y+2),tb,font=f,fill=(230,210,160)); d.text((w+50,y+2),ta,font=f,fill=(230,210,160))
    W.paste(Image.open(O+'b2/'+b+'.jpg').resize((w,h),Image.LANCZOS),(0,y+40)); W.paste(Image.open(O+f'v7/{n:05d}.jpg').resize((w,h),Image.LANCZOS),(w+30,y+40))
W.save(O+'宇喜多_前と後.jpg',quality=88)
