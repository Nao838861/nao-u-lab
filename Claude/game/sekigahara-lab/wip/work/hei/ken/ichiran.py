# ichiran.py <出力> <列> <画…> : 縮小一覧
import sys; from PIL import Image
o,c,*f=sys.argv[1:]; c=int(c); w=1920//c; h=w*9//16; W=Image.new('RGB',(w*c,h*((len(f)+c-1)//c)))
for i,p in enumerate(f): W.paste(Image.open(p).resize((w,h),Image.LANCZOS),(w*(i%c),h*(i//c)))
W.save(o,quality=90)
