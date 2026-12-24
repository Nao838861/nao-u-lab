import sys
from PIL import Image
K=f'kiroku/sakon/{sys.argv[1]}/';I=[Image.open(K+f).convert('RGB') for f in('0_shozo.jpg','3d.jpg')]
S=Image.new('RGB',(1500,872),(40,40,40))
for j,im in enumerate(I): S.paste(im.resize((750,872),Image.LANCZOS),(j*750,0))
T=Image.new('RGB',(500,290),(40,40,40))
for j,im in enumerate(I): T.paste(im.resize((240,279),Image.LANCZOS),(5+j*250,5))
S.save(f'fit/naka_{sys.argv[1]}.jpg',quality=92);T.save(f'fit/chii_{sys.argv[1]}.jpg',quality=95)
