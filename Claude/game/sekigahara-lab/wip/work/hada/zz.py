import sys
from PIL import Image
a=Image.open(f'hikari/{sys.argv[1]}_k.jpg');b=Image.new('RGB',(1840,1650));k=0
for y in(270,480,690):
    x=60 if y>300 else 20
    b.paste(a.crop((x,y,x+460,y+275)).resize((920,550),3),(0,k*550));b.paste(a.crop((x+960,y,x+1420,y+275)).resize((920,550),3),(920,k*550));k+=1
b.save('hikari/z.jpg',quality=92)
