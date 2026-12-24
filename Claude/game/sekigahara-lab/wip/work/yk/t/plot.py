import json,sys
from PIL import Image,ImageDraw
d=json.load(open(sys.argv[1],encoding='utf-8')); O=(-3317,159);F=(.2421,.9703);T=(-.9703,.2421); W=640; sc=1.05
ims=[]
for t,v in d['T'].items():
    im=Image.new('RGB',(W,W+20),'white'); dr=ImageDraw.Draw(im)
    def P(x,z):
        e=(x-O[0],z-O[1]); a=e[0]*T[0]+e[1]*T[1]; y=e[0]*F[0]+e[1]*F[1]; return (W/2+a*sc,160+y*sc)
    for r in (0,8.4):
        pts=[(W/2+a*sc,160+(r-a*a/360)*sc) for a in range(-88,89,4)]; dr.line(pts,fill='black' if r==0 else 'gray',width=2)
    col={'otani':'blue','kobayakawa':'orange','wakisaka':'green','kutsuki':'purple','akaza':'red','ogawa':'gray','hiratsuka':'cyan'}
    for u,c in col.items():
        for g in v[u]['g']:
            x,y=P(g[0],g[1]); w=4 if g[5]!='contact' else 6
            dr.rectangle([x-w,y-w,x+w,y+w],outline=c,fill='red' if g[5]=='contact' else None); dr.text((x-5,y-5),g[4],fill='black')
        x,y=P(*v[u]['c']); dr.ellipse([x-5,y-5,x+5,y+5],fill=c)
    h=float(t); dr.text((4,W+4),f"{int(h)}:{round(h%1*60):02d} show={v['show']} sh={v['sh']} otani {v['otani']['n']:.0f} {v['otani']['st']}",fill='black'); ims.append(im)
n=5; R=Image.new('RGB',(W*n,(W+20)*((len(ims)+n-1)//n)),'white')
for i,im in enumerate(ims): R.paste(im,(i%n*W,i//n*(W+20)))
R.resize((R.width*5//8,R.height*5//8)).save(sys.argv[2],quality=88); print(d['bits'])
