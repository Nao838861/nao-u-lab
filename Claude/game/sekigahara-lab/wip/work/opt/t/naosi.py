import numpy as np; from PIL import Image
O='D:/AI/Nao_u_BOT/GPT/.tmp/sekigahara-work/opt/out/taau/'; L=lambda f:np.fromfile(O+f+'.rgb',np.uint8).reshape(2160,3840,3)[::-1]
P=lambda a,b:10*np.log10(65025/np.mean((a.astype(float)-b)**2)); hf=lambda x:np.abs(np.diff(x.astype(float).mean(2),axis=1)).mean()
for k in 'acf':
    n=L(k+'_n')
    for f in (['v1/%s_t75'%k] if k!='f' else [])+['%s_t75'%k]:
        a=L(f); print(k,f,'PSNR %.1f 8超 %.2f%% 細かさ %.0f%%'%(P(a,n),100*(np.abs(a.astype(int)-n).max(2)>8).mean(),100*hf(a)/hf(n)))
r=[(1680,1320,200,260),(1760,1600,200,260)]; C=Image.new('RGB',(3*610,2*530))
for i,f in enumerate(['a_n','v1/a_t75','a_t75']):
    I=Image.fromarray(L(f))
    for j,(x,y,w,h) in enumerate(r): C.paste(I.crop((x,y,x+w,y+h)).resize((600,520*h//260),0).crop((0,0,600,520)),(i*610,j*530))
C.save(O+'naosi_a.png')
