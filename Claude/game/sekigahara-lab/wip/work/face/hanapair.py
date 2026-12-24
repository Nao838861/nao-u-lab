import sys
from PIL import Image,ImageDraw
K=f'kiroku/sakon/{sys.argv[1]}/';I=[Image.open(K+f).convert('RGB') for f in('0_shozo.jpg','3d.jpg')]
def crop(im,x0,y0,x1,y1,z):
    k=im.width/480;c=im.crop([int(v*k) for v in(x0,y0,x1,y1)]).resize((int((x1-x0)*z),int((y1-y0)*z)),Image.LANCZOS).point(lambda v:int(255*(v/255)**.65));d=ImageDraw.Draw(c)
    for x in range((x0+9)//10*10,x1,10): d.line([((x-x0)*z,0),((x-x0)*z,8)],fill=(0,255,255));x%50 or d.text(((x-x0)*z+2,8),str(x),fill=(0,255,255))
    for y in range((y0+9)//10*10,y1,10): d.line([(0,(y-y0)*z),(8,(y-y0)*z)],fill=(0,255,255));d.text((10,(y-y0)*z-5),str(y),fill=(0,255,255))
    return c
R=[(45,185,165,310,6)]*2;S=Image.new('RGB',(1446,750))
for j,im in enumerate(I): S.paste(crop(im,*R[0]),(j*726,0))
S.save('fit/hana.jpg',quality=92)
