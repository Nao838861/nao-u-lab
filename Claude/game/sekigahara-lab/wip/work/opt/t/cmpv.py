# 静止画の比べ。python cmpv.py <場面> <版…> [@x,y,w,h …]：差の数値と、等倍の切り抜きを横に並べた画
import sys,numpy as np; from PIL import Image,ImageDraw
n=sys.argv[1]; vs=[a for a in sys.argv[2:] if a[0]!='@']; cr=[tuple(map(int,a[1:].split(','))) for a in sys.argv[2:] if a[0]=='@']; D='D:/AI/Nao_u_BOT/GPT/.tmp/sekigahara-work/opt/out/cmp/'+n+'/'
I={v:np.fromfile(D+'s_'+v+'.rgb',np.uint8).reshape(2160,3840,3)[::-1] for v in vs}; b=I[vs[0]].astype(np.int16)
for v in vs[1:]:
    q=np.abs(I[v]-b); m=q.max(2); print(v,'平均%.3f PSNR%.1f 8超%.2f%% 24超%.3f%% 最大%d'%(q.mean(),10*np.log10(65025/(q.astype(np.float32)**2).mean()),(m>8).mean()*100,(m>24).mean()*100,m.max()))
Image.fromarray(I[vs[0]]).resize((1920,1080)).save(D+'all.jpg',quality=88)
for k,(x,y,w,h) in enumerate(cr):
    T=Image.new('RGB',(w*len(vs)+8*(len(vs)-1),h+18)); d=ImageDraw.Draw(T)
    for i,v in enumerate(vs): T.paste(Image.fromarray(I[v][y:y+h,x:x+w]),(i*(w+8),18)); d.text((i*(w+8)+4,3),v,fill=(255,255,255))
    T.save(D+'crop%d.png'%k)
