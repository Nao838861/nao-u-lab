"""前編の画面構成。外部への素材送信なし。時間の単位は表示フレーム。"""
from pathlib import Path
import math, json, sys, os, functools, time, subprocess, concurrent.futures
from voice import ROOT,OUT
GPT=ROOT.parents[1]
sys.path.insert(0,str(GPT/'.tmp/rt1/lib'))
import av
from PIL import Image, ImageDraw, ImageFont, ImageColor
import numpy as np
V=GPT.parent/'Claude/video/rtype_mmc5'
IMG=V/'public/img'
B26=GPT/'game/rtype_mmc3/b26/capture/B26.mp4'
T=json.loads((OUT/'timing.json').read_text(encoding='utf8'))
W,H=1920,1080
A='#59f4d3'; RED='#ff7856'; Y='#ffd56b'; C='#f4f5ed'; D='#0a111d'; G='#29384a'; S='#a9bdce'; M='#16253a'; BLUE='#6dafff'; GREEN='#62f486'
def rgb(c):return ImageColor.getrgb(c)
def cap(x):return max(0,min(x,1))
def ease(x):return 1-(1-cap(x))**3
def box(x,y,w,h,c):
    if w>=1 and h>=1: pen.rectangle((int(x),int(y),int(x+w-1),int(y+h-1)),fill=c)
def line(x,y,u,v,c=G,w=2):pen.line((x,y,u,v),fill=c,width=w)
@functools.lru_cache(90)
def font(z,ascii):
    return ImageFont.truetype('C:/Windows/Fonts/'+('consolab.ttf' if ascii else 'NotoSansJP-Bold.otf'),z)
@functools.lru_cache(380)
def letters(s,z,c,mw):
    ascii=s.isascii()
    f=font(z,ascii)
    a,b,r,d=f.getbbox(s)
    im=Image.new('L',(max(1,r-a+6),max(1,d-b+6)))
    ImageDraw.Draw(im).text((3-a,3-b),s,font=f,fill=255)
    if im.width>mw:im=im.resize((int(mw),round(im.height*max(.78,mw/im.width))),Image.Resampling.LANCZOS)
    return im
def txt(x,y,s,z=40,c=C,mw=1700,anchor='l'):
    im=letters(str(s),z,c,mw)
    x=int(x-{'l':0,'m':im.width/2,'r':im.width}[anchor])
    canvas.paste(rgb(c),(x,int(y-im.height/2),x+im.width,int(y-im.height/2)+im.height),im)
def mid(x,y,s,z=40,c=C,mw=1580):txt(x,y,s,z,c,mw,'m')
def label(x,y,s,col=A,w=182):
    box(x,y,w,46,col);mid(x+w/2,y+22,s,27,D,w-16)
def stat(x,y,num,desc,col=A,w=690,z=112):
    txt(x,y,num,z,col,w);txt(x,y+z*.68+22,desc,34,C,w)
def rect(x,y,w,h,c=G,b=2):pen.rectangle((x,y,x+w-1,y+h-1),outline=c,width=b)
def dot(x,y,r,c):pen.ellipse((x-r,y-r,x+r,y+r),fill=c)
def arrow(x,y,u,v,c=A):
    line(x,y,u,v,c,5);ang=math.atan2(v-y,u-x)
    for t in [-.6,.6]:line(u,v,u-18*math.cos(ang+t),v-18*math.sin(ang+t),c,5)
@functools.lru_cache(60)
def still(name,w,h):
    p=Path(name)
    im=Image.open(p if p.is_absolute() else IMG/p).convert('RGB')
    return im.resize((w,h),Image.Resampling.NEAREST)
def put(name,x,y,w,h):canvas.paste(still(str(name),w,h),(x,y))
class Movie:
    def __init__(self,name):
        self.fp=av.open(str(B26 if name=='B26' else V/'public/video'/(name+'.mp4')))
        self.s=self.fp.streams.video[0];self.s.thread_count=1
        self.i=-1000;self.fps=float(self.s.average_rate)
    def frame(self,n):
        if n<self.i or n>self.i+65:
            self.fp.seek(int(n/self.fps/self.s.time_base),stream=self.s)
            self.it=self.fp.decode(self.s);self.i=-1
        while self.i<n:
            try:q=next(self.it)
            except StopIteration:break
            self.frame0=q;self.i=round(q.time*self.fps)
        return self.frame0
@functools.lru_cache(5)
def reader(name):return Movie(name)
def clip(name,x,y,w,h,t=0,rate=1,loop=None,crop=None,local=None):
    seconds=(F if local is None else local)/60*rate
    r=reader(name);sec=t+(seconds%loop if loop else seconds)
    fr=r.frame(max(0,min(r.s.frames-1,round(sec*r.fps))))
    if crop:
        im=fr.to_image().crop(crop).resize((w,h),Image.Resampling.NEAREST)
    else:
        im=fr.reformat(width=w,height=h,format='rgb24',interpolation='POINT' if name not in ['hw_full','hw_ring','hw_boss48'] else 'BILINEAR').to_image()
    canvas.paste(im,(x,y))
