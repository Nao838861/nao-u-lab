# 測定の指示を作る： python hm.py ids 出力.json
import json,sys,numpy as np
O=json.load(open('../face/fit/fit.json',encoding='utf-8'));n=200;i=np.arange(n)+.5;y=1-2*i/n;p=np.pi*(1+5**.5)*i;r=np.sqrt(1-y*y);D=np.stack([r*np.cos(p),y,r*np.sin(p)],1).round(5);np.save('hikari/dirs.npy',D)
json.dump([dict(id=k,cam=O[k]['c1'],dirs=D.tolist() if len(sys.argv)<4 else []) for k in (O if sys.argv[1]=='all' else sys.argv[1].split(','))],open(sys.argv[2],'w'))
