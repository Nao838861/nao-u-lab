# python fit/sheet.py <出力> id,id,…   肖像｜前｜後｜輪郭の重ね
import json,sys,subprocess,os
from PIL import Image,ImageDraw,ImageFont
F='D:/AI/Nao_u_BOT/GPT/.tmp/sekigahara-work/face/';out=sys.argv[1];ids=sys.argv[2].split(',');what=sys.argv[3] if len(sys.argv)>3 else 'ab'
O=json.load(open(F+'fit/fit.json'));M=json.load(open(F+'fit/marks.json'));W,H=480,558
for n,c in(('n1','c0'),('n2','c1')):
    if ('a' if n=='n1' else 'b') not in what: continue
    L=[dict(id=i,yaw=0,pitch=0,cam=O[i][c],la=O[i].get('la',-40),key=2.6,amb=1.7,ly=.45,gnd='#b89c80',o={}) for i in ids]
    json.dump(L,open(F+f'fit/{n}.json','w'));r=subprocess.run(['bash',F+'../kai/gpu.sh','node',F+'lab.mjs',F+n,F+f'fit/{n}_{out}.jpg',F+f'fit/{n}.json',str(len(ids)),str(W),str(H)],capture_output=True,text=True,encoding='utf-8');print(n,(r.stdout+r.stderr)[-400:])
A=Image.open(F+f'fit/n1_{out}.jpg');B=Image.open(F+f'fit/n2_{out}.jpg');ft=ImageFont.truetype('C:/Windows/Fonts/meiryo.ttc',22)
k=len(ids);per=2;S=Image.new('RGB',(W*4*per,H*((k+per-1)//per)))
for n,i in enumerate(ids):
    x0,y0=(n%per)*W*4,(n//per)*H;p=Image.open(F+f'pc/{i}.jpg').convert('RGB');S.paste(p,(x0,y0));S.paste(A.crop((n*W,0,n*W+W,H)),(x0+W,y0));S.paste(B.crop((n*W,0,n*W+W,H)),(x0+W*2,y0))
    q=Image.blend(p,Image.new('RGB',p.size,(20,20,20)),.35);d=ImageDraw.Draw(q);ln=lambda P,c,w:d.line([tuple(t) for t in P],fill=c,width=w,joint='curve')
    ln(O[i]['before']['pts'],(255,70,60),3);ln(O[i]['after']['pts'],(90,255,120),3);ln(M[i]['c'],(255,255,255),2);S.paste(q,(x0+W*3,y0))
    D=ImageDraw.Draw(S)
    for j,t in enumerate([i,'前','後','白=肖像 赤=前 緑=後']): D.text((x0+W*j+8,y0+4),t,font=ft,fill='white',stroke_width=2,stroke_fill='black')
S.save(F+f'fit/{out}.jpg',quality=90);S.resize((S.width//2,S.height//2)).save(F+f'fit/{out}_s.jpg',quality=88)
