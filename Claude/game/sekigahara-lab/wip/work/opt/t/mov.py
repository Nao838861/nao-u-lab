# 動きの連番の比べ。python mov.py <場面> x,y,w,h <版…>：版ごとに6コマの切り抜きを縦に、前のコマとの差の平均（ちらつき）も出す
import sys,os,numpy as np; from PIL import Image,ImageDraw
n=sys.argv[1]; x,y,w,h=map(int,sys.argv[2].split(',')); vs=sys.argv[3:]; D='D:/AI/Nao_u_BOT/GPT/.tmp/sekigahara-work/opt/out/cmp/'+n+'/'
I={v:np.fromfile(D+'m_'+v+'.rgb',np.uint8) for v in vs}; print({v:a.size/(1920*1080*3) for v,a in I.items()})
I={v:a.reshape(-1,1080,1920,3)[:,::-1] for v,a in I.items()}; b=I[vs[0]]; N=len(b)
for v in vs:
    a=I[v].astype(np.int16); d=np.abs(np.diff(a,axis=0)); t2=np.abs(a[2:]-2*a[1:-1]+a[:-2]); q=np.abs(a-b)
    print(v,'前コマ差 %.3f 二階差 %.3f'%(d.mean(),t2.mean()),'基準との差 平均%.3f 8超%.2f%%'%(q.mean(),(q.max(3)>8).mean()*100),'コマごと',[round(float(z),2) for z in q.mean((1,2,3))[::6]])
f=[0,6,12,18,24,N-1]; T=Image.new('RGB',(w*len(f)+4*5,(h+16)*len(vs))); d=ImageDraw.Draw(T)
for j,v in enumerate(vs):
    d.text((4,j*(h+16)+2),v,fill=(255,255,255))
    for i,k in enumerate(f): T.paste(Image.fromarray(I[v][k][y:y+h,x:x+w]),(i*(w+4),j*(h+16)+16))
T.save(D+'mov.png')
