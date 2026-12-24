# 動く場面（960×1080）の、同じコマどうしの PSNR と、細かさ・動いた所の残り。python ugoki.py <場面> <正解名> <名前,…>
import sys,subprocess,numpy as np
O='D:/AI/Nao_u_BOT/GPT/.tmp/sekigahara-work/opt/out/taau/'; k,n0,ns=sys.argv[1:4]
def L(n):
    b=subprocess.run(['ffmpeg','-loglevel','error','-i',f'{O}{k}_{n}.mkv','-f','rawvideo','-pix_fmt','rgb24','-'],capture_output=True).stdout; return np.frombuffer(b,np.uint8).reshape(-1,1080,960,3)
A={n:L(n) for n in [n0]+ns.split(',')}; M=min(len(a) for a in A.values()); hi=lambda y:np.abs(4*y[1:-1,1:-1]-y[:-2,1:-1]-y[2:,1:-1]-y[1:-1,:-2]-y[1:-1,2:]).mean()
for n,a in A.items():
    p=[];h=[];g=[];t=[]
    for i in range(1,M):
        x=a[i].astype(np.float32).mean(2); y=A[n0][i].astype(np.float32).mean(2); y0=A[n0][i-1].astype(np.float32).mean(2); d=x-y; mo=np.abs(y-y0)>12
        p.append((d*d).mean()); h.append(hi(x)/hi(y)); g.append((d*np.sign(y0-y))[mo].mean()); t.append(np.abs(x-a[i-1].astype(np.float32).mean(2)).mean())
    print(k,n,M,'コマ 対native %.1f dB｜細かさ %.0f%%｜動いた所に前のコマの色が残る量 %.2f｜コマ間の変化 %.2f'%(10*np.log10(65025/max(np.mean(p),1e-6)),np.mean(h)*100,np.mean(g),np.mean(t)))
