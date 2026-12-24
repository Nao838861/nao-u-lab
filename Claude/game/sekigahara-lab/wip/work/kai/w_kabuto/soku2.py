# 顔の担当の線 kabuto.json との距離（mm）。見えている縁
import sys,json,numpy as np
from PIL import Image
from scipy.ndimage import binary_erosion,distance_transform_edt
F='D:/AI/Nao_u_BOT/GPT/.tmp/sekigahara-work/face/';K=json.load(open(F+'fit/kabuto.json',encoding='utf-8'))['sakon'];C=378.7/480
I=np.rint(np.asarray(Image.open(sys.argv[1]+'/id.png').convert('RGB'))[...,0]/255*16).astype(int)
for n,p in (('庇下縁',3),('前立外形',6),('前立内形',6),('吹返',5),('錣の内縁',9)):
    m=I==p;d=distance_transform_edt(~(m^binary_erosion(m)));L=np.array(K[n],float);q=np.concatenate([np.linspace(a,b,20,endpoint=False) for a,b in zip(L,L[1:])])*C+[155.2,170];x,y=(q*2).round().astype(int).T;e=d[y.clip(0,1799),x.clip(0,1439)]/2*.511;print(n,'中央 %.2f 90%% %.2f 最大 %.2f mm'%(np.median(e),np.percentile(e,90),e.max()))
