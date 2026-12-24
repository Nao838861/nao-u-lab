# 寄りの診断：python yori.py <出力名> <x,y,倍> …  完成・素の色・面の向き を並べる指定を作る
import sys,json;sys.dont_write_bytecode=True
from light3 import spec
c=json.load(open('fit/fit.json'))['sakon']['c1'];S=[]
for a in sys.argv[2:]:
    x,y,k=map(float,a.split(','));cam=c[:3]+[c[3]*k,240+(c[4]-x)*k,279+(c[5]-y)*k]
    for m in(0,3,4): s,h=spec('sakon',cam);s['mode']=m;S.append(s)
json.dump(S,open(f'fit/x/yori_{sys.argv[1]}.json','w'))
