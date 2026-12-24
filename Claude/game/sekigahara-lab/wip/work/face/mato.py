import sys
from PIL import Image
F='D:/AI/Nao_u_BOT/GPT/.tmp/sekigahara-work/face/';n=sys.argv[1]
a=Image.open(F+f'fit/me_{n}.jpg');b=Image.open(F+f'fit/naka_{n}.jpg');c=Image.open(F+f'fit/chii_{n}.jpg')
S=Image.new('RGB',(1600,1266+634),(30,30,30));S.paste(a,(0,0));S.paste(b.resize((1090,634)),(0,1266));S.paste(c,(1095,1266));S.save(F+f'kiroku/sakon/{n}_tochu.jpg',quality=92)
