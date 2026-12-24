import sys
from PIL import Image
a=Image.open(sys.argv[1]);w=960;n=a.width//w;p=Image.open('../face/pc/sakon.jpg').resize((960,1116),3);B=(20,290,420,430);r=(n+2)//2;b=Image.new('RGB',(1500,r*266))
for k,im in enumerate([p]+[a.crop((j*w,0,j*w+w,1116)) for j in range(n)]): b.paste(im.crop(B).resize((750,262),3),(k%2*750,k//2*266))
b.save(sys.argv[2] if len(sys.argv)>2 else 'hikari/z.jpg',quality=92)
