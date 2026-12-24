import sys,glob
from PIL import Image
S='D:/AI/Nao_u_BOT/GPT/.tmp/sekigahara-work/uk/'
d,o,c,w=sys.argv[1],sys.argv[2],int(sys.argv[3]),int(sys.argv[4]); L=sys.argv[5].split(',') if len(sys.argv)>5 else None
F=[S+d+'/'+k+'.jpg' for k in L] if L else sorted(glob.glob(S+d+'/*.jpg'))
a=Image.open(F[0]);h=w*a.height//a.width;W=Image.new('RGB',(w*c,h*((len(F)+c-1)//c)))
for i,f in enumerate(F): W.paste(Image.open(f).resize((w,h),Image.LANCZOS),((i%c)*w,(i//c)*h))
W.save(S+o,quality=88)
