import subprocess as sp,numpy as np
B='D:/AI/Nao_u_BOT/GPT/.tmp/sekigahara-work/opt/out/taau/'
rd=lambda f:np.frombuffer(sp.run(['ffmpeg','-loglevel','error','-i',B+f,'-f','rawvideo','-pix_fmt','rgb24','-'],stdout=sp.PIPE).stdout,np.uint8).reshape(-1,1080,960,3)
P=lambda a,b:round(float(10*np.log10(65025/max(1e-9,np.mean((a.astype(float)-b)**2)))),1)
X,v=rd('f_t67.mkv'),rd('f_t67_f44.mkv'); print(len(X),len(v)); print([[P(X[i],v[j]) for i in range(43,48)] for j in range(4)])
