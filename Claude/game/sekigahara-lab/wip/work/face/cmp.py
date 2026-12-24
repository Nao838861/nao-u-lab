# compare1.jpg / compare2.jpg： 肖像画｜前｜後
import sys
from PIL import Image,ImageDraw,ImageFont
A=sys.argv[1];N=dict(ishida='石田三成',sakon='島左近',gamo='蒲生郷舎',shimazu='島津義弘',toyohisa='島津豊久',konishi='小西行長',ukita='宇喜多秀家',otani='大谷吉継',yoshiharu='大谷吉治',wakisaka='脇坂安治',ogawa='小川祐忠',kobayakawa='小早川秀秋',mori='毛利秀元',kikkawa='吉川広家',ieyasu='徳川家康',fukushima='福島正則',ii='井伊直政',kuroda='黒田長政',todo='藤堂高虎',honda='本多忠勝')
W,H,T=400,500,34;f=ImageFont.truetype('C:/Windows/Fonts/meiryo.ttc',20)
def fit(p):
    i=Image.open(p).convert('RGB');s=max(W/i.width,H/i.height);i=i.resize((round(i.width*s+.5),round(i.height*s+.5)),Image.LANCZOS);x=(i.width-W)//2;return i.crop((x,0,x+W,H))
def sheet(o,ids,cols):
    r=-(-len(ids)//cols);M=Image.new('RGB',(cols*(W*3+16),T+r*(H+T)),(18,18,20));d=ImageDraw.Draw(M)
    for c in range(cols):
        for k,t in enumerate(('肖像画','前','後')): d.text((c*(W*3+16)+k*W+8,4),t,fill='#e8d9a8',font=f)
    for n,i in enumerate(ids):
        x=n%cols*(W*3+16);y=T+n//cols*(H+T);d.text((x+8,y+4),N[i],fill='white',font=f)
        import os
        b=f'gb2/{i}.jpg' if os.path.exists(f'gb2/{i}.jpg') else f'gb/{i}.jpg'
        for k,p in enumerate((f'pc/{i}.jpg',b,f'{A}/{i}.jpg')): M.paste(fit(p),(x+k*W,y+T))
    M.save(o,quality=88);print(o,M.size)
I=list(N);sheet('compare.jpg',I[:10],2);sheet('compare2.jpg',I[10:],2)
