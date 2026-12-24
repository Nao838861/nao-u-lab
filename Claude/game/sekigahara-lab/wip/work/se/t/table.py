# 距離を固定した記録を作る（個別の出来事なし、逃げる一団の層だけ／旧版も同じ距離で）
import json
for ver in ('new','old'):
    for d in (1500,500,250,120,70,50,25,15):
        g=.12+.14/(1+(d/70)**1.6); S=dict(ear=dict(x=0,z=0,h=2,rx=1,rz=0),flee=[1 if ver=='new' else g,0,d],run=True,mute=False,music=0,talk=False,din=0,roar=0,murmur=0,hoof=0,pan=0,hpan=0,lp=2000,hlp=2600,level=0)
        json.dump([['t',i/30,1/30,S if i==0 else 0] for i in range(30*8)],open(f't/d_{ver}_{d}.json','w'))
