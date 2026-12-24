import re,json,numpy as np
from PIL import Image,ImageDraw,ImageFont
L=open('dump2.log',encoding='utf8').read().split('\n')
def js(name):
    s=[l for l in L if l.startswith(name+' ')][0][len(name)+1:]; return json.JSONDecoder().raw_decode(s)[0]
D=js('h1115'); O=js('o1115')['out']
x0,z0,st,nx,nz=[D[k] for k in('x0','z0','st','nx','nz')]
H=np.array(D['H']).reshape(nz,nx)/10; A=np.array(D['A']).reshape(nz,nx); N=np.array(D['N']).reshape(nz,nx)
def h(x,z):
    a=(x-x0)/st;b=(z-z0)/st;i=min(max(int(a),0),nx-2);j=min(max(int(b),0),nz-2);u=a-i;v=b-j
    return (H[j,i]*(1-u)+H[j,i+1]*u)*(1-v)+(H[j+1,i]*(1-u)+H[j+1,i+1]*u)*v
def F(s): return ImageFont.truetype('C:/Windows/Fonts/meiryob.ttc',s)
K=4 # px per cell
def P(x,z): return ((x-x0)/st*K,(z-z0)/st*K)
def base(T):
    W,Hh=nx*K,nz*K
    hi=np.asarray(Image.fromarray(H.astype('f4')).resize((W,Hh),3))
    gy,gx=np.gradient(hi,st/K); s=1/np.sqrt(1+(gx*1.6)**2+(gy*1.6)**2); sh=np.clip((.55*gx*1.6+.55*gy*1.6+.75)*s,0.12,1.1)
    t=np.clip((hi-20)/400,0,1)[...,None]; c=np.array([214,205,170])*(1-t)+np.array([170,140,105])*t
    d=np.asarray(Image.fromarray(T.astype('f4')).resize((W,Hh),2)); d=np.clip(d/1.6,0,1)[...,None]*.72
    c=(c*(1-d)+np.array([52,86,48])*d)*(.35+.75*sh[...,None])
    q=hi/25; e=np.abs(q-np.round(q))*25/np.maximum(np.hypot(gx,gy),.03)/ (st/K); c=np.where((e<.55)[...,None],c*.72,c)
    return Image.fromarray(np.clip(c,0,255).astype('u1'))
COL={'mori':(60,110,255),'kikkawa':(255,160,30),'ankokuji':(190,120,255),'natsuka':(150,190,90),'chosokabe':(40,190,140),'ikeda':(235,60,50),'asano':(235,60,50),'yamauchi':(235,60,50),'arima':(235,60,50),'ieyasu':(210,20,20)}
def dots(d,c,r=3):
    for i,x,z in c:
        k=i.split('_')[0]; p=P(x,z); d.ellipse([p[0]-r,p[1]-r,p[0]+r,p[1]+r],fill=COL[k],outline=(20,20,20))
def line(d,pts,col,w=6,dash=0):
    p=[P(*q) for q in pts]; d.line(p,fill=(0,0,0),width=w+4,joint='curve'); d.line(p,fill=col,width=w,joint='curve')
def tx(d,x,z,s,size=22,col=(255,255,255),px=False):
    p=(x,z) if px else P(x,z); d.text(p,s,font=F(size),fill=col,stroke_width=4,stroke_fill=(15,15,15))
