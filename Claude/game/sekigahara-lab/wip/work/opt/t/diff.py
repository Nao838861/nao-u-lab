# 二つの出力の画素の差。python diff.py <a> <b> [sheet]
import sys, os, glob, numpy as np
from PIL import Image
O='D:/AI/Nao_u_BOT/GPT/.tmp/sekigahara-work/opt/out/'
a,b=sys.argv[1:3]; w,h=map(int,open(O+a+'/size.txt').read().split()); L=lambda d,n: np.frombuffer(open(O+d+'/'+n,'rb').read(),np.uint8).reshape(h,w,4)[::-1,:,:3]
for f in sorted(glob.glob(O+a+'/*.rgba')):
    n=os.path.basename(f)
    if not os.path.exists(O+b+'/'+n): continue
    x,y=L(a,n),L(b,n); d=np.abs(x.astype(int)-y); m=d.max(2); print(n[:-5],'最大',m.max(),'平均 %.4f'%d.mean(),'違う画素 %.3f%%'%((m>0).mean()*100),'8超 %.4f%%'%((m>8).mean()*100))
    if len(sys.argv)>3 and m.max()>0: os.makedirs(O+sys.argv[3],exist_ok=True); Image.fromarray(np.vstack([np.hstack([x,y]),np.hstack([np.clip(d*8,0,255).astype(np.uint8),np.zeros_like(x)])])).resize((1920,1080)).save(O+sys.argv[3]+'/'+n[:-5]+'.jpg',quality=88)
