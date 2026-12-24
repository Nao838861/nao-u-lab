import json,sys,os
from PIL import Image,ImageDraw,ImageFont
F=ImageFont.truetype('C:/Windows/Fonts/meiryo.ttc',15)
def sheet(d,out,n0=0,n=12,cols=3,w=640):
    L=json.load(open(d+'/log.json',encoding='utf-8'))[n0:n0+n]; h=int(w*630/1120); H=h+24
    S=Image.new('RGB',(w*cols,H*((len(L)+cols-1)//cols)),(20,20,20)); D=ImageDraw.Draw(S)
    for i,r in enumerate(L):
        x,y=i%cols*w,i//cols*H; S.paste(Image.open(d+'/'+r['f']).resize((w,h),Image.LANCZOS),(x,y+24)); t=r['t']; s=round(t*3600)
        m=[k for k in ('peek','cine','closetalk') if k in r['b'].split()]
        D.text((x+6,y+2),f"{r['f'][:-4]}  {s//3600}:{s//60%60:02}:{s%60:02}  {r['s']}秒 高{r['h']:.0f}m 近{r['near']} {','.join(m)} {r['card'][:14]}",font=F,fill=(255,220,120))
    S.save(out,quality=80)
if __name__=='__main__':
    d=sys.argv[1]; n=len(json.load(open(d+'/log.json',encoding='utf-8'))); base=sys.argv[2]
    for k,i in enumerate(range(0,n,12)): sheet(d,f'{base}_{k+1}.jpg',i); print(f'{base}_{k+1}.jpg')
