import sys
from PIL import Image
o,idx=sys.argv[1],[int(v) for v in sys.argv[2].split(',')];F='D:/AI/Nao_u_BOT/GPT/.tmp/sekigahara-work/face/fit/';S=Image.open(F+o+'.jpg');Z=Image.new('RGB',(480*4,430*((len(idx)+1)//2)))
for r,i in enumerate(idx):
    x,y=(i%2)*1920,i//2*558
    a=S.crop((x,y+70,x+480,y+500));b=S.crop((x+960,y+70,x+1440,y+500));Z.paste(a,((r%2)*960,r//2*430));Z.paste(b,((r%2)*960+480,r//2*430))
Z.save(F+'z.jpg',quality=88)
