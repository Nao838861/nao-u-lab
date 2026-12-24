# 目の縦断面（青：皮、赤：眼球、黒：睫毛など） python me_dan.py 出力
import sys; from me_kei import *
from PIL import Image,ImageDraw
def dan(sv,xs,out,PP=None):
    PP=P if PP is None else PP;K=16;W,HH=640,640;o=Image.new('RGB',(W*len(xs),HH),'white');D=ImageDraw.Draw(o);n0=V[:,5]<.5
    for i,x0 in enumerate(xs):
        T=PP[F];m=(T[...,0].min(1)<x0)&(T[...,0].max(1)>x0)&(abs(T[...,1].mean(1)-1545)<20)
        for t,ix in zip(T[m],F[m]):
            p=[]
            for a,b in((0,1),(1,2),(2,0)):
                s,e=t[a][0]-x0,t[b][0]-x0
                if s*e<0: q=t[a]+(t[b]-t[a])*(s/(s-e));p.append((i*W+(q[2]-60)*K,HH/2-(q[1]-1545)*K))
            c='red' if ey[ix[0]] else 'blue' if hd[ix[0]] else 'black'
            if len(p)==2: D.line(p,fill=c,width=3 if c!='black' else 1)
        D.text((i*W+10,10),f'x={x0}  z 60..100mm',fill='black')
    o.save(out)
if __name__=='__main__': dan(1,[20,26,30,34,38],sys.argv[1])
