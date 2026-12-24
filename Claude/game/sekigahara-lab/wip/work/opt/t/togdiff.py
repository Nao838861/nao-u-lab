# python togdiff.py <版> <場面> <切替名>
import sys,os,numpy as np
v,s,t=sys.argv[1:4]; O=f'D:/AI/Nao_u_BOT/GPT/.tmp/sekigahara-work/opt/out/tog_{v}/{s}_{t}_'
F={n:np.fromfile(O+n+'.rgb',np.uint8).astype(np.int16) for n in ['a','a1','b','b1','z'] if os.path.exists(O+n+'.rgb')}
for x,y in [('a','a1'),('a','b'),('a1','b1'),('a','z')]:
    if x in F and y in F:
        d=np.abs(F[x]-F[y]); m=(d.astype(np.float32)**2).mean(); print(s,t,x,'→',y,'最大',d.max(),'PSNR %.1f'%(10*np.log10(65025/m) if m else 999),'8超 %.4f%%'%((d.reshape(-1,3).max(1)>8).mean()*100),'明るさ %.2f'%F[x].mean())