def paper():
    im=Image.new('RGB',(W,H),D);d=ImageDraw.Draw(im)
    for x in range(0,W,48):d.line((x,0,x,925),fill='#101c2b')
    for y in range(0,926,48):d.line((0,y,W,y),fill='#101c2b')
    for x in range(96,W,192):
        for y in range(144,920,192):d.rectangle((x-1,y-1,x+1,y+1),fill=G)
    d.rectangle((0,923,W,H),fill='#060c15')
    return im
GRID=paper()
chapters=[('open','ファミコンで R-TYPE'),('rules','背景を動かす時間'),('duel','レーザーと消える溝'),('trace','58回の書き込み'),('rings','回転リング'),('tail','ドブケラドプスの尻尾'),('bill','速さの代金'),('recall','もうひとつの実験')]
def header():
    j=max(j for j,(k,_) in enumerate(chapters) if T[k]['start']<=info['start'])
    label(68,35,'MMC5   /   01' if key!='hook' else 'MMC3   /   02',A if key!='hook' else RED,232)
    txt(330,55,chapters[j][1],35)
    txt(1850,56,f'R-TYPE     //     STAGE 01     +     {j:02d}',29,S,670,'r')
    box(68,103,1784,2,G)
    a=T[chapters[j][0]]['start'];b=T[chapters[j+1][0]]['start'] if j<7 else T['hook']['start']+T['hook']['n']
    box(68,102,1784*(info['start']+F-a)/(b-a),4,A if j<7 else RED)
def subs():
    if not lines:return
    if F<lines[I]['start']-3 or F>=lines[I]['end']+6:return
    parts=lines[I]['text'].split('|')
    for i,s in enumerate(parts):mid(960,998+(i-(len(parts)-1)/2)*63,s,48,C,1760)
def head(t,small=''):
    txt(86,170,t,54,C,1350)
    if small:txt(1836,173,small,28,S,470,'r')
def leftgame(name,source,start=0,rate=1,loop=None):
    clip(name,80,140,800,750,start,rate,loop)
    rect(80,140,800,750,G)
    label(80,140,source,C,350)
def milestone(a,b,c='',col=A):
    txt(970,325,a,46,C,850);txt(965,494,b,100,col,853)
    if c:txt(970,670,c,36,S,850)
def tiles(name,x,y,size):
    put(name,x,y,size,size)
    for a in range(9):
        t=a*size//8;line(x+t,y,x+t,y+size,'#162436',2);line(x,y+t,x+size,y+t,'#162436',2)
    rect(x,y,size,size,C)
