import sys,glob
from PIL import Image
d,o,cols,st=sys.argv[1],sys.argv[2],int(sys.argv[3]),int(sys.argv[4]) if len(sys.argv)>4 else 1
f=sorted(glob.glob(d+'/*.jpg'))[::st]; W,H=480,270; R=Image.new('RGB',(W*cols,H*((len(f)+cols-1)//cols)))
for i,p in enumerate(f): R.paste(Image.open(p).convert('RGB').resize((W,H)),(i%cols*W,i//cols*H))
R.save(o,quality=85)
