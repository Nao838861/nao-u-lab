import json,numpy as np
from PIL import Image
D='D:/AI/Nao_u_BOT/GPT/.tmp/sekigahara-work/face/kiroku/sakon/hisashi/'
P=dict(白目近=(190,167,3),白目遠=(59,186,3),虹彩上近=(168,164,2),まぶた近=(185,151,3),まぶた外=(205,156,3),眉骨外=(225,150,4),鼻梁=(90,190,4),頬=(215,260,10),頬骨=(250,200,8),眉芯=(150,140,3))
def L(f):
    x=np.asarray(Image.open(D+f).convert('RGB').resize((480,558),Image.LANCZOS),float)/255;x=np.where(x<.04045,x/12.92,((x+.055)/1.055)**2.4)@[.2126,.7152,.0722]
    return {n:float(x[b-r:b+r+1,a-r:a+r+1].mean()) for n,(a,b,r) in P.items()}
S=L('0_shozo.jpg');V={'1_ima':(46,21),'2_shozo_no_takasa':(4,27),'3_nashi':(1,0),'x_sagesugi':(4,40)};R={}
for k,(f,d) in V.items(): v=L(k+'.jpg');R[k]=dict(張り出しmm=f,下がりmm=d,明るさの比={n:round(v[n]/S[n],2) for n in P});print(k,R[k]['明るさの比'])
json.dump(dict(注='3D÷肖像の明るさ（線形の輝度、480×558 に縮めた画の小さな四角の平均）。顔・カメラ・光は同じで、庇の形だけを変えた。光は「いまの庇」を付けて解いた値のまま。白目は庇を無くしてもほとんど変わらない＝白目の暗さの原因は庇では説明できない。',場所={k:list(v) for k,v in P.items()},肖像の輝度={k:round(v,4) for k,v in S.items()},結果=R),open(D+'hyou.json','w',encoding='utf-8'),ensure_ascii=False,indent=1)
