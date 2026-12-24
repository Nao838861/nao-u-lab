import json,sys
tag=sys.argv[1]
c=lambda p,t,f=40:f"cam({p},{t},{f});"
V={'hill':c([2560,1290,1010],[1470,330,500]),'foot':c([870,300,-620],[1440,330,330],42),'gate':c([1190,345,-215],[1375,300,130],45),'side':c([560,760,330],[1420,330,330],42)}
out=[]
for k in ('hill','foot','gate','side'): out.append(dict(name=f'{tag}_h_{k}',js=("await window.__seek(39660,false);g.setPlaying(true);g.play.speed=1;" if not out else "")+V[k],steps=40))
o=[]
W=[(6,'foot'),(6,'side'),(12,'side'),(20,'side'),(20,'all'),(30,'all'),(42,'all')]
V['all']=c([1500,1500,900],[700,150,-250],45)
last=None
for m,k in W:
    o.append(dict(name=f'{tag}_o{m:02d}_{k}',js=("g.play.opts.kikkawa='open';" if not o else "")+(f"await window.__seek({39600+m*60},false);g.setPlaying(true);g.play.speed=1;" if m!=last else "")+V[k],steps=40)); last=m
json.dump(out,open(f's_{tag}_h.json','w')); json.dump(o,open(f's_{tag}_o.json','w'))
