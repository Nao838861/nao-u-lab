# 続くコマの比較：同じコマどうしの差と、コマ間の変化（ちらつき）。python kiriren.py <元> <新> <場面,…>
import sys,os,numpy as np
O='D:/AI/Nao_u_BOT/GPT/.tmp/sekigahara-work/opt/out/kren/'; a,b,ss=sys.argv[1:4]
for s in ss.split(','):
    if not all(os.path.exists(f'{O}{s}_{n}.rgb') for n in (a,b)): continue
    A,B=[np.fromfile(f'{O}{s}_{n}.rgb',np.uint8).reshape(-1,540,960,3).astype(np.float32) for n in (a,b)]; d=((A-B)**2).mean((1,2,3)); f=lambda x:np.abs(np.diff(x,axis=0)).mean(); g=lambda x:np.abs(x[2:]-2*x[1:-1]+x[:-2]).mean()
    print('場面',s,len(A),'コマ PSNR 平均 %.1f 最低 %.1f dB'%(10*np.log10(65025/d.mean()),10*np.log10(65025/d.max())),'｜コマ間の変化 %.2f→%.2f'%(f(A),f(B)),'｜細かい揺れ（二階差） %.2f→%.2f'%(g(A),g(B)))
