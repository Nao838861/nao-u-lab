import sys,subprocess as sp,numpy as np
B='D:/AI/Nao_u_BOT/GPT/.tmp/sekigahara-work/opt/out/taau/'
rd=lambda f:np.frombuffer(sp.run(['ffmpeg','-loglevel','error','-i',B+f,'-f','rawvideo','-pix_fmt','rgb24','-'],stdout=sp.PIPE).stdout,np.uint8).reshape(-1,1080,960,3)
from PIL import Image
for a,b,s in (('d_n','d_n_f53',53),('d_t75','d_t75_f59',59)):
    X,v=rd(a+'.mkv'),rd(b+'.mkv'); print(a,len(X),len(v),[(i,round(float(10*np.log10(65025/np.mean((X[i].astype(float)-v[0])**2))),1)) for i in range(max(0,s-4),min(len(X),s+3))])
    i=min(s,len(X)-1); Image.fromarray(np.concatenate([X[i],v[i-s] if i>=s else v[0],np.clip(np.abs(X[i].astype(int)-v[0])*3,0,255).astype(np.uint8)],1)).save(B+'tsugi_'+a+'.jpg')
