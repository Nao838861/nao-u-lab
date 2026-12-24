# python ichiran.py <出力.jpg> <列数> <幅> <画像…>
import sys
from PIL import Image
o,c,w=sys.argv[1],int(sys.argv[2]),int(sys.argv[3]);F=sys.argv[4:];I=[Image.open(f).convert('RGB') for f in F];h=round(w*I[0].height/I[0].width)
s=Image.new('RGB',(c*w,-(-len(F)//c)*h))
for k,i in enumerate(I): s.paste(i.resize((w,h)),(k%c*w,k//c*h))
s.save(o,quality=88)
