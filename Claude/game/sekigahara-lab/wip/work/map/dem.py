# z14 と z12 の標高をつないで、地図の外を含む標高を作る
import json,math,numpy as np
from PIL import Image
from scipy.ndimage import map_coordinates,gaussian_filter
C='C:/Users/owner/AppData/Local/Temp/claude/f0b8bf49ffe7937b/a2dc6aa1-8db8-43e1-bac9-6c7656aa7f23/scratchpad/map_data/tools/_cache/'
m=json.load(open('C:/Users/owner/AppData/Local/Temp/claude/f0b8bf49ffe7937b/a2dc6aa1-8db8-43e1-bac9-6c7656aa7f23/scratchpad/map_data/data/dem.json',encoding='utf8')); W,H=m['width'],m['height']
# z14
a=np.zeros((1280,1536),np.float32)
for ty in range(6467,6472):
    for tx in range(14401,14407):
        r=[[np.nan if v=='e' else float(v) for v in l.split(',')] for l in open(f'{C}14_{tx}_{ty}.txt').read().split()]
        a[(ty-6467)*256:(ty-6466)*256,(tx-14401)*256:(tx-14400)*256]=r
print('nan',np.isnan(a).sum(),np.nanmin(a),np.nanmax(a))
X0,Y0=3686676-14401*256,1655794-6467*256
b=np.frombuffer(open('C:/Users/owner/AppData/Local/Temp/claude/f0b8bf49ffe7937b/a2dc6aa1-8db8-43e1-bac9-6c7656aa7f23/scratchpad/map_data/data/dem.bin','rb').read(),'<u2').reshape(H,W)/10
print('差',np.nanmax(abs(np.nan_to_num(a[Y0:Y0+H,X0:X0+W])-b)))
def png(z,xs,ys):
    o=np.zeros((len(ys)*256,len(xs)*256))
    for j,ty in enumerate(ys):
        for i,tx in enumerate(xs):
            try: q=np.array(Image.open(f'{C}card_relief/{z}_{tx}_{ty}.png').convert('RGB'),dtype=np.int64)
            except FileNotFoundError: print('無し',z,tx,ty); continue
            c=q[...,0]*65536+q[...,1]*256+q[...,2]; d=np.where(c>=2**23,c-2**24,c)*.01; d[c==2**23]=0; o[j*256:j*256+256,i*256:i*256+256]=d
    return o
z12=png(12,range(3599,3604),range(1616,1619)); z10=png(10,range(896,903),range(403,408))
np.savez('dem.npz',a=np.nan_to_num(a),z12=z12,z10=z10)
# z12 と z14 の一致
g=np.arange(0,1280,4)+1.5; h=np.arange(0,1536,4)+1.5
s=np.nan_to_num(a).reshape(320,4,384,4).mean((1,3)); t=z12[(6467*256//4-1616*256):,(14401*256//4-3599*256):][:320,:384]; print('z12-z14平均',np.mean(t-s),np.std(t-s))
s1=np.nan_to_num(a)[0::4,0::4][:320,:384]; print('点抽出',np.std(t-s1))
