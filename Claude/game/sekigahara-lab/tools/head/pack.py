# 四つの手（A 柄、B 細い物、T 鉄砲の握り、U 鉄砲の先を支える）を一つのファイルへ
import numpy as np, struct
out=b''; hd=[]
for k in 'ABTU':
    m=np.load('hand/%s.npz'%k); hd+=[len(m['p']),m['ix'].size]
    for q in (np.round(m['p']*16000).astype('<i2'),np.clip(np.round(m['n']*127),-127,127).astype('i1'),np.clip(np.round(np.sqrt(np.clip(m['c'],0,1))*255),0,255).astype('u1'),np.stack([m['gl'],np.round(m['bw']*255)],1).astype('u1'),m['ix'].astype('<u2')): b=q.tobytes(); out+=b+b'\0'*(-len(b)%4)
open('p162_files/hands.bin','wb').write(struct.pack('<8I',*hd)+out); import gzip; b=open('p162_files/hands.bin','rb').read(); print(hd,len(b),len(gzip.compress(b)))
