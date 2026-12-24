# 4構図の一覧（版の番号・日時つき）
import subprocess,pathlib
from PIL import Image,ImageDraw,ImageFont
F=ImageFont.truetype('C:/Windows/Fonts/consolab.ttf',26);S=pathlib.Path('still')
def day(h): return subprocess.run(['git','-C','D:/AI/Nao_u_BOT','log','-1','--format=%ad','--date=format:%m-%d %H:%M',h],capture_output=True,text=True).stdout.strip()
for d in sorted(p for p in S.iterdir() if p.is_dir()):
    L=sorted(d.glob('*.jpg'));w,h=640,360;im=Image.new('RGB',(w*6,h*-(-len(L)//6)))
    for i,p in enumerate(L):
        n,k=p.stem.split('_');t=Image.open(p).resize((w,h));g=ImageDraw.Draw(t);s=f'{n}  {day(k)}';g.rectangle((0,0,g.textlength(s,font=F)+20,36),fill=(14,16,13));g.text((10,5),s,font=F,fill=(255,179,92));im.paste(t,(i%6*w,i//6*h))
    im.save(S/f'一覧_{d.name}.jpg',quality=88);print(d.name,len(L))
