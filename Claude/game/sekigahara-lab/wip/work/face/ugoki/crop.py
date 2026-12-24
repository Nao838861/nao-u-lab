import numpy as np
from PIL import Image
A=Image.open('w/site/img/faces/fukushima.jpg').convert('L');B=np.asarray(Image.open('../pc/fukushima.jpg').convert('L').resize((120,140)),float);best=None
for w in range(200,721,8):
    s=120/w; im=np.asarray(A.resize((round(720*s),round(900*s))),float); H,W=im.shape
    for y in range(0,H-139,2):
        for x in range(0,W-119,2):
            e=np.abs(im[y:y+140:5,x:x+120:5]-B[::5,::5]).mean()
            if best is None or e<best[0]: best=(e,w,x/s,y/s)
print(best)
