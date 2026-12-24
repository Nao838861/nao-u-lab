import json,sys
O=json.load(open('fit/fit.json',encoding='utf-8'));L=[]
for i in sys.argv[2].split(','):
    c=O[i]['c1'];m=json.load(open('fit/guide.json'))[i]['se'];cx=sum(p[0] for p in m)/len(m);cy=sum(p[1] for p in m)/len(m)-40;z=2.6
    L.append(dict(id=i,cam=[c[0],c[1],c[2],c[3]*z,(c[4]-cx)*z+240,(c[5]-cy)*z+279],la=-40,key=2.6,amb=1.7,ly=.45,gnd='#b89c80',o={}))
json.dump(L,open('fit/mz.json','w'))
