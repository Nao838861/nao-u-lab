# python zen.py spec / nara <出力>   全員：肖像｜前（p210 の顔）｜後 を一人ずつの解いた光で
import json,sys,os;sys.dont_write_bytecode=True
from PIL import Image,ImageDraw
I=['ieyasu','fukushima','ishida','honda','ii','kobayakawa','todo','gamo','shimazu','toyohisa','konishi','ukita','yoshiharu','wakisaka','ogawa','mori','kikkawa','kuroda']
G=[I[:9],I[9:]]
if sys.argv[1]=='spec':
    from light3 import spec;O=json.load(open('fit/fit.json'))
    for k,g in enumerate(G): json.dump([spec(i,O[i]['c1'])[0] for i in g],open(f'fit/x/zen{k}.json','w'))
else:
    o=sys.argv[2];w,h=360,418;S=Image.new('RGB',(w*3*3+16,(h+4)*6),(30,30,30))
    for k,g in enumerate(G):
        A=[Image.open(f'fit/zen_{r}_{k}.jpg') for r in('mae',o)]
        for j,i in enumerate(g):
            n=k*9+j;x=(n%3)*(w*3+8);y=(n//3)*(h+4);S.paste(Image.open(f'pc/{i}.jpg').convert('RGB').resize((w,h),Image.LANCZOS),(x,y))
            for m,a in enumerate(A): S.paste(a.crop(((j%3)*w,(j//3)*h,(j%3+1)*w,(j//3+1)*h)),(x+(m+1)*w,y))
            ImageDraw.Draw(S).text((x+4,y+4),i,fill=(80,255,220))
    S.save(f'fit/zennara_{o}.jpg',quality=90);H=(h+4)*2
    for q in range(3): S.crop((0,q*H,S.width,(q+1)*H)).resize((1820,round(H*1820/S.width))).save(f'fit/zennara_{o}_{q}.jpg',quality=90)
