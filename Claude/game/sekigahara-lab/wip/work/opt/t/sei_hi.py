# 静止画：native との PSNR と細かさ。python sei_hi.py <場面> <名前,…>
import sys,os,numpy as np
O='D:/AI/Nao_u_BOT/GPT/.tmp/sekigahara-work/opt/out/taau/'; k,ns=sys.argv[1:3]
L=lambda n:np.fromfile(f'{O}{k}_{n}.rgb',np.uint8).reshape(2160,3840,3).astype(np.float32); hi=lambda x:np.abs(4*(y:=x.mean(2))[1:-1,1:-1]-y[:-2,1:-1]-y[2:,1:-1]-y[1:-1,:-2]-y[1:-1,2:]).mean()
from PIL import Image; Image.MAX_IMAGE_PIXELS=None
a=np.asarray(Image.open(f'{O}{k}_n.png').convert('RGB'),np.float32)[::-1]; h=hi(a)
for n in ns.split(','):
    if os.path.exists(f'{O}{k}_{n}.rgb'): b=L(n); print(k,n,'対native %.1f dB 細かさ %.0f%%'%(10*np.log10(65025/((a-b)**2).mean()),hi(b)/h*100))
