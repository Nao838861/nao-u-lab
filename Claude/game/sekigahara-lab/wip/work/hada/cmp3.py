import sys,os
from PIL import Image
o,d,*ids=sys.argv[1:]; W,H=520,650; M=Image.new('RGB',(W*3,H*len(ids)))
def fit(p):
    i=Image.open(p).convert('RGB');s=max(W/i.width,H/i.height);i=i.resize((round(i.width*s+.5),round(i.height*s+.5)),Image.LANCZOS);x=(i.width-W)//2;return i.crop((x,0,x+W,H))
for n,i in enumerate(ids):
    for k,p in enumerate((f'../face/pc/{i}.jpg',f'../face/gF/{i}.jpg',f'{d}/{i}.jpg')):
        if os.path.exists(p): M.paste(fit(p),(k*W,n*H))
M.save(o,quality=90)
