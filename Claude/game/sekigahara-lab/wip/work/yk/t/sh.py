import sys
from PIL import Image,ImageDraw
o,cols,*f=sys.argv[1:]; cols=int(cols); I=[Image.open(p).convert('RGB').resize((960,540)) for p in f]; R=Image.new('RGB',(960*cols,540*((len(I)+cols-1)//cols)))
for i,m in enumerate(I): ImageDraw.Draw(m).text((8,8),f[i].split('/')[-1],fill='red'); R.paste(m,(i%cols*960,i//cols*540))
R.save(o,quality=88)
