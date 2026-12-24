import os,numpy as np
from PIL import Image
L=lambda d,f:np.asarray(Image.open(d+'/'+f).convert('RGB')).astype(int)
for f in sorted(os.listdir('pv_ib2')):
    r=[]
    for a,b in(('pv_ib','pv_ib2'),('pv_ib','pv_in'),('pv_ib2','pv_in')): e=abs(L(a,f)-L(b,f)).max(2); r.append('%s-%s 平均%.1f 16超%.0f%%'%(a[3:],b[3:],e.mean(),(e>16).mean()*100))
    print(f,' | '.join(r))
