# python fit/sheet2.py <名前> ids  … n1=前 n2=後 を肖像と同じカメラで描き、線を重ねる
import json,sys,subprocess
from PIL import Image,ImageDraw,ImageFont
F='D:/AI/Nao_u_BOT/GPT/.tmp/sekigahara-work/face/';name=sys.argv[1];ids=sys.argv[2].split(',');what=sys.argv[3] if len(sys.argv)>3 else 'ab';K=2;W,H=480*K,558*K
O=json.load(open(F+'fit/fit.json',encoding='utf-8'));G=json.load(open(F+'fit/guide.json'));ev={}
def run(a,**k): r=subprocess.run(a,capture_output=True,text=True,encoding='utf-8',**k);return (r.stdout+r.stderr)
for n,kj in(('n1','kiroku/kao/0_p210.js'),('n2','n2/site/js/kao.js')):
    print(run(['node',F+'fit/ev.mjs',F+kj,F+'fit/fit.json',','.join(ids),F+f'fit/{n}_{name}.json'])[-1500:]);ev[n]=json.load(open(F+f'fit/{n}_{name}.json',encoding='utf-8'))
    if ('a' if n=='n1' else 'b') in what:
        json.dump([dict(id=i,yaw=0,pitch=0,cam=O[i]['c1'],la=O[i].get('la',-40),key=2.6,amb=1.7,ly=.45,gnd='#b89c80',o={}) for i in ids],open(F+f'fit/{n}.json','w'));print(run(['bash',F+'../kai/gpu.sh','node',F+'lab.mjs',F+n,F+f'fit/{n}_{name}.jpg',F+f'fit/{n}.json',str(min(4,len(ids))),str(W),str(H)])[-300:])
ft=ImageFont.truetype('C:/Windows/Fonts/meiryo.ttc',30);A=Image.open(F+f'fit/n1_{name}.jpg');B=Image.open(F+f'fit/n2_{name}.jpg')
def draw(im,L,col,w=2):
    big=im.resize((W*2,H*2),Image.LANCZOS);d=ImageDraw.Draw(big);q=K*2
    for k,v in L.items():
        if k=='ti': d.ellipse([v[0][0]*q-7,v[0][1]*q-7,v[0][0]*q+7,v[0][1]*q+7],outline=col,width=w*2)
        elif k[0]=='i': d.ellipse([(v[0]-v[2])*q,(v[1]-v[2])*q,(v[0]+v[2])*q,(v[1]+v[2])*q],outline=col,width=w*2)
        else:
            P=[(x*q,y*q) for x,y in v]
            if k in('bL','bR'): P.append(P[0])
            d.line(P,fill=col,width=w*2,joint='curve')
    return big.resize((W,H),Image.LANCZOS)
def sheet(ids,out,per=1):
    S=Image.new('RGB',(W*4*per,H*((len(ids)+per-1)//per)));D=ImageDraw.Draw(S)
    for n,i in enumerate(ids):
        x0,y0=(n%per)*W*4,(n//per)*H;j=IDS.index(i);cell=lambda I:I.crop((j%4*W,j//4*H,j%4*W+W,j//4*H+H));p=Image.open(F+f'pc/{i}.jpg').convert('RGB').resize((W,H),Image.LANCZOS)
        for q,im in enumerate([draw(p,G[i],'white'),draw(draw(cell(A),G[i],'white',1),ev['n1'][i]['lines'],(255,70,60)),draw(draw(cell(B),G[i],'white',1),ev['n2'][i]['lines'],(80,255,120)),cell(B)]):
            S.paste(im,(x0+q*W,y0));D.text((x0+q*W+12,y0+6),[f'{i}　肖像＋線','前（p210）','後（p211）','後　線なし'][q],font=ft,fill='white',stroke_width=2,stroke_fill='black')
    S.save(F+out,quality=90)
IDS=ids;sheet(ids,f'fit/{name}.jpg',2);S=Image.open(F+f'fit/{name}.jpg');S.resize((S.width//4,S.height//4),Image.LANCZOS).save(F+f'fit/{name}_s.jpg',quality=90)
