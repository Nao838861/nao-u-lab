import numpy as np,sys
O='D:/AI/Nao_u_BOT/GPT/.tmp/sekigahara-work/opt/out/taau/'; L=lambda f:np.fromfile(O+f+'.rgb',np.uint8).astype(np.int16)
for k in sys.argv[1]:
    n=L(k+'_n')
    for q in('t75','t67'):
        d=np.abs(L(f'{k}_{q}')-n); g=lambda a:a.reshape(2160,3840,3)[::-1].mean(2)
        a=g(n);b=g(L(f'{k}_{q}')); hf=lambda x:np.abs(np.diff(x,axis=1)).mean()
        print(k,q,'PSNR %.1f'%(10*np.log10(65025/np.mean(d.astype(float)**2))),'8超 %.2f%%'%(100*(d.max(-1) if d.ndim>1 else d.reshape(-1,3).max(1)>8).mean()),'隣との差（細かさ） %.3f→%.3f (%.0f%%)'%(hf(a),hf(b),100*hf(b)/hf(a)))
