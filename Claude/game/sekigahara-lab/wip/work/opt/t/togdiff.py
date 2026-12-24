# tog.mjs の画の差。a=前 b=後 z=もう一度前（雑音の床）。a1,b1 は次のコマ（止めた画のちらつき）
import sys,glob,os,numpy as np
from PIL import Image
D='D:/AI/Nao_u_BOT/GPT/.tmp/sekigahara-work/opt/out/tog_'+sys.argv[1]+'/'; w,h=map(int,open(D+'size.txt').read().split()); L=lambda n: np.frombuffer(open(D+n+'.rgb','rb').read(),np.uint8).reshape(h,w,3)[::-1]
def m(x,y):
    d=np.abs(x.astype(np.int16)-y); q=d.max(2); e=(d.astype(np.float32)**2).mean(); return '平均%.3f PSNR%.1f 8超%.3f%% 24超%.4f%% 最大%d'%(d.mean(),10*np.log10(65025/max(e,1e-9)),(q>8).mean()*100,(q>24).mean()*100,q.max())
for f in sorted(glob.glob(D+'*_a.rgb')):
    n=os.path.basename(f)[:-6]
    if len(sys.argv)>2 and sys.argv[2] not in n: continue
    a,b=L(n+'_a'),L(n+'_b'); print(n,'前後',m(a,b)); 
    if os.path.exists(D+n+'_z.rgb'): print('   床',m(a,L(n+'_z')))
    print('   ちらつき 前',m(a,L(n+'_a1')),'/ 後',m(b,L(n+'_b1')))
    q=np.abs(a.astype(np.int16)-b).max(2).astype(float); s=q[:h//540*540,:w//960*960].reshape(h//540,540,w//960,960).mean((1,3)); j,i=np.unravel_index(s.argmax(),s.shape); c=lambda z:z[j*540:j*540+540,i*960:i*960+960]
    Image.fromarray(np.vstack([c(a),c(b)])).save(D+n+'_crop.png'); Image.fromarray(np.vstack([np.asarray(Image.fromarray(z).resize((1600,900))) for z in (a,b)])).save(D+n+'_all.jpg',quality=85)
