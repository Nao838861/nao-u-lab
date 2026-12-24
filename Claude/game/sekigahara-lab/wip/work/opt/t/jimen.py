# jimen.mjs の画の集計。python jimen.py <場面>：native・正解（32コマ平均）との PSNR、細かさ、時間のちらつき（8コマの標準偏差）
import sys,os,glob,numpy as np
O='D:/AI/Nao_u_BOT/GPT/.tmp/sekigahara-work/opt/out/ji/'; k=sys.argv[1]; L=lambda n:np.fromfile(f'{O}{k}_{n}.rgb',np.uint8).reshape(2160,3840,3).astype(np.float32)
P=lambda a,b:10*np.log10(65025/max(1e-9,np.mean((a-b)**2))); hf=lambda a:np.abs(np.diff(a.mean(2),axis=1)).mean()+np.abs(np.diff(a.mean(2),axis=0)).mean()
R=(180,360,3360,3600) if k=='c' else (1440,1620,1680,1920); g=lambda a:a[R[0]:R[1],R[2]:R[3]]
n,s=L('n'),L('sei'); print('場面',k,'native の細かさ＝100%。正解＝native を 32 コマ平均')
for f in sorted(glob.glob(f'{O}{k}_*_t.rgb'),key=os.path.getmtime):
    v=os.path.basename(f)[2:-6]; a=L(v); t=np.fromfile(f,np.uint8).reshape(8,360,640,3).astype(np.float32).mean(3)
    print(f'{v:5} 対native {P(a,n):5.1f} 対正解 {P(a,s):5.1f}｜細かさ 全体 {100*hf(a)/hf(n):4.0f}% 地面 {100*hf(g(a))/hf(g(n)):4.0f}%｜ちらつき {t.std(0).mean():.2f}')
print(f'正解  対native {P(s,n):.1f}｜細かさ 全体 {100*hf(s)/hf(n):.0f}% 地面 {100*hf(g(s))/hf(g(n)):.0f}%')