def trace_data():
    before={};values={};sx=0;latch=0
    with (V/'rec/late_r/vid.txt').open() as fh:
        for l in fh:
            q=l.split()
            if len(q)<5:continue
            f=int(q[0])
            if f>2462:break
            if q[3] in ('NMI','IRQ'):continue
            a=int(q[3],16);v=int(q[4],16)
            if a==0x2005:
                if not latch:sx=v
                latch^=1
            if a==0x2006:latch^=1
            if 0x5c00<=a<0x5fc0:
                k=a-0x5c00
                if f==2462:values.setdefault(k,[before.get(k)]).append(v)
                before[k]=v
    assert [sum(len(v)-1 for v in values.values()),len(values),sum(v[0]!=v[-1] for v in values.values())]==[58,26,3]
    assert sx==235
    (OUT/'frame2462.json').write_text(json.dumps([dict(x=(k%32*8-sx)%256,y=k//32*8,values=a) for k,a in values.items()]),encoding='utf8')
@functools.lru_cache(1)
def marks():return json.loads((OUT/'frame2462.json').read_text())
@functools.lru_cache(70)
def trace_img(mode,w,h,upto=26):
    im=Image.open(V/'rec/late_r/png/02463.png').convert('RGB').crop((0,36,168,156)).resize((w,h),Image.Resampling.NEAREST)
    d=ImageDraw.Draw(im,'RGBA')
    for m in marks()[:upto]:
        x=m['x']*w/168;y=(m['y']-36)*h/120;s=w*8/168
        changed=m['values'][0]!=m['values'][-1]
        if mode==0 or mode==2 and not changed:continue
        c=rgb(RED if mode==2 else GREEN)
        d.rectangle((x,y,x+s-2,y+s-2),fill=(*c,115),outline=(*c,255),width=3)
    return im
def laser():
    if key=='duel':
        head('同じ操作。どちらの光を残す？','Mesen   /   配色の試作')
        for i in range(2):
            x=72+903*i
            clip('emu_laser',x,258,866,600,1,.5,crop=(i*512,88,(i+1)*512,443))
            rect(x,258,866,600,[G,A if I>=2 else G][i],4)
            label(x,240,['A   単色','B   水色の芯'][i],[C,A][i],252)
        if I>=2:label(1594,781,'採用',A,210)
    elif key in ('groove','colors'):
        head('光の通り道で、黒が消える' if key=='groove' else 'このマスに、あと何色入る？','Mesen   /   開発版から拡大')
        for i in range(2):
            y=226+i*340
            put('groove_'+['before','after'][i]+'.png',88,y,840,300)
            label(88,y,['通過前','通過中'][i],(C,A)[i],158)
            if key=='groove' and I>=1:rect(195,y+119,571,77,Y,5)
        if key=='groove':
            mid(1390,335,'床の溝',45,S)
            box(1120,416,550,64,'#010101');rect(1120,416,550,64,G)
            arrow(1395,505,1395,610,Y);box(1120,640,550,64,'#55565b')
            mid(1395,774,'黒  →  グレー' if I<2 else '通過後は黒に戻る',54,Y)
            if I==2:
                put('groove_before.png',88,566,840,300)
                rect(195,685,571,77,Y,5)
                label(88,566,'通過後',A,158)
        else:
            tiles('tile_after.png',1100,236,288)
            txt(1440,310,'8 × 8',64,A,360);txt(1440,414,'1タイル',39,C)
            for i,(s,c) in enumerate(zip(['灰','赤','青','水色'],['#686971','#f34b36','#2369fc','#79eeff'])):
                show=I>3 or (I==3 and L>=(0,102,151,242)[i])
                x=1040+192*i;box(x,602,177,111,c if show else M)
                mid(x+88,764,s if show else str(i+1),36)
            if I>=4:mid(1415,852,'黒の入る枠がない',38,Y)
    elif key in ('bank','switch'):
        head('同じ42番に、違う絵を仕込む' if key=='bank' else '番号を固定して、参照先だけを変える','拡張属性モード  /  模式図')
        on=key=='switch' and ((I==3 and L>92) or (I==4 and L<56))
        reveal=key=='switch' or I>=3
        for i in range(2):
            x=102+i*454
            if i and not reveal:continue
            hi=(i==int(on))
            label(x,257,['BANK A    /    42','BANK B    /    42'][i],A if hi else S,366)
            tiles(('tile_after' if i else 'tile_before')+'.png',x,334,368)
            mid(x+184,779,['床','床 ＋ レーザー'][i],38,A if hi else S)
        if key=='switch':
            box(1040,258,754,572,M)
            txt(1084,327,'ネームテーブル',35,S);txt(1736,325,'42',66,C,180,'r')
            line(1088,396,1740,396,G)
            txt(1084,470,'ExRAM',48,A);txt(1736,470,'BANK B' if on else 'BANK A',53,A,320,'r')
            put('groove_'+('after' if on else 'before')+'.png',1088,551,658,235)
            if I>=1:
                y=268 if I==1 else 404
                rect(1058,y,716,124,A if not on else Y,4)
                if I>=2:
                    x=556 if on else 102
                    mid(x+184,855,'選択中',33,A)
                    arrow(1003,480,946,480,A)
        else:
            if I<2:
                mid(570,514,'+',103,A)
                mid(1037,514,'=',103,A)
                tiles('tile_after.png',1220,334,368)
                label(1220,257,'事前に用意',Y,366)
                mid(1404,779,'光が通った床',38,Y)
                box(681,496,189,36,BLUE);box(681,508,189,11,C)
                mid(776,779,'光',38,BLUE)
            else:
                txt(1120,338,'タイル番号の例',36,S);txt(1110,499,'42',171,A)
                txt(1120,698,'同じ番号を使う' if reveal else '床を1枚選ぶ',45,C)
    elif key=='cycles':
        head('離れた1マスに書き込むコスト','6502   /   即値ロードと絶対アドレス書き込み')
        if I==0:
            for j in range(16):
                for n in range(4):
                    x=472+j*80;y=300+n*88
                    hit=(j,n) in [(1,3),(6,1),(10,2),(14,0)]
                    box(x,y,74,82,Y if hit else M)
            mid(1070,771,'離れた場所ごとに、アドレスを指定',44,Y)
        for i in range(2):
            y=300+i*263
            if i and I<3:continue
            if not i and I==0:continue
            txt(90,y+55,['VRAM','ExRAM'][i],56,C)
            for j,s in enumerate((['アドレス 上位','アドレス 下位','タイル番号'],['バンクと色'])[i]):
                if i==0 and I==1 and (j==2 or (j==1 and L<181)):continue
                x=448+363*j;box(x,y,350,116,A if i else BLUE)
                mid(x+175,y+56,s,36,D,330)
                mid(x+175,y+158,'$2006' if not i and j!=2 else '$2007' if not i else '$5C00 + offset',32,S)
            if I>=2:
                value=6*min(3,1+max(0,L-1)//36) if I==4 and i else (6 if i else 18)
                txt(1580,y+52,str(value),90,A if i else BLUE);txt(1700,y+65,'cycles',30,C)
        if I==4:
            for j in (1,2):
                if L>j*36:
                    x=448+363*j
                    box(x,563,350,116,A);mid(x+175,619,'バンクと色',36,D)
                    mid(x+175,721,str(j+1)+'マス目',31,S)
            mid(960,842,'同じ18サイクルで、3マス書ける',44,Y)
    elif key=='trace':
        n=min(2463,2290+int(F*.36))
        put(V/f'rec/late_r/png/{n:05}.png',80,140,800,750)
        label(80,140,'Mesen   /   13.75 Mbit',C,362)
        milestone('反射レーザー','1フレーム','ExRAM の書き込みを追跡')
        if n==2463:rect(80,252,525,375,Y,4)
    elif key in ('writes','delta'):
        yes=key=='delta'
        head('値が変わったマス' if yes else '書き込みのあったマス','Mesen   /   書き込みログ #2462')
        canvas.paste(trace_img(2 if yes else 1,924,660,26 if yes else min(26,1+F//4)),(86,237))
        for j,(n,st,c) in enumerate([('58','回の書き込み',C),('26','マスに書き込み',GREEN),('03' if yes else '??','マスの値が変化',RED)]):
            if not yes and ((I<1 and j!=1) or (I<2 and j==2)):continue
            y=339+j*200
            txt(1110,y,n,126,c);txt(1360,y+9,st,39,C,463)
            if j<2:line(1115,y+98,1800,y+98)
    elif key in ('compare','recall'):
        head('同じ1フレームを、もう一度。' if key=='recall' else '書いた場所と、変わった場所','Mesen   /   書き込みログ #2462')
        for i in range(2):
            x=84+i*898
            canvas.paste(trace_img(i+1,854,610),(x,269))
            label(x,231,['書き込み  26マス','最終値の変化  3マス'][i],(GREEN,RED)[i],402)
        if key=='compare' and I>=1:
            box(86,778,1748,102,D)
            txt(142,828,'直進の例',33,S)
            txt(410,828,'消す',35,RED)
            pos=(F//38)%3
            for j in range(12):
                box(534+70*j,803,63,50,RED if j==pos else A if j==pos+9 else G)
                if pos<j<pos+9:box(534+70*j,824,63,9,BLUE)
            txt(1415,828,'足す',35,A)
    elif key=='enough':
        clip('hw_full',0,0,W,H,53)
        box(0,763,W,170,D);mid(960,842,'それでも、間に合う。',83,A)

def intro():
    if key in ('open','montage'):
        if key=='open':start=45.5;at=0
        else:start=[54.1,11.4,75][I];at=0 if I==0 else lines[I]['start']
        clip('hw_full',0,0,W,H,start,local=F-at)
        label(68,56,'ファミコン実機   /   MMC5',A,409)
        if key=='montage':
            label(68,119,['01    反射レーザー','02    回転リング','03    ボスの尻尾'][I],C,335)
        if F>=lines[0]['start']-3:box(0,918,1920,162,'#060c15')
    elif key=='title':
        clip('hw_full',0,0,W,H,79)
        box(0,0,1056,H,D)
        for i in range(12):box(1056,90*i,24*(i%3),90,D)
        label(85,164,'FAMICOM    /    MMC5',A,434)
        txt(78,342,'ファミコンで',90,C);txt(70,533,'R-TYPE',246,C,937)
        box(87,675,843,7,A)
        txt(85,766,'第1面を動かす、3つの仕掛け',50,A,903)
        box(0,923,1920,157,'#060c15')
    elif key=='rules':
        leftgame('mesen','Mesen   /   13.75 Mbit',2.2)
        if I==0:milestone('ステージを形作る','背景  BG','壁・床・天井')
        elif I==1:milestone('動くものも','背景  BG','レーザー・回転リング・尻尾')
        else:milestone('1秒間に約60画面','いつ描く？','ファミコンの画面更新',Y)
    elif key=='vblank':
        head('次の画面が始まるまで','NTSC   /   時間配分の模式図')
        put(V/'rec/a/png/00345.png',95,234,672,630)
        p=(F%175)/175
        if p<.915:
            y=234+int(628*p/.915);box(95,y,672,3,A)
            if y<861:
                mask=Image.new('RGB',(672,861-y),D)
                canvas.paste(Image.blend(canvas.crop((95,y,767,861)),mask,.74),(95,y))
        txt(883,298,'1フレーム    約16.6 ms',44)
        box(890,413,826,90,BLUE);box(1716,413,78,90,Y)
        x=890+int(p*904);box(x,393,5,131,C)
        mid(1300,457,'画面表示など',33,D)
        if I>=1:
            line(1756,510,1756,610,Y,4);line(1756,610,1438,610,Y,4)
            txt(896,607,'VBlank',66,Y)
            if I==2:txt(893,766,'背景の更新 ＋ スプライト転送',41,C,920)
            if I>=3:txt(890,763,'約 1.3 ms',91,Y)
    elif key=='chip':
        leftgame('mesen','Mesen   /   13.75 Mbit',33)
        for x in range(1020,1760,54):
            for y in (276,627):box(x,y,25,47,S)
        box(982,320,817,307,'#192b39');rect(982,320,817,307,A,3);dot(1028,364,11,A)
        mid(1390,461,'MMC5',149,C);mid(1390,573,'EXRAM     /     1 KiB',28,A)
        if I>0:mid(1390,774,'背景の絵を高速に切り替える',41,C,890)
def scene(name,f):
    global canvas,pen,key,F,I,lines,info,L
    key=name;F=f;info=T[key];lines=info['lines']
    I=max([0]+[i for i,l in enumerate(lines) if F>=l['start']-3])
    L=max(0,F-lines[I]['start'])
    canvas=GRID.copy();pen=ImageDraw.Draw(canvas)
    header()
    if name in list(T)[:6]:intro()
    elif name in list(T)[6:17] or name=='recall':laser()
    elif name in list(T)[17:28]:ring()
    else:endgame()
    if key!='enough':subs()
    if F<8 or (key=='hook' and info['n']-F<65):
        a=F/8 if F<8 else (info['n']-F)/65
        if key in ('open','hook','title','recall','clear','rings','duel','tail','bill','enough'):canvas=Image.blend(Image.new('RGB',(W,H),'black'),canvas,cap(a))
    return canvas
def encode(k):
    t0=time.monotonic();out=OUT/(k+'.mp4');tmp=OUT/(k+'.part.mp4')
    static=k in ('groove','colors','bank','switch','cycles','delta','compare','recall','twosets','remove','writes','scan','swap')
    with av.open(str(tmp),'w') as mux:
        stream=mux.add_stream('libx264',rate=60)
        stream.width=W;stream.height=H;stream.pix_fmt='yuv420p'
        stream.thread_count=3
        stream.options={'preset':'veryfast','crf':'16','x264-params':'keyint=120:scenecut=0'}
        old=None
        for f in range(T[k]['n']):
            idx=f
            if k in ('period','tick','twelve','code','rom','answer','bill') and f>8:idx=f//3
            if static and f>8 and (k!='writes' or f>110):
                idx=(f//12,tuple((f>=l['start']-3,f>=l['end']+6) for l in T[k]['lines']))
            if old!=idx:
                frame=av.VideoFrame.from_image(scene(k,f)).reformat(format='yuv420p')
                old=idx
            frame.pts=f
            for p in stream.encode(frame):mux.mux(p)
        for p in stream.encode():mux.mux(p)
    tmp.replace(out)
    print(k,'%.1fs'%(time.monotonic()-t0),flush=True)
def preview(names,suffix):
    grid=Image.new('RGB',(1440,294*((len(names)+2)//3)))
    for i,k in enumerate(names):
        n=T[k]['n'];t=T[k]['lines'];f=t[min(len(t)-1,int(len(t)*.72))]['start']+24
        if k=='writes':f=n-123
        frame=scene(k,min(n-1,f))
        frame.save(OUT/(k+'.jpg'),quality=92)
        grid.paste(frame.resize((480,270)),(i%3*480,i//3*294))
        ImageDraw.Draw(grid).text((i%3*480,i//3*294+271),k,fill='white')
    grid.save(OUT/('grid'+suffix+'.jpg'),quality=95)
def main():
    trace_data()
    names=list(T)
    groups={'a':names[:17],'b':names[17:28],'c':names[28:]}
    keys=groups.get(sys.argv[2],sys.argv[2:] if sys.argv[2]!='all' else names)
    if sys.argv[1]=='preview':preview(keys,sys.argv[2])
    elif sys.argv[1]=='build':
        with concurrent.futures.ProcessPoolExecutor(int(os.environ.get('RT_JOBS','6'))) as pool:
            list(pool.map(encode,keys))

WAVES=json.loads((V/'src/ringswap.json').read_text())['waves']
def wheel(cx,cy,r,phase=0,mark=False,gap=False):
    pen.ellipse((cx-r,cy-r,cx+r,cy+r),outline=G,width=3)
    for i in range(20):
        a=(i+phase)*math.pi/10-math.pi/2
        x=cx+r*math.cos(a);y=cy+r*math.sin(a)
        if gap and i<3:
            dot(x,y,6,RED);continue
        col=Y if mark and i==0 else A
        dot(x,y,r*.144,col);dot(x,y,r*.119,D);dot(x,y,r*.085,col if mark and i==0 else G)
        dot(x,y,r*.036,D if mark and i==0 else C)
    if mark:arrow(cx+math.sin(phase*math.pi/10)*r*.54,cy-math.cos(phase*math.pi/10)*r*.54,cx+math.sin(phase*math.pi/10)*r*.806,cy-math.cos(phase*math.pi/10)*r*.806,Y)
def bankstrip(x,y,ids,k,t,c):
    txt(x,y,t,31,c)
    for i,a in enumerate(ids):
        u=x+i*191
        put(f'ring_step{a:02}.png',u,y+40,176,156)
        rect(u,y+40,176,156,c if a==k else G,6 if a==k else 2)
        mid(u+88,y+229,'コマ '+str(a),30,c if a==k else S)
def ring():
    if key=='rings':
        leftgame('hw_ring','実機   /   MMC5',8.1)
        milestone('02    /    回転リング','輪を回す','1つの円盤は 24 × 24 ドット')
    elif key=='sprite':
        leftgame('v004_sprite','Mesen   /   初期試作 v004',.3)
        milestone('初期のスプライト版','円盤が欠ける' if I else '試作映像','横一列の表示枚数に上限',RED)
    elif key=='scan':
        head('横一列に、何枚並べられる？','スプライト   /   模式図')
        count=min(3,I+1)
        for j in range(count):
            x=340+550*j;dot(x,477,184,S);dot(x,477,161,G);dot(x,477,109,D);dot(x,477,77,BLUE)
            for a in range(3):
                for b in range(3):
                    rect(x-183+a*122,294+b*122,122,122,C,2)
                n=j*3+a+1
                if n==9 and I>=3:
                    box(x+61,416,122,122,RED)
                mid(x+(a-1)*122,477,n,50,C)
        line(80,539,1800,539,Y,4)
        txt(105,785,['8ドット × 3枚','3枚 × 2個','3枚 × 3個','3枚 × 3個','自機や弾の分も必要'][I],48,C)
        txt(1802,783,str([3,6,9,9,9][I])+' / 8',105,RED if I>=2 else A,580,'r')
    elif key=='ringab':
        head('スプライトから、背景へ','開発段階の比較  /  異なるプレイ')
        for i in range(2):
            x=91+901*i
            if i==0:clip('v004_sprite',x,244,816,637,1,.7,crop=(0,80,1024,879))
            else:clip('hw_ring',x,244,816,637,10,.62)
            label(x,230,['初期試作   /   Mesen','背景版   /   実機'][i],C if not i else A,371)
    elif key=='period':
        head('どこまで回すと、同じ絵になる？','円盤の周期   /   模式図')
        p=ease((F-lines[3]['start']-10)/212)
        wheel(491,560,298,p,2<=I<=4 and (I!=4 or L<35),I==0)
        if I<2:milestone('まず切れ目をふさぐ','20か所','等間隔の円盤で考える')
        elif I<5:
            milestone('黄色の目印を追う','円盤 1個分','隣の円盤が、元の位置に来る',Y)
            arrow(1300,776,1300+max(10,p*368),776,Y)
        else:
            wheel(1377,560,298);mid(960,537,'=',116,Y);mid(489,556,'移動後',41);mid(1377,556,'移動前',41)
    elif key=='twelve':
        head('12コマで、円盤1個分','Mesen  /  各コマの切り出し')
        k=0 if I==0 else (min(11,L//13) if I==1 else ((F-lines[2]['start'])//7)%12)
        put(f'ring_step{k:02}.png',92,238,729,648)
        for a in range(12):
            x=928+(a%4)*222;y=247+(a//4)*217
            put(f'ring_step{a:02}.png',x,y,196,174)
            rect(x,y,196,174,A if a==k else G,5 if a==k else 2)
            label(x,y,f'{a:02}',A if a==k else S,61)
    elif key=='tick':
        head('リングだけ、3フレームに1コマ','速度を落とした模式表示')
        k=F//20%36
        put(f'ring_step{k//3:02}.png',92,238,729,648)
        txt(940,297,'画面の更新',37,S);txt(1778,297,'約 60 Hz',56,C,450,'r')
        for i in range(12):
            x=945+70*i
            box(x,393,62,88,A if k%12==i else G)
            mid(x+31,436,str(i+1),28,D if k%12==i else S)
        for i in range(4):
            x=945+210*i;hot=k//3%4==i
            box(x,497,202,94,Y if hot else M);mid(x+101,544,'コマ '+str((k//12)*4+i),34,D if hot else C)
        txt(940,679,'リングの絵',37,S);txt(1778,679,'約 20 コマ / 秒',50,Y,484,'r')
        if I==2:mid(1360,817,'バンクの切り替えは 1回',43,A,875)
    elif key=='twosets':
        head('一度に選べるのは、4通り','MMC5   /   CHRバンクの配置例')
        put('ring_step03.png',99,238,729,648)
        label(99,238,'コマ 3',A)
        bankstrip(957,274,[2,3,0,1],3,'表   /   現在の組',A)
        if I>=2:bankstrip(957,599,[6,3,4,5],3 if I>=4 else -1,'裏   /   次の組',Y)
        if I>=5:arrow(1236,534,1236,616,Y)
    elif key=='swap':
        head('見えている絵を変えず、裏へ移す','Mesen   /   3フレームの書き込み位置')
        n=min(3,max(0,I-1))
        if I==7:put('ring_step04.png',98,239,729,648)
        else:
            im=still('ring_swap_bg.png',768,720).copy()
            d=ImageDraw.Draw(im,'RGBA')
            for j,w in enumerate(WAVES):
                for x,y in w:
                    c=rgb(Y if j<n else A)
                    d.rectangle((x*3,y*3,x*3+22,y*3+22),fill=(*c,141),outline=(*c,245),width=2)
            canvas.paste(im.resize((730,684),Image.Resampling.NEAREST),(86,220))
        for j,w in enumerate(WAVES):
            y=302+j*119;co=Y if n>j else A
            txt(977,y,f'{j+1} F',38,S)
            box(1110,y-27,len(w)*7,55,co);txt(1612,y,f'{len(w)} マス',36,co,223)
        msg=['同じコマを2組に用意','表を参照','1回目','2回目','3回目','表も裏も コマ3','裏を新しい表に','コマ3  →  コマ4'][I]
        txt(976,682,msg,54,C,834)
        label(978,779,'表の組',A,232);label(1236,779,'裏の組',Y,232)
    elif key=='gap':
        leftgame('ov_ring','Mesen   /   書き込み位置',0,.22,3.48)
        wheel(1379,495,254,(F/112)%20,False,True)
        mid(1380,839,'切れ目は別に更新',45,RED)
    elif key=='ringplay':
        clip('hw_ring',362,124,1197,798,9.7)
        label(87,149,'実機  /  MMC5',A,233)
        if I<2:label(1601,149,['組を切り替え','切れ目を更新'][I],Y,246)

def endgame():
    if key=='tail':
        clip('hw_full',0,0,W,H,69.5)
        label(68,58,'ファミコン実機   /   MMC5',A,409)
        box(0,923,1920,157,'#060c15')
    elif key=='tailpose':
        head('1ドット刻みでうねる、19個の節','Mesen   /   ボス戦')
        step=F%157
        put(V/f'rec/a/png/{4400+step:05}.png',88,229,716,671)
        for j in range(6):
            x=889+j%3*316;y=245+(j//3)*268
            put(V/f'rec/a/png/{4400+26*j:05}.png',x,y,272,255)
            if step//26==j or (j==5 and step==156):rect(x,y,272,255,Y,5)
        box(888,823,910,8,G);box(888,823,910*(1+step)/157,8,Y)
        txt(888,865,'1周  約2.6秒',32,S)
        txt(1788,865,f'{1+step:03d} / 157',40,Y,360,'r')
    elif key=='tailwrite':
        leftgame('ov_boss','Mesen   /   試射モード',0,.25,2.3)
        label(78,837,'1/4速   /   繰り返し',C,350)
        txt(967,281,'動いたあとに残る仕事',55,C,830)
        for j,(c,st) in enumerate([(Y,'タイル番号を更新'),(GREEN,'ExRAM だけ更新')]):
            box(980,405+j*106,57,57,c);txt(1084,431+j*106,st,42,C,700)
        txt(972,721,['変わる場所を追う','消えた部分は下地を復元','計算を毎回やる？','次の形はもう決まっている'][I],46,Y,830)
    elif key=='code':
        head('絵と一緒に、書き込み手順も用意する','Mesen   /   転送の一例')
        if I<3:
            im=Image.open(V/'rec/boss3/png/04322.png').convert('RGB').crop((80,116,240,220)).resize((960,624),Image.Resampling.NEAREST)
            canvas.paste(im,(89,252))
            codes=['E4','E2','E0','DE','DA','DB']
            j=0 if I==0 else min(5,L//42) if I==1 else F//30%6
            for i,val in enumerate(codes):
                x=89+(150-80+i*8)*6;y=252+(184-116)*6
                rect(x,y,48,48,Y if i==j else A,5 if i==j else 2)
                if i==j:box(1117,344+i*76,670,63,Y)
                txt(1142,373+i*76,f' ${0x22F7+i:04X}     <-     ${val}',43,D if i==j else C)
            txt(1120,283,'書き込み先       タイル番号',31,S)
            label(89,252,'書き込みログ  #4321',C,337)
        else:
            k=min(156,L//7+1) if I==3 else min(156,round(156*ease(L/201)))
            for j in range(157):
                x=103+j%20*85;y=260+(j//20)*66
                box(x,y,76,54,A if j<=k else G)
                mid(x+38,y+27,f'{j+1:03}',24,D if j<=k else S)
            mid(960,849,'姿勢ごとに、次のコマへの専用手順',43,Y)
    elif key=='cost':
        leftgame('mesen','Mesen   /   13.75 Mbit',77)
        if I==0:milestone('変化を命令列にする','コンパイルド','スプライトの考え方を背景に応用')
        elif I==1:milestone('157通りの手順','どこに何を書くか','すべて前もって決めておく')
        else:milestone('尻尾のための PRG 領域','176 KiB','13.75 Mbit 版の割り当て',Y)
    elif key=='bill':
        head('絵の容量を一番使ったのは？','Mesen   /   13.75 Mbit')
        for j,(t,s) in enumerate([(80,'ボス'),(16,'回転リング'),(42,'レーザー')]):
            x=75+j*603
            if j==2:put(V/f'rec/late/png/{2685+F//3:05}.png',x,260,562,527)
            else:clip('mesen',x,260,562,527,t,.55)
            if I>0 and j<2:
                canvas.paste(Image.blend(canvas.crop((x,260,x+562,787)),Image.new('RGB',(562,527),D),.78),(x,260))
                line(x+157,424,x+414,630,RED,7);line(x+414,424,x+157,630,RED,7)
            mid(x+281,849,s,40,A if I and j==2 else C)
    elif key=='answer':
        head('対空レーザーと背景の組み合わせ','Mesen   /   13.75 Mbit')
        put(V/f'rec/late/png/{2669+F//4:05}.png',88,226,709,665)
        label(88,226,'1/4速   /   対空レーザー',C,375)
        txt(889,317,'CHR ROM     /     1,024 KiB',43,S)
        txt(875,478,'656 KiB' if I>=2 else '??? KiB',128,Y,900)
        bar=round(910*.640625*ease((F-lines[2]['start'])/72))
        box(895,596,910,98,G);box(895,596,bar,98,Y)
        for j in range(1,16):box(895+j*910/16,596,3,98,D)
        txt(893,781,'合成パターンの参照範囲',37,C)
        if I>=3:txt(1800,780,'64.1%',56,Y,240,'r')
    elif key=='rom':
        head('1面に使った ROM 容量','容量削減版   /   Mesen で確認')
        for j,(name,n,c) in enumerate([('PRG',736,BLUE),('CHR',1024,A)]):
            y=300+j*166
            txt(122,y+51,name,54,C)
            box(374,y,1024,100,G);box(374,y,n*ease((F-23-j*26)/58),100,c)
            txt(1785,y+53,f'{n:,} KiB',58,c,360,'r')
        if I>=1:txt(128,760,'1,760 KiB',83,C)
        if I>=2:txt(1794,755,'13.75 Mbit',128,Y,831,'r')
    elif key=='clear':
        clip('hw_full',0,0,W,H,100.48)
        label(68,56,'ファミコン実機   /   MMC5',A,409)
        if F>195:box(0,923,1920,157,'#060c15')
    elif key=='remove':
        head('もし、ExRAM がなかったら。','今回と次回の構成')
        for x,col,chip,vals in [(736,A,'MMC5',['あり','736 KiB','1,024 KiB','13.75 Mbit']),(1352,RED,'MMC3',['なし','512 KiB','256 KiB','6 Mbit'])]:
            if x>1000 and I==0:continue
            mid(x+108,274,chip,72,col)
            for i,v in enumerate(vals):
                y=414+i*126
                line(140,y+66,1770,y+66)
                if x==736:txt(165,y,['ExRAM','PRG ROM','CHR ROM','合計'][i],44,S)
                mid(x+108,y,v,55,col if i in (0,2) else C)
        if not I:mid(1460,530,'?',218,RED)
    elif key=='hook':
        clip('B26',706,0,1152,1080,10.3)
        box(0,0,706,H,D)
        label(68,120,'次回    /    後編',RED,300)
        txt(57,330,'MMC3',175,C,592);txt(68,488,'ExRAM なし。',57,C,602)
        txt(68,598,'CHR は 1/4。',57,RED,592)
        txt(70,819,'Mesen  /  B26',35,S)
        if F<147:box(0,923,1920,157,'#060c15')
    else:raise KeyError(key)
