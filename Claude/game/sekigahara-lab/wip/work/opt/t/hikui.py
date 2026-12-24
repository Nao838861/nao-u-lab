import sys,numpy as np; from PIL import Image
O='D:/AI/Nao_u_BOT/GPT/.tmp/sekigahara-work/opt/out/ji/'; k,a,b=sys.argv[1:4]; L=lambda n:np.fromfile(f'{O}{k}_{n}.rgb',np.uint8).reshape(2160,3840,3).astype(np.float32)
A,B=L(a),L(b); f=lambda z:z.reshape(270,8,480,8,3).mean((1,3)); d=f(A)-f(B); s=d.mean(2)
im=np.full((270,480,3),128,np.float32); im[...,0]+=s*12; im[...,2]-=s*12; im=Image.fromarray(np.clip(im,0,255).astype(np.uint8)).resize((1440,810),0)
C=Image.new('RGB',(1440,1620)); C.paste(Image.fromarray(B.astype(np.uint8)).resize((1440,810)),(0,0)); C.paste(im,(0,810)); C.save(O+f'hikui_{k}_{a}.jpg',quality=85)
print('明るくなった分 %.2f 暗くなった分 %.2f'%(np.clip(s,0,None).mean(),np.clip(-s,0,None).mean()))
