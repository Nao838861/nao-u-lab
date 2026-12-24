# 図を一枚にまとめ、人ごとの値を p311_files へ書く
import json,os,numpy as np
from PIL import Image
import hs
ORD='ishida sakon shimazu toyohisa konishi ukita otani gamo mori kikkawa kobayakawa ieyasu fukushima ii todo honda kuroda ogawa yoshiharu wakisaka'.split()
H=json.load(open('hikari/hikari.json'));G=json.load(open('hikari/gls.json'));A=Image.new('RGB',(2000,1536),(128,128,128));o={};TINTK=.8
IRO=json.load(open('hikari/iro.json')) if os.path.exists('hikari/iro.json') else {}
OV=json.load(open('hito_te.json')) if os.path.exists('hito_te.json') else {}
for n,i in enumerate(ORD):
    if i not in H or not os.path.exists(f'hikari/{i}_map.png'): continue
    A.paste(Image.open(f'hikari/{i}_map.png'),(n%5*400,n//5*384))
    g0,g1,P,D,d,I=hs.load(i);sk=(np.floor(g1[...,3]*.5)==2)&(P[...,3]<1)&(P[...,1]>1.45)&(P[...,1]<1.6);cur=np.median(g0[sk][:,:3]**2,0);al=np.array(H[i]['albedo']);lk=np.array([.25,.6,.15]);t=al/cur;L=(al@lk)/(cur@lk);t=(t/L)**TINTK*np.clip(L,.8,1.15)
    v=dict(mura=1.,siwa=1.,ke=1.,tuya=round(float(np.clip(.35+G[i][2]*1.3,.4,1.25)),2));v.update(OV.get(i,{}));t=t*v.get('akarusa',1)*np.array(IRO.get(i,[1,1,1]));o[i]=[*[round(float(x),3) for x in t],n+1,v['mura'],v['siwa'],v['ke'],v['tuya']]
A.save('p311_files/hada_map.jpg',quality=88);json.dump(o,open('p311_files/hito.json','w'));print(o,os.path.getsize('p311_files/hada_map.jpg'))
