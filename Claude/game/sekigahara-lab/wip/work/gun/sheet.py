import sys,glob
from PIL import Image,ImageDraw
d,i,c,o=sys.argv[1:5]; W=int(sys.argv[5]) if len(sys.argv)>5 else 640; gap=float(sys.argv[6]) if len(sys.argv)>6 else .5; a=int(sys.argv[7]) if len(sys.argv)>7 else 0; z=int(sys.argv[8]) if len(sys.argv)>8 else 999
c=int(c); fs=sorted(glob.glob(f'{d}/{i}_[0-9]*.jpg'))[a:z]; H=W*9//16; n=len(fs); r=-(-n//c); im=Image.new('RGB',(W*c,H*r))
for k,f in enumerate(fs):
    t=Image.open(f).resize((W,H),Image.LANCZOS); ImageDraw.Draw(t).text((8,6),f'{(k+a)*gap:.2f}s',fill=(255,240,80),font_size=22); im.paste(t,(k%c*W,k//c*H))
im.save(o,quality=88)
