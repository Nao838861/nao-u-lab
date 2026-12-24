import sys
from PIL import Image,ImageDraw
# mont.py out cols w files...
o,c,w=sys.argv[1],int(sys.argv[2]),int(sys.argv[3]);fs=sys.argv[4:]
im=[Image.open(f).convert('RGB') for f in fs];h=[int(i.height*w/i.width) for i in im];H=max(h);r=-(-len(im)//c)
M=Image.new('RGB',(c*w,r*(H+14)),'black');d=ImageDraw.Draw(M)
for k,i in enumerate(im):
    x,y=k%c*w,k//c*(H+14);M.paste(i.resize((w,h[k]),Image.LANCZOS),(x,y+14));d.text((x+3,y+1),fs[k].replace('\\','/').split('/')[-1],fill='white')
M.save(o,quality=90)
