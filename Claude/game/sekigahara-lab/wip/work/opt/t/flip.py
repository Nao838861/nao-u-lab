# 知覚誤差（FLIP の考え方をまねた自作の簡略版。本物の FLIP の値ではない。Lab を小さくぼかした色差を、輪郭の差で強める）。python flip.py <正解の版> <比べる版,…> [場面番号]  0=同じ 1=最大。4K・画角38度の1度あたり画素で見る
import sys,numpy as np; from PIL import Image,ImageFilter
O='D:/AI/Nao_u_BOT/GPT/.tmp/sekigahara-work/opt/out/ab_'; r=sys.argv[1]; vs=sys.argv[2].split(','); n=sys.argv[3] if len(sys.argv)>3 else '1'
def ld(v): return np.fromfile(O+v+'/'+n+'.rgb',np.uint8).reshape(2160,3840,3)[::-1]
def lab(a):
    c=a.astype(np.float32)/255; c=np.where(c<=.04045,c/12.92,((c+.055)/1.055)**2.4); X=c@np.array([[.4124,.3576,.1805],[.2126,.7152,.0722],[.0193,.1192,.9505]],np.float32).T/np.array([.9505,1,1.089],np.float32); f=np.where(X>.008856,np.cbrt(X),7.787*X+16/116); return np.stack([116*f[...,1]-16,500*(f[...,0]-f[...,1]),200*(f[...,1]-f[...,2])],-1)
def b1(a,ax): return (np.roll(a,1,ax)+2*a+np.roll(a,-1,ax))/4
def blur(a,s): return b1(b1(b1(b1(a,0),1),0),1)
def edge(L): gx=np.abs(np.roll(L,-1,1)-np.roll(L,1,1))/200; gy=np.abs(np.roll(L,-1,0)-np.roll(L,1,0))/200; return np.hypot(gx,gy)
R=ld(r); Rl=blur(lab(R),1); Re=edge(Rl[...,0])
for v in vs:
    B=ld(v); Bl=blur(lab(B),1); d=Rl-Bl; hy=np.abs(d[...,0])+np.hypot(d[...,1],d[...,2]); c=np.clip((hy/60),0,1)**.7; e=np.clip(np.abs(edge(Bl[...,0])-Re)/np.sqrt(2)*2,0,1)**.5; f=c**(1-e); q=np.abs(R.astype(int)-B); mse=(q.astype(float)**2).mean(); m=q.max(2)
    print('%s 対 %s  知覚誤差 平均%.4f 95%%点%.3f 99%%点%.3f  PSNR%.1f 8超%.2f%%  明るさの平均 %.3f→%.3f'%(r,v,f.mean(),np.percentile(f,95),np.percentile(f,99),10*np.log10(65025/mse),(m>8).mean()*100,Rl[...,0].mean(),Bl[...,0].mean())); Image.fromarray((np.clip(f,0,1)*255).astype(np.uint8)).resize((1920,1080)).save(O[:-3]+'flip_%s_%s_%s.png'%(r,v,n))
