# 探した光を hikari.json へ： python kaku.py （saga の最良。露出は肌の升で合わせる）
from saga import *
import copy
S=saga();q=S[0];P=M[q[1]]+q[3]*M[q[2]]+q[4]*SKY+q[5]*GND;sk=np.isin(R,['頬','顎','鼻','鼻梁と目頭']);g=float(np.exp(np.median(np.log(t[sk]/P[sk]))));print('倍率',round(g,3),'全体の平均で合わせた時',round(float(t.mean()/P.mean()),3))
A=json.load(open('hikari/hikari.json'));h=copy.deepcopy(A['sakon']);TINT=dict(key=[1.06,1,.90],fill=[1.02,1,.95],sky=[.97,1,1.03],ground=[1.10,1,.86])
f=lambda k,s:[round(float(s*g*c),4) for c in np.array(TINT[k])/np.dot(TINT[k],W)]
for k,ix,s in(('key',q[1],1),('fill',q[2],q[3])): d=C[ix][2];h[k]=dict(dir=d.round(4).tolist(),az_el_camera=[float(z) for z in C[ix][:2]],rgb=f(k,s))
h['key']['az_el_world']=[round(float(np.degrees(np.arctan2(C[q[1]][2][0],C[q[1]][2][2]))),1),round(float(np.degrees(np.arcsin(C[q[1]][2][1]))),1)]
h['sky']=f('sky',q[4]);h['ground']=f('ground',q[5]);h['ratio_fill_key']=round(q[3],3);h['ratio_amb_key']=round((q[4]+q[5])/2,3);nr=[C[z[1]][2] for z in S if z[0]<S[0][0]*1.05];h['key_spread_deg']=round(float(np.degrees(np.arccos(np.clip(np.array(nr)@C[q[1]][2],-1,1))).max()),1)
for k in list(h):
    if k.startswith(('rms8','bias','blocks','used')): del h[k]
h['meian']=round(q[0]**.5,3);A['sakon']=h;json.dump(A,open('hikari/hikari.json','w'),indent=1);print(json.dumps(h))
