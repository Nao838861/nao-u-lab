# ab.mjs が残した二つの版の画の差。python abdiff.py <版A> <版B> [切り抜きの出力先]
import sys,os,glob,numpy as np
from PIL import Image
O='D:/AI/Nao_u_BOT/GPT/.tmp/sekigahara-work/opt/out/'; a,b=['ab_'+x for x in sys.argv[1:3]]; N=['盆地','中空','乱戦','騎馬','開戦','武将']
for f in sorted(glob.glob(O+a+'/*.rgb')):
    n=os.path.basename(f)
    if not os.path.exists(O+b+'/'+n): continue
    w,h=map(int,open(O+a+'/size.txt').read().split()); L=lambda d: np.frombuffer(open(O+d+'/'+n,'rb').read(),np.uint8).reshape(h,w,3)[::-1]
    x,y=L(a),L(b); d=np.abs(x.astype(int)-y); m=d.max(2); mse=(d.astype(float)**2).mean(); print(N[int(n[0])],'最大',m.max(),'平均 %.4f'%d.mean(),'PSNR %.1f'%(99 if mse==0 else 10*np.log10(65025/mse)),'2超 %.3f%%'%((m>2).mean()*100),'8超 %.4f%%'%((m>8).mean()*100),'24超 %.4f%%'%((m>24).mean()*100))
    if len(sys.argv)>3:
        P=O+sys.argv[3]; os.makedirs(P,exist_ok=True); Image.fromarray(y).resize((1920,1080)).save(P+'/'+n[0]+'_b.jpg',quality=88); Image.fromarray(np.clip(d*6,0,255).astype(np.uint8)).resize((1920,1080)).save(P+'/'+n[0]+'_d.jpg',quality=88)
        # 差の大きい所を等倍で
        s=m.astype(float)[:h//360*360,:w//640*640].reshape(h//360,360,w//640,640).mean((1,3)); j,i=np.unravel_index(s.argmax(),s.shape); c=lambda q:q[j*360:j*360+360,i*640:i*640+640]; Image.fromarray(np.vstack([np.hstack([c(x),c(y)])]*1)).resize((2560,720),0).save(P+'/'+n[0]+'_crop.png')
