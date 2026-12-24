# 二枚の画の一画素未満のずれを、明るさの勾配から最小二乗で求める。python zure.py <場面> <名前,…>
import sys,numpy as np
O='D:/AI/Nao_u_BOT/GPT/.tmp/sekigahara-work/opt/out/ji/'; k=sys.argv[1]; L=lambda n:np.fromfile(f'{O}{k}_{n}.rgb',np.uint8).reshape(2160,3840,3)[::1].astype(np.float64).mean(2)
s=L('sei'); gy,gx=np.gradient(s)
for v in sys.argv[2].split(','):
    a=L(v); 
    def sol(m):
        A=np.stack([gx[m],gy[m],np.ones(m.sum())],1); x=np.linalg.lstsq(A.T@A,A.T@(a-s)[m],rcond=None)[0]; return -x[:2]
    al=np.ones_like(s,bool); print(k,v,'ずれ 画素(x,y) 全体 %.3f %.3f'%tuple(sol(al)),end='｜')
    for n,(y0,y1,x0,x1) in {'左上':(0,1080,0,1920),'右上':(0,1080,1920,3840),'左下':(1080,2160,0,1920),'右下':(1080,2160,1920,3840)}.items():
        m=np.zeros_like(al); m[y0:y1,x0:x1]=1; print(n,'%.2f %.2f'%tuple(sol(m)),end=' ')
    # 高い周波数と低い周波数の差
    f=lambda z:z.reshape(270,8,480,8).mean((1,3)); print('｜8画素平均の差 %.2f'%np.abs(f(a)-f(s)).mean(),'平均の明るさ %.2f / %.2f'%(a.mean(),s.mean()))
