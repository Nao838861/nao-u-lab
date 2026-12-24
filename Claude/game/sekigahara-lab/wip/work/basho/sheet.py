import sys,glob,os
from PIL import Image,ImageDraw
out,cols,w=sys.argv[1],int(sys.argv[2]),int(sys.argv[3]); fs=[f for a in sys.argv[4:] for f in sorted(glob.glob(a))]
ims=[Image.open(f) for f in fs]; h=int(w*9/16); r=(len(ims)+cols-1)//cols; S=Image.new('RGB',(cols*w,r*h))
for i,(f,m) in enumerate(zip(fs,ims)):
    S.paste(m.convert('RGB').resize((w,h)),(i%cols*w,i//cols*h)); ImageDraw.Draw(S).text((i%cols*w+4,i//cols*h+h-14),os.path.basename(f)[:-4],fill=(255,255,0),stroke_width=2,stroke_fill=(0,0,0))
S.save(out,quality=85); print(out,len(ims))
