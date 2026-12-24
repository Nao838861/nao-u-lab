import sys
from PIL import Image
d,o,*L=sys.argv[1:]
M=Image.new('RGB',(640*len(L),1600))
for n,i in enumerate(L):
    for k in (0,1): M.paste(Image.open(f'{d}/{i}_{"ab"[k]}.jpg'),(n*640,k*800))
M.save(o,quality=90)
