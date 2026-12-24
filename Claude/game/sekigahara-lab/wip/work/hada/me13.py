# 目の寄り： python me13.py 出力.json id,x,y,倍 … （480x558 の画での目の位置を、640x480 の真ん中へ）
import json,sys,subprocess
S=[]
for a in sys.argv[2:]:
    i,x,y,z=a.split(','); x,y,z=float(x),float(y),float(z); subprocess.run([sys.executable,'hr.py','hikari/_t.json',i+':0'],check=True); q=json.load(open('hikari/_t.json'))[0]; c=q['cam']; q['cam']=c[:3]+[c[3]*z,(c[4]-x)*z+320,(c[5]-y)*z+240]
    for b,m in ((0,0),(.5,0),(1,0),(1,3)): S.append(dict(q,blink=b,mode=m,nb=1,me=1))
json.dump(S,open(sys.argv[1],'w'))
