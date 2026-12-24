import sys,json
from PIL import Image,ImageDraw
F='D:/AI/Nao_u_BOT/GPT/.tmp/sekigahara-work/face/';K=json.load(open(F+'fit/kabuto.json',encoding='utf-8'))['sakon'];ims=[Image.open(p).convert('RGB').resize((960,1116)) for p in (F+'kiroku/sakon/23_ke_kage/0_shozo.jpg',sys.argv[1])]
S=Image.new('RGB',(1920,620))
for i,m in enumerate(ims):
    d=ImageDraw.Draw(m)
    for n,c in(('庇下縁',(0,255,120)),('庇上縁',(255,220,0)),('吹返',(255,80,200)),('前立外形',(80,200,255)),('前立内形',(80,200,255))): d.line([(x*2,y*2) for x,y in K[n]],fill=c,width=2)
    S.paste(m.crop((0,0,960,620)),(i*960,0))
S.save(sys.argv[2],quality=92)
