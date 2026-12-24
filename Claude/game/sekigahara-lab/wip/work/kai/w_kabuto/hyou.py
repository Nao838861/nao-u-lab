# 解いた値を lords.js へ渡す表（mm・度）にまとめる。花・唐草・燭台は肖像の画素から板の上へ戻す
import json; from toku import *; from matplotlib.path import Path
d=json.load(open('kai2.json'));v=d['v'];D=d['dai'];T,*_=build(v);P=lambda p:proj(T(p),d['c1'])
def pl(X,Y,dz=0):
    a=D['yw']*r;Z=D['k']*X**2+D['s']*(Y-70)+dz;return np.array([[D['x0']+X*np.cos(a)+Z*np.sin(a),Y,D['z0']-X*np.sin(a)+Z*np.cos(a)]])
def back(t,dz=0):  # 画素 → 板の上の (X,Y)
    q=least_squares(lambda x:(P(pl(x[0],x[1],dz))[0]-t),[0,80]).x;return [round(float(a),2) for a in q]
sc=1/MM
hana=[(233,227,13),(264,233,14),(308,225,11),(337,225,10),(365,220,12),(207,228,9),(295,238,8),(318,239,8),(345,238,7),(222,205,7),(376,200,7)]
fl=[back((x,y),1)+[round(R*MM,2)] for x,y,R in hana]
O=np.array(D['O']);I=np.array(D['I']);V=np.array(D['V']);m=lambda q:q*[-1,1]
from dai_s import smooth
so=smooth(np.vstack([m(O[:0:-1]),O]));si=smooth(np.vstack([I,m(I[-2::-1])]));poly=np.vstack([so,V,si,m(V)]);pa=Path(poly)
rng=np.random.RandomState(3);sp=[]
cand=np.stack([rng.uniform(-75,75,9000),rng.uniform(58,122,9000)],1);cand=cand[pa.contains_points(cand)]
E=np.vstack([poly,poly[:1]]);de=np.sqrt((seg(cand,E)**2).sum(1))
for R in(4.4,3.3,2.5,1.8):
    for c,e in zip(cand,de):
        if e<R*.95:continue
        if all(np.hypot(c[0]-a[0],c[1]-a[1])>(R+a[2])*.93 for a in fl+sp):sp.append([round(float(c[0]),2),round(float(c[1]),2),R])
# 燭台：断面（画素の高さ → 半径）。軸は x=299
L=[(84,1),(87,3),(90,2.4),(92,6),(95,3),(98,8),(103,10.5),(109,8.5),(113,7),(121,8),(128,11),(130.5,14.5),(133,12.5),(140,13.5),(145,18),(148,28),(150,41),(152,44),(155,42),(159,36),(164,31),(168,33),(174,37),(181,38),(186,36.5),(189,38),(192,33),(197,30),(203,32),(208,36),(216,38)]
la=[[back((299,y),-7)[1],round(R*MM,2)] for y,R in L];cx=back((299,150),-7)[0]
hd=[back(q,-7) for q in[(309,108),(322,106),(338,107),(350,117),(355,131),(352,144),(344,153),(341,161),(346,163)]];su=[back(q,-7) for q in[(290,104),(284,106),(279,107)]]
f=lambda q:np.round(q,2).tolist()
out=dict(pose={k:round(v[k],2) for k in('rx','ry','rz','tx')}|dict(yw=round(D['yw'],2),x0=round(D['x0'],2)),v={k:round(q,3) for k,q in v.items() if k not in('rx','ry','rz','tx')},dai=dict(o=f(so),i=f(si),V=f(V[0]),z0=round(D['z0'],2),k=round(D['k'],5),s=round(D['s'],3)),fl=fl,sp=sp,la=la,cx=cx,hd=hd,su=su,fuk={k:round(q,2) for k,q in d['fuk'].items()})
json.dump(out,open('hyou.json','w'),separators=(',',':'));print(len(json.dumps(out)),'唐草',len(sp),'燭台の軸',cx,'鉢の頂',v['y0']+v['h'])
