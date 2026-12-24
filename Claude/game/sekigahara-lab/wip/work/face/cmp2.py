import sys
from PIL import Image
F='D:/AI/Nao_u_BOT/GPT/.tmp/sekigahara-work/face/fit/';L=[]
for a in sys.argv[2:]:
    n,c=a.split(':');S=Image.open(F+n+'.jpg');L+=[(S,k) for k in range(int(c))]
cols=int(sys.argv[1]);w,h=(1920//cols//2,0);h=w*558//480;Z=Image.new('RGB',(w*2*cols,h*((len(L)+cols-1)//cols)))
for i,(S,k) in enumerate(L):
    x,y=(k%2)*3840,k//2*1116
    for q in(0,2880): Z.paste(S.crop((x+q,y,x+q+960,y+1116)).resize((w,h),Image.LANCZOS),((i%cols)*w*2+(w if q else 0),i//cols*h))
Z.save(F+'z.jpg',quality=90)
