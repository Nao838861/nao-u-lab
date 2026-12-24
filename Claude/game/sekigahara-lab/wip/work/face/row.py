# row.py 出力 フォルダ ids… : 肖像 と 後 を交互に
import sys
from PIL import Image
o,f=sys.argv[1:3];ids=sys.argv[3:];w=330;h=412;c=6
M=Image.new('RGB',(c*w,-(-len(ids)*2//c)*h))
def fit(p):
    i=Image.open(p).convert('RGB');s=max(w/i.width,h/i.height);i=i.resize((int(i.width*s+1),int(i.height*s+1)),Image.LANCZOS);x=(i.width-w)//2;return i.crop((x,0,x+w,h))
for k,i in enumerate(ids):
    for q,p in enumerate((f'pc/{i}.jpg',f'{f}/{i}.jpg')): n=k*2+q;M.paste(fit(p),(n%c*w,n//c*h))
M.save(o,quality=88)
