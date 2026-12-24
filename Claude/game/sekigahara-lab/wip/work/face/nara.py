# 肖像と 3D を並べるだけ： python nara.py <名前> [id]
import sys
from PIL import Image
F='D:/AI/Nao_u_BOT/GPT/.tmp/sekigahara-work/face/';i=sys.argv[2] if len(sys.argv)>2 else 'sakon';K=F+f'kiroku/{i}/{sys.argv[1]}/'
a=Image.open(K+'0_shozo.jpg');b=Image.open(K+'3d.jpg');S=Image.new('RGB',(2020,1046))
for n,(q,w) in enumerate(((a,900),(b,900))): S.paste(q.resize((900,1046),Image.LANCZOS),(n*900,0))
for n,q in enumerate((a,b)): S.paste(q.resize((200,232),Image.LANCZOS),(1810,20+n*250)); S.paste(q.resize((100,116),Image.LANCZOS),(1810+n*105,560))
S.save(F+'fit/zz.jpg',quality=92)
