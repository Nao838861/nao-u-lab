"""その1の画面構成。外部への素材送信なし。時間の単位は表示フレーム。"""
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
REF5=GPT/'game/rtype_mmc3/b26/capture/MMC5-B26.mp4'
T=json.loads((OUT/'timing.json').read_text(encoding='utf8'))
W,H=1920,1080
_keys=list(T)
sections={'intro':_keys[:_keys.index('bank')],
          'laser':_keys[_keys.index('bank'):_keys.index('rings')],
          'ring':_keys[_keys.index('rings'):_keys.index('tail')],
          'end':_keys[_keys.index('tail'):]}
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
        path=REF5 if name=='ref5' else V/'public/video'/(name+'.mp4')
        self.fp=av.open(str(path))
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
def reader(name,track=0):return Movie(name)
def clip(name,x,y,w,h,t=0,rate=1,loop=None,crop=None,local=None,track=0):
    seconds=(F if local is None else local)/60*rate
    r=reader(name,track);sec=t+(seconds%loop if loop else seconds)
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
chapters=[('open','ファミコンで R-TYPE　その1'),('vblank','背景を動かす時間'),('bank','ExRAM で描くレーザー'),('duel','レーザーと消える溝'),('rings','回転リング'),('tail','ドブケラドプスの尻尾'),('bill','時間とROM容量'),('saving','自機とフォース'),('recap','描画時間を買う')]
def header():
    j=max(j for j,(k,_) in enumerate(chapters) if T[k]['start']<=info['start'])
    label(68,35,'その1   /   MMC5',A,232)
    txt(330,55,chapters[j][1],35)
    txt(1850,56,f'R-TYPE     //     STAGE 01     +     {j:02d}',29,S,670,'r')
    box(68,103,1784,2,G)
    a=T[chapters[j][0]]['start'];b=T[chapters[j+1][0]]['start'] if j+1<len(chapters) else T['clear']['start']+T['clear']['n']
    box(68,102,1784*(info['start']+F-a)/(b-a),4,A)
def subs():
    if not lines:return
    if F<lines[I]['start']-3 or F>=lines[I]['end']+6:return
    parts=lines[I]['text'].split('|')
    for i,s in enumerate(parts):mid(960,981+(i-(len(parts)-1)/2)*54,s,44,C,1750)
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
@functools.lru_cache(4)
def floor_patch(style):
    # Mesen切り出しの (58,16) にある同じ8×8を、配色図とバンク図の両方で追う。
    normal=Image.open(IMG/'groove_before.png').convert('RGB')
    glow=Image.open(IMG/'groove_after.png').convert('RGB')
    if style=='single':
        base=np.array(normal)
        lit=np.array(glow).astype(int)
        base[(lit[:,:,2]-lit[:,:,0]>42) & (lit[:,:,2]>135) & (np.indices(lit.shape[:2])[0]>=19) & (np.indices(lit.shape[:2])[0]<=21)]=(21,95,218)
        return Image.fromarray(base)
    return glow if style=='core' else normal

def palette():
    head('黒い溝を残すか、光に芯を入れるか','同じ壁での配色比較   /   模式図')
    for i,sty in enumerate(['single','core']):
        x=91+i*901
        active=I==1 and i==0 or I>=2 and i==1
        col=(Y,A)[i]
        label(x,239,['赤と青    /    溝を残す','芯入り    /    光を強く'][i],col if active else S,390)
        floor=floor_patch(sty).crop((26,10,98,34)).resize((792,264),Image.Resampling.NEAREST)
        canvas.paste(floor,(x,309))
        if active:
            rect(x-4,305,800,272,col,4)
            if I==1:
                # 灰、黒、赤、青を読む順に枠を点灯。
                hi=[0,3,1,2][min(3,max(0,(L-22)//43))]
            elif I==2:hi=3
            else:hi=-1
        if I>=1:
            rect(x+352,375,88,88,col,3)
            if I>=2:
                line(x+396,463,x+396,588,col,3)
                line(x+396,588,x+697,588,col,3)
                arrow(x+697,588,x+697,610,col)
        # 色の順と位置を揃え、4枠目だけが替わることを強調する。
        for j,(name,c) in enumerate([('灰','#505050'),('赤','#da4231'),('青','#155fda'),('水色','#acf3ff') if i else ('黒','#000000')]):
            u=x+j*201
            box(u,612,189,100,c)
            highlight=(active and hi==j) or (j==3 and I>=2)
            rect(u,612,189,100,col if highlight else G,6 if highlight else 2)
            mid(u+94,758,name,38,col if j==3 else C)
    if I==0:mid(940,855,'8 × 8 ドット　 /　 1 タイル 4 色',41,Y)
    if I==1:mid(940,855,'灰・赤・青 ＋ 黒',41,Y)
    if I>=2:
        mid(940,855,'黒  →  水色      溝はグレーに',41,A)
        if I==3:label(1579,239,'採用',A,200)

def banks():
    # 横13マスの帯。42番の列だけを拡大し、光と同時にExRAM・参照線・出力を切り替える。
    head('タイル番号は固定。バンクだけを切り替える','MMC5   /   拡張属性モードの例')
    # ビームが対象マスに入る時点と抜ける時点を台詞に同期。
    if key=='bank':
        active=False
        front=rear=0
    else:
        if I==0:
            front=min(13,int(L/12));rear=0
        elif I==1:
            front=13;rear=min(13,int(L/8))
        else:
            front=min(13,int(L/15));rear=max(0,min(13,int((L-140)/15)))
        active=rear<=7<front
    chosen=1 if active else 0
    colors=(Y,A);col=colors[chosen]
    left=180;top=217;unit=120
    for j in range(13):
        img=floor_patch('core' if rear<=j<front else 'plain')
        sx=2+8*j
        part=img.crop((sx,12,sx+8,28)).resize((unit,unit*2),Image.Resampling.NEAREST)
        canvas.paste(part,(left+unit*j,top))
        line(left+unit*j,top,left+unit*j,top+unit*2,'#344052',1)
    # 中央の実タイルと、出力拡大図を同色の枠で結ぶ。
    target=left+7*unit
    rect(target,top+60,unit,unit,col,6)
    line(target+60,top+180,target+60,478,col,3)
    line(target+60,478,1588,478,col,3)
    arrow(1588,478,1588,532,col)
    txt(106,561,'ネームテーブル',36,S)
    txt(105,658,'42',109,C)
    label(256,645,'固定',C,123)
    txt(106,790,'ExRAM',45,S)
    label(318,766,'B' if active else 'A',col,91)
    # バンクは上下に置いて、切り替えの向きが判別できるようにする。
    for j,y in enumerate([585,787]):
        c=colors[j] if j==chosen else S
        x=756
        box(x,y-76,484,153,M)
        rect(x,y-76,484,153,c if j==chosen else G,4 if j==chosen else 2)
        txt(x+21,y-28,'BANK '+('B' if j else 'A')+'   /   42',35,c)
        txt(x+21,y+31,'壁 ＋ 光' if j else '壁',32,c)
        tiles('tile_after.png' if j else 'tile_before.png',x+348,y-60,120)
        if key=='bank' and I==2 and L>174 and j==1:
            rect(x-3,y-79,490,159,A,5)
        if j==chosen:
            line(412,789,580,789,c,4)
            line(580,789,580,y,c,4)
            arrow(580,y,750,y,c)
            line(1240,y,1313,y,c,4)
            line(1313,y,1313,691,c,4)
            if key!='bank' or I>=2:arrow(1313,691,1415,691,c)
            phase=(F%57)/57
            dot(425+phase*141,789,8,c)
    tiles('tile_after.png' if active else 'tile_before.png',1430,540,312)
    rect(1427,537,318,318,col,5)
    mid(1585,890,'表示中の1マス',28,col)
    if key=='bank' and I<=1:
        box(60,490,1320,415,D)
        tiles('tile_before.png',144,511,336)
        txt(574,587,'追跡する1マス',42,Y)
        txt(575,693,'8 × 8 ドット' if I==0 else 'ネームテーブル',49,C)
        if I==1:txt(570,806,'42 番で固定',60,Y)
        else:
            x=574+int(575*ease(L/110))
            box(574,795,x-574,5,Y)
            arrow(x,795,x+30,795,Y)

def laser():
    if key=='duel':
        head('壁と光を重ねたら、色が足りない' if I<2 else '水色の芯を入れると、何が変わる？','Mesen   /   対空レーザーの配色試作')
        for i in range(2):
            x=72+903*i
            clip('emu_laser',x,258,866,600,3.88,.415,crop=(i*512,88,(i+1)*512,443))
            rect(x,258,866,600,[G,A][i],4)
            label(x,240,['A   赤と青','B   水色の芯'][i],[C,A][i],252)
    elif key=='groove':
        head('黒い溝に注目' if F<138 else '光が通る一瞬だけ、黒い溝が消える','Mesen   /   開発版から拡大')
        step=(F%165)/165
        on=.32<step<.77
        put('groove_'+('after' if on else 'before')+'.png',176,232,1568,560)
        rect(176+14*58,232+16*14,112,112,Y,5)
        label(177,233,'通過中' if on else '通過前' if step<=.32 else '通過後',A if on else C)
        mid(960,853,'溝がグレーに' if on else '黒い溝',39,A if on else C)
    elif key=='colors':palette()
    elif key in ('bank','switch'):banks()
    elif key=='cycles':
        head('斜めの3マスに、レーザーを描く' if I<3 else '同じ時間に、3倍書ける','6502   /   離れたマスの転送例')
        # 反射レーザーの同じ三つのマスを追う。命令のアドレスと値は説明用。
        x0,y0=80,235
        im=still(str(V/'rec/late_r/png/02463.png'),256,240).crop((8,41,152,185))
        canvas.paste(im.resize((648,648),Image.Resampling.NEAREST),(x0,y0))
        label(x0,y0,'Mesen   /   反射レーザー',C,375)
        if I==0:
            n=min(3,max(0,(L-133)//39+1))
        elif I==1:
            n=int(L>=135)
        else:
            n=1+int(F>=lines[2]['start']+135)+int(F>=lines[2]['start']+187)
        color=Y if I==0 else BLUE if I==1 or I==2 and L<83 else A
        for j in range(3):
            # 85,88から斜めに並ぶ8ドットの区画。通し番号を右に振る。
            x=x0+round(77*4.5)+j*36;y=y0+round(47*4.5)+j*36
            col=color if j<n else S
            rect(x,y,37,37,col,4 if j<n else 2)
            if j<n:
                line(x+38,y+16,x0+545,y+16,col,2)
                box(x0+545,y-1,46,34,col)
                mid(x0+568,y+16,j+1,25,D)
        if I==0:
            txt(835,381,'斜めに1マス進むと、',47,C)
            for j in range(3):
                x=839+j*296;hot=j<n
                box(x,479,272,102,Y if hot else M)
                mid(x+136,530,['1マス目','2マス目','3マス目'][j],40,D if hot else S)
            if L>229:txt(835,703,'書き込み先は、飛び飛びになる',48,Y,965)
        else:
            for i,c in enumerate([BLUE,A]):
                if i and I<2:break
                y=265+287*i
                txt(805,y,'ネームテーブル  /  VRAM' if not i else 'ExRAM',40,c)
                txt(1794,y,'6命令 / マス' if not i else '2命令 / マス',30,S,315,'r')
                for j in range(3):
                    x=809+248*j
                    lit=(F>=lines[1]['start']+38+48*j) if not i else (F>=lines[2]['start']+83+52*j)
                    box(x,y+48,237,65,c if lit else G)
                    desc=['アドレス上位','アドレス下位','タイル番号'][j] if not i else f'{j+1} マス目'
                    mid(x+118,y+80,desc,30,D if lit else S)
                    mid(x+118,y+149,'LDA #$'+(['20','40','2A'][j] if not i else '03'),30,C)
                    mid(x+118,y+189,'STA $'+(['2006','2006','2007'] if not i else ['5C40','5C61','5C82'])[j],30,C)
                    if lit:box(x,y+219,237,4,c)
                if lit:mid(1690,y+122,'1 マス' if i==0 else '3 マス',55,c)
            if I==1:mid(1310,687,'書き込み先を指定してから、絵を選ぶ',40,S,1000)
            if I>=2:mid(1310,850,'同じ 18 サイクルで、1 マスと 3 マス' if n==3 else '同じ 18 サイクルで比べると？',43,Y,1022)
    elif key=='result':
        live=lines[4]['start']+36
        if F<live:
            slow=F>=lines[1]['start']
            speed='1/12速' if slow else '1/6速'
            head(['光の通り道を、マスごとに切り替える','下のレーザーを追う','壁に当たると、緑のマスも折り返す','光が去ると、壁の模様が戻る','光の通り道を、マスごとに切り替える'][I],'Mesen  /  ExRAM 書き込み  /  '+speed)
            # 元映像の表示2340と、書き込みオーバーレイの先頭が対応。
            f=2521+(F-lines[1]['start'])//12 if slow else 2438+F//6
            crop=(0,16,224,196)
            im=Image.open(V/f'rec/late_r/png/{f:05}.png').convert('RGB')
            canvas.paste(im.crop(crop).resize((838,674),Image.Resampling.NEAREST),(84,221))
            clip('ov_reflect',990,221,838,674,local=f-2340,crop=tuple(a*4 for a in crop))
            label(84,221,'反射レーザー',C,296)
            label(990,221,'緑   /   ExRAM 更新',GREEN,367)
            if slow and f>=2529:
                for x in [84,990]:
                    u=x+344;v=666
                    if f<=2546:
                        arrow(u-89,v+89,u-12,v+26,Y)
                    elif f<=2566:
                        rect(u-34,v-38,68,64,Y,3)
        else:
            clip('hw_full',0,0,W,H,53.33,local=F-live)
            label(68,56,'ファミコン実機   /   MMC5',A,409)
            box(0,923,1920,157,'#060c15')

def intro():
    if key=='open':
        from opening import plate
        plate(F,reader('hw_full'))
    elif key=='vblank':
        head('次の画面が始まるまで','NTSC   /   時間配分の模式図')
        put(V/'rec/reflect/png/00584.png',95,234,672,630)
        label(95,234,'Mesen   /   試射',C,278)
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
        line(1756,510,1756,610,Y,4);line(1756,610,1628,610,Y,4)
        txt(889,607,'VBLANK',70,Y)
        txt(1244,607,'約 1.3 ms',64,Y,378)
        if I:txt(893,766,'BG 更新 ＋ スプライト転送',41,C,920)
    elif key=='chip':
        clip('emu_laser',80,140,800,750,20.35,.43,crop=(512,40,1024,520))
        label(80,140,'Mesen   /   反射レーザー試射',C,418)
        for x in range(1020,1760,54):
            for y in (276,627):box(x,y,25,47,S)
        box(982,320,817,307,'#192b39');rect(982,320,817,307,A,3);dot(1028,364,11,A)
        mid(1390,461,'MMC5',149,C);mid(1390,573,'EXRAM     /     1 KB',28,A)
        if F>52:mid(1390,774,'拡張属性モード' if I==0 else '番号を変えずに、絵を選ぶ',43,C,890)
def scene(name,f):
    global canvas,pen,key,F,I,lines,info,L
    key=name;F=f;info=T[key];lines=info['lines']
    I=max([0]+[i for i,l in enumerate(lines) if F>=l['start']-3])
    L=max(0,F-lines[I]['start']) if lines else F
    canvas=GRID.copy();pen=ImageDraw.Draw(canvas)
    header()
    if name in sections['intro']:intro()
    elif name in sections['laser']:laser()
    elif name in sections['ring']:ring()
    else:endgame()
    subs()
    if F<8 or (key=='clear' and info['n']-F<65):
        a=F/8 if F<8 else (info['n']-1-F)/64
        if key in ('open','title','clear','rings','duel','tail','bill'):canvas=Image.blend(Image.new('RGB',(W,H),'black'),canvas,cap(a))
    return canvas
def encode(k):
    t0=time.monotonic();out=OUT/(k+'.mp4');tmp=OUT/(k+'.part.mp4')
    static=k in ('twosets','scan','force','core')
    with av.open(str(tmp),'w') as mux:
        stream=mux.add_stream('libx264',rate=60)
        stream.width=W;stream.height=H;stream.pix_fmt='yuv420p'
        stream.thread_count=3
        stream.options={'preset':'veryfast','crf':'16','x264-params':'keyint=120:scenecut=0'}
        old=None
        for f in range(T[k]['n']):
            idx=f
            if k in ('period','tick','twelve','swap','gap','code','rom','answer','bill','groove','colors','cycles') and f>8:idx=f//3
            if k=='result' and f<T[k]['lines'][4]['start'] and f>8:idx=f//3
            if static and f>8:
                idx=(f//4,tuple((f>=l['start']-3,f>=l['end']+6) for l in T[k]['lines']))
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
        n=T[k]['n'];t=T[k]['lines'];f=t[min(len(t)-1,int(len(t)*.72))]['start']+24 if t else n//2
        frame=scene(k,min(n-1,f))
        frame.save(OUT/(k+'.jpg'),quality=92)
        grid.paste(frame.resize((480,270)),(i%3*480,i//3*294))
        ImageDraw.Draw(grid).text((i%3*480,i//3*294+271),k,fill='white')
    grid.save(OUT/('grid'+suffix+'.jpg'),quality=95)
def main():
    names=list(T)
    groups={'a':sections['intro']+sections['laser'],'b':sections['ring'],'c':sections['end']}
    keys=groups.get(sys.argv[2],sys.argv[2:] if sys.argv[2]!='all' else names)
    if sys.argv[1]=='preview':preview(keys,sys.argv[2])
    elif sys.argv[1]=='build':
        with concurrent.futures.ProcessPoolExecutor(int(os.environ.get('RT_JOBS','6'))) as pool:
            list(pool.map(encode,keys))

DEMO=OUT/'demo'
# 専用ROMの全12姿勢で、円盤の中心軌道は横半径64、縦半径74ドット。
# 図の幅を固定し、上下の切り出し量で調整。描画と注釈を同じ座標系に置く。
RING_PAR=74/64
class RingView:
    def __init__(self,w,h,span,cx=126,cy=119):
        self.w,self.h=w,h
        self.sx=w/span
        self.sy=self.sx/RING_PAR
        self.left=cx-span/2
        self.top=cy-h/self.sy/2
        self.area=(self.left,self.top,self.left+span,self.top+h/self.sy)
    def xy(self,x,y):
        return round((x-self.left)*self.sx),round((y-self.top)*self.sy)
    def bounds(self,x,y,w,h):
        a,b=self.xy(x,y)
        u,v=self.xy(x+w,y+h)
        return a,b,u-a,v-b
    def outline(self,ox,oy,area,col,width=4):
        x,y,w,h=self.bounds(*area)
        rect(ox+x,oy+y,w,h,col,width)
    def picture(self,name):
        return cropdemo(name,self.w,self.h,self.area)

FULL=RingView(666,666,192)
MAP=RingView(600,600,176)
SMALL=RingView(138,121,192)
CLOSE=RingView(870,522,50,190,111)
DETAIL=RingView(432,432,24,190,111)
OPENING=RingView(900,414,100,122,52)
MARK=RingView(912,504,76,129,40)
THREE=RingView(810,495,85,104.5,57)
@functools.lru_cache(128)
def cropdemo(name,w,h,area):
    return still(str(DEMO/(name+'.png')),256,240).resize((w,h),Image.Resampling.NEAREST,box=area)
def display(k,x=92,y=229):
    name=f'pose{k:02}' if isinstance(k,int) else k
    canvas.paste(FULL.picture(name),(x,y))
    rect(x,y,FULL.w,FULL.h,G,2)
def framecard(x,y,k,hot=False,w=208,h=177,c=A,dim=False):
    im=RingView(w,h,192).picture(f'pose{k:02}')
    if dim:im=Image.blend(im,Image.new('RGB',(w,h),D),.80)
    canvas.paste(im,(x,y))
    rect(x,y,w,h,c if hot else G,5 if hot else 2)
    label(x,y,f'{k+1:02}',c if hot else G if dim else S,60)
    if dim:mid(x+30,y+22,f'{k+1:02}',26,S)
def reel(k,limit=False,ask=False):
    display(k)
    for a in range(12):
        x=877+(a%4)*239;y=233+(a//4)*222
        framecard(x,y,a,a==k or (ask and a==4),225,205,RED if a==4 and ask else A,limit and a>=4)
        if ask and a==4:mid(x+113,y+107,'?',100,RED)
    if limit:rect(869,225,958,221,A,3)
    label(92,229,f'表示中   {k+1:02}',A,198)
def phasebar(k,y):
    for a in range(12):
        x=187+a*130
        box(x,y,119,56,A if a==k else G if a<k else M)
        mid(x+59,y+28,f'{a+1:02}',34,D if a==k else C if a<k else S)
@functools.lru_cache(4)
def mapframe(n):
    waves=json.loads((DEMO/'waves.json').read_text())
    im=MAP.picture('pose03')
    im=Image.blend(im,Image.new('RGB',im.size,D),.66)
    d=ImageDraw.Draw(im,'RGBA')
    for j,wave in enumerate(waves):
        for x,y in wave:
            u,v,w,h=MAP.bounds(x,y,8,8)
            c=rgb(Y if j<n else A)
            d.rectangle((u+1,v+1,u+w-2,v+h-2),fill=(*c,172),outline=(*c,220),width=1)
    return im
@functools.lru_cache(1)
def cutwrites():return json.loads((DEMO/'cuts.json').read_text())
def ring():
    if key=='rings':
        # 同期比較の左側が MMC5。リングで対空が貫通する旧実機テイクは使わない。
        clip('ref5',80,190,800,649,11.65,.73,crop=(0,0,512,480))
        label(80,190,'Mesen   /   MMC5   反射レーザー',C,490)
        milestone('02    /    回転リング','なぜ BG？','円盤1個は 24 × 24 ドット')
    elif key=='sprite':
        clip('v004_sprite',80,190,800,649,.3)
        label(80,190,'Mesen   /   初期試作 v004',C,350)
        milestone('初期のスプライト版','円盤が欠ける' if I else '試作映像','横一列の表示枚数に上限',RED)
    elif key=='scan':
        head('横一列に、何枚並べられる？','専用ROMの円盤で図解')
        count=min(3,I+1)
        for j in range(count):
            x=340+550*j
            canvas.paste(cropdemo('pose00',423,366,(127,35,151,59)),(x-211,294))
            canvas.paste(Image.blend(canvas.crop((x-211,416,x+212,538)),Image.new('RGB',(423,122),D),.67),(x-211,416))
            for a in range(3):
                for b in range(3):
                    rect(x-211+a*141,294+b*122,141,122,C,2)
                n=j*3+a+1
                if n==9 and I>=2 and F>lines[2]['start']+32:
                    box(x+71,416,141,122,RED)
                mid(x+(a-1)*141,477,n,50,C)
        line(80,539,1800,539,Y,4)
        txt(105,785,['8ドット × 3枚','3枚 × 2個','3枚 × 3個','自機や弾の分も必要'][I],48,C)
        txt(1802,783,str([3,6,9,9,9][I])+' / 8',105,RED if I>=2 else A,580,'r')
    elif key=='ringab':
        head('円盤の外枠を背景に移す','開発段階の比較  /  異なるプレイ')
        clip('v004_sprite',91,244,816,637,1,.70,crop=(0,18,1024,942))
        clip('ref5',992,244,816,637,11.82,.64,crop=(0,9,512,471))
        label(91,230,'初期のスプライト版   /   Mesen',C,498)
        label(992,230,'外枠を BG に   /   Mesen',A,414)
    elif key=='core':
        head('円盤の外枠は BG、中身はスプライト','専用ROM   /   Mesen')
        name='intact' if F<51 else 'rim' if F<lines[1]['start']+60 else 'intact' if F<lines[2]['start']+85 else 'hit'
        display(name,83,225)
        FULL.outline(83,225,(178,99,24,24),Y)
        u,v=FULL.xy(202,111)
        arrow(83+u,225+v,875,225+v,Y)
        if I<3:
            canvas.paste(CLOSE.picture(name),(908,242))
            desc={'intact':'外枠 ＋ 中身','rim':'BG だけ','hit':'壊した後'}[name]
            label(908,242,desc,A if name=='intact' else Y,278)
            if I in (1,2):
                CLOSE.outline(908,242,(186,107,8,8),Y)
            mid(1343,835,{'rim':'外枠はそのまま残る','hit':'中身のスプライトだけ消える','intact':'中央の 8 × 8 ドットに注目'}[name],40,C)
        else:
            for j,n in enumerate(['intact','hit']):
                x=894+480*j
                canvas.paste(DETAIL.picture(n),(x,298))
                label(x,252,['壊す前','壊した後'][j],[A,Y][j],432)
                DETAIL.outline(x,298,(186,107,8,8),Y)
            mid(1350,812,'破壊による BG 書き換えは 0 マス',42,A)
    elif key=='period':
        head('どこまで回すと、同じ絵になる？','専用ROM   /   Mesen')
        k=min(12,max(0,(F-lines[3]['start']+2)//9))
        name='gap' if F<lines[1]['start']+74 else 'before' if I<2 else f'mark{k:02}' if F<lines[4]['start']+38 else 'after'
        display(name)
        if I<2:
            closed=name!='gap'
            FULL.outline(92,229,(72,OPENING.top,100,OPENING.h/OPENING.sy),A if closed else Y)
            txt(894,307,'切れ目をふさぐ' if closed else 'ここに、あと3個',49,A if closed else Y)
            canvas.paste(OPENING.picture(name),(895,385))
            label(895,385,'20 個' if closed else '17 個',A if closed else Y,142)
        elif I<5:
            txt(892,297,'青い印を追ってください' if name!='after' else '目印を消すと……',47)
            canvas.paste(MARK.picture(name),(895,351))
            if name!='after':
                x=895+MARK.xy(139-20*k/12,47)[0]
                arrow(x,863,x,801,Y)
        else:
            display('before',1162)
            label(92,229,'回転後',A);label(1162,229,'回転前',S)
            mid(960,492,'=',107,Y);mid(960,607,'差分 0 ドット',41,Y,362)
    elif key=='twelve':
        head('円盤1個分で、ひと周期','専用ROM   /   Mesen')
        k=min(11,L//28) if I==0 else (L//6)%12
        reel(k)
    elif key=='tick':
        # 句読点の間を使い、声が「MMC5」に移るところで上位2ビットを示す。
        limit=F>=lines[1]['start']+126
        heading='バンクを選ぶだけで、輪が動く' if I==0 else 'VRAM の書き換えは不要'
        if limit:heading='MMC5　/　2ビットで選べるのは4コマ'
        if I==2:heading='5コマ目は、どう出す？'
        head(heading,'MMC5   /   $5130 の上位バンク指定')
        k=min(3,max(0,(F-95)//95))
        reel(k,True,I==2)
        if limit:
            label(92,841,'2 bit    /    00     01     10     11',Y,666)
        else:
            label(92,841,f'バンク選択    {k:02b}    /    2 bit',C,453)
    elif key=='twosets':
        head('4コマ目を映す間に、次の組を準備','ダブルバッファ   /   再生順')
        current=min(3,F//24)
        display(current)
        label(92,229,f'表示中   {current+1:02}',A,198)
        for j in range(2):
            if j==1 and I==0 and L<65:break
            y=242+j*357;x=810+3*j*145;c=Y if j else A
            txt(x+159*j,y+14,'裏   /   次に使う組' if j else '表   /   いまの組',37,c)
            for a in range(4):
                k=a+3*j;hot=k==current and (not j or I>=3)
                u=x+145*a
                if j and not a and I<3:
                    box(u,y+58,138,161,M);mid(u+69,y+137,'?',61,S)
                else:
                    canvas.paste(SMALL.picture(f'pose{k:02}'),(u,y+58))
                    rect(u,y+58,138,121,c if hot else G,4 if hot else 2)
                    box(u,y+179,138,54,c if hot else G)
                    mid(u+69,y+206,f'{k+1:02}',37,D if hot else C)
            if j and I>=3:
                arrow(1314,487,1314,640,Y)
                txt(1424,507,'同じ絵',47,Y)
        if I==1:
            label(806,540,'組をまたぐとき',Y,383)
            mid(995,647,'ExRAM を',41,C,373)
            mid(995,711,'1マスずつ更新',41,Y,373)
            arrow(1201,551,1299,626,Y)
        if I==2:
            label(814,520,'違う絵が混ざると？',RED,398)
            arrow(1314,487,1314,640,RED)
            # 仮に裏の絵が別だった場合の比較。実機の映像と混同させない。
            demo=FULL.picture('pose03').copy()
            y=269+int(2*max(0,L-100))
            y=min(570,y)
            demo.paste(FULL.picture('pose06').crop((0,0,666,y-229)))
            canvas.paste(demo,(92,229))
            label(92,229,'仮に違う絵なら   /   模式図',RED,414)
            line(92,y,758,y,RED,4)
        if I==3:
            rect(1238,291,152,549,Y,3)
    elif key=='swap':
        # 左右を分離し、準備中は実画面の絵を動かさない。右だけ書き換えを表示。
        n=int(L>=240) if I==0 else min(2,1+L//191) if I==1 else 2 if I==2 else 3
        advance=I==3 and L>=142
        k=4 if advance else (4+L//6)%12 if I==4 else 3
        head('12コマがつながった！' if I==4 else '準備完了。5コマ目へ！' if advance else '4コマ目のまま、裏へ切り替える','専用ROM   /   Mesen')
        if I==4:
            reel(k)
        else:
            canvas.paste(MAP.picture(f'pose{k:02}'),(135,221))
            label(135,221,f'実際の表示   {k+1:02}',A,270)
            if advance:
                canvas.paste(MAP.picture('pose04'),(1185,221))
                label(1185,221,'裏から表示   05',Y,270)
                arrow(1140,529,780,529,Y)
                mid(960,447,'バンク切替',47,Y)
            else:
                canvas.paste(mapframe(n),(1185,221))
                label(1185,221,'ExRAM の参照先',C,280)
                mid(960,344,'裏への切り替え',36,S)
                for j in range(3):
                    x=795+115*j
                    box(x,407,102,88,Y if j<n else M)
                    mid(x+51,451,str(j+1)+' F',35,D if j<n else S)
                mid(960,564,['準備開始','1 / 3','2 / 3','準備完了'][n],43,Y if n==3 else C)
                label(797,663,'表',A,147);label(977,663,'裏',Y,147)
                if I==2:
                    # 同じ位置を両側で強調し、参照先が違う境界でも絵がつながることを示す。
                    for x in [135,1185]:
                        MAP.outline(x,221,(48,134,40,36),C)
                    rect(135,221,600,600,A,4)
                    label(135,764,'絵の変化   0 ドット',A,341)
            phasebar(k,847)
    elif key=='gap':
        cut_at=lines[2]['start']+183
        # くり抜く場所をずらすところを先に見せてから、開始時と横に並べる。
        k=min(12,max(0,(F-lines[4]['start'])//16))
        compare=I==5 or (I==6 and L<179)
        if I==6 and not compare:k=min(72,12+(L-179)//3)
        title=('このままだと、入れない。' if I==0 else 'ふさいだ切れ目は、どうする？' if I==1 else
               '輪を描いて、3個分だけくり抜く' if I<4 else '輪は元通り。穴はひとつ先へ。' if compare else '12コマの輪 ＋ 動く切れ目')
        head(title,'専用ROM   /   Mesen')
        phase=(F//3)%12 if I==0 else k%12
        display('cut00' if compare else phase,117,223)
        label(117,223,'開始時' if compare else '閉じた輪   /   20個',A,310)
        if F<cut_at:
            if I==0:
                txt(982,419,'どこから入る？',76,C)
                arrow(976,555,682,555,RED)
            else:
                for x,y in [(83,64),(100,51),(119,45)]:
                    u,v=FULL.xy(x,y)
                    u+=117;v+=223
                    pen.ellipse((u-34,v-34,u+34,v+34),outline=Y,width=5)
                txt(1013,315,'この3個を……',49,Y)
                canvas.paste(THREE.picture('pose00'),(1000,377))
        else:
            display(f'cut{k:02}',1137,223)
            label(1137,223,f'{k} コマ後' if compare else '切れ目あり   /   17個',Y,339)
            if I in (3,4) or (I==2 and L>206):
                for idx,val in cutwrites()[k]:
                    FULL.outline(1137,223,(8*(idx%32),8*(idx//32),8,8),Y)
                label(1191,831,'黄色   /   切れ目用の書き込みだけ',Y,554)
            if compare:
                mid(960,445,f'+ {k:02}',68,C)
                mid(960,513,'コマ',35,S)
                if k==12:
                    # 開口部の両端で、復帰した円盤と消えた円盤を同位置で比較。
                    for off in [117,1137]:
                        for u,v,col in [(71,82,Y),(119,45,A)]:
                            x,y=FULL.xy(u,v)
                            x+=off;y+=223
                            pen.ellipse((x-35,y-35,x+35,y+35),outline=col,width=5)
                    label(159,823,'円盤の位置は同じ',A,455)
                    label(1181,823,'切れ目は円盤1個分、先へ',Y,532)
            else:
                if I==4:
                    mid(960,385,'切れ目を移動',36,S,333)
                    mid(960,467,f'{k:02} / 12',61,Y,330)
                    for j in range(12):box(822+23*j,525,18,12,Y if j<k else G)
                elif I==6:
                    mid(960,459,'17 個',64,A)
                else:mid(960,459,'− 3',72,Y)
            arrow(825,583,1095,583,Y)
    elif key=='ringplay':
        clip('hw_full',251,124,1418,798,10.38)
        label(52,149,'実機  /  MMC5',A,233)
        if I==0:label(1601,149,'円盤 17個',Y,246)

# 同じタイル番号を保ったまま、対空レーザーのバンクだけが変わる。
# CHRの先頭の組から、光の芯と赤青の違いが読み取れるものを選ぶ。
WALLS=(26,143,27)
BEAMS=(5,6,14,23,13,17,18,4,11,15,16,8,24,19,36,9,
       2,7,20,29,22,21,37,30,33,35,28,31,26,27,3,39)
@functools.lru_cache(1)
def laser_tiles():
    rom=(GPT/'game/rtype_mmc3/baseline/R-Type-MMC5-PRG736-13p75Mbit.nes').read_bytes()
    assert rom[:6]==b'NES\x1a\x2e\x80'
    data=np.frombuffer(rom,np.uint8,offset=16+736*1024)
    planes=np.unpackbits(data).reshape(256,256,2,8,8)
    colors=planes[:,:,0]+2*planes[:,:,1]
    # Mesenで収録した壁と対空レーザーのBGパレット。
    gray,black,red,blue,light=(79,79,79),(0,0,0),(181,49,32),(21,95,217),(181,235,242)
    bg=np.array([gray,black,red,blue],np.uint8)
    glow=np.array([gray,red,blue,light],np.uint8)
    return {(n,b):Image.fromarray((glow if b else bg)[colors[b,n]])
            for n in WALLS for b in (0,*BEAMS)}

@functools.lru_cache(380)
def enlarged(n,b,size):
    return laser_tiles()[n,b].resize((size,size),Image.Resampling.NEAREST)

def pattern_table():
    head('対空レーザーと背景の組み合わせ','容量削減版   /   CHR ROM から抜粋')
    if I==2:
        label(110,263,'壁   /   8×8',S,277)
        canvas.paste(enlarged(WALLS[0],0,272),(112,407))
        arrow(419,542,495,542)
        x,y=555,236
        # ひとつの壁から広がる32枚。最初だけ一枚ずつ見せる。
        count=min(32,1+min(L,60)//12+max(0,L-60)//5)
        for j,b in enumerate(BEAMS[:count]):
            canvas.paste(enlarged(WALLS[0],b,152),(x+j%8*160,y+j//8*161))
        mid(247,783,f'{count} 枚',56,A,300)
        return
    compact=I>=5
    size,gap,x,y=(56,5,218,376) if compact else (96,5,221,257)
    stride=size+gap
    group=stride*2+(20 if compact else 14)
    for g,n in enumerate(WALLS):
        elapsed=F-lines[3]['start']-g*46+37
        if g and elapsed<0:continue
        top=y+group*g
        cy=top+size+gap//2
        canvas.paste(enlarged(n,0,96),(80,cy-48))
        arrow(183,cy,207,cy)
        count=32 if g==0 else min(32,max(0,elapsed-7))
        for j,b in enumerate(BEAMS[:count]):
            canvas.paste(enlarged(n,b,size),(x+j%16*stride,top+j//16*stride))
    if compact:
        txt(79,276,'壁の柄  3 種類    ×    光のパターン  32 種類',38,C,1110)
        mid(637,846,'抜粋した合成タイル    /    96 枚',37,A)
        line(1231,239,1231,864,G,3)
        txt(1280,315,'全パターンの参照範囲',37,C,550)
        txt(1276,472,'656 KB',130,Y,555)
        w=530
        box(1283,594,w,74,G)
        box(1283,594,w*656/1024*ease((L-40)/86 if I==5 else 1),74,Y)
        for j in range(1,16):box(1283+j*w/16,594,3,74,D)
        txt(1280,722,'CHR 全体   /   1,024 KB',34,S,551)
        if I==6:txt(1280,830,'全体の 64.1 %',54,Y,548)

def endgame():
    if key=='tail':
        clip('hw_full',0,0,W,H,69.5)
        label(68,58,'ファミコン実機   /   MMC5',A,409)
        if I==2:label(68,116,'同じ形に戻るまで、何コマ？',C,504)
        box(0,923,1920,157,'#060c15')
    elif key=='tailpose':
        head('1ドット刻みでうねる、19個の節' if I<2 else '輪は12コマ。尻尾は157コマ。','Mesen   /   ボス戦')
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
        leftgame('ov_boss','Mesen   /   試射モード',0,2.28*60/info['n'])
        label(78,837,'スロー再生',C,350)
        if I==0:
            txt(967,281,'動いたあとに残る仕事',55,C,830)
            for j,(c,st) in enumerate([('#ff9e44','タイル番号を更新'),(GREEN,'ExRAM だけ更新')]):
                box(980,405+j*106,57,57,c);txt(1084,431+j*106,st,42,C,700)
            txt(972,721,'尻尾のオレンジに注目',43,Y,855)
        elif I<3:
            txt(958,249,'通り過ぎたら、元の絵を戻す' if I==1 else '毎回、違うマスを探す？',48,C,883)
            # 同じ場所を固定して、節が移動した後にも目印を残す。
            for j in range(2):
                x=959+477*j
                n=min(12,max(0,(F-lines[1]['start']-33)//9)) if j else 0
                if I==2:
                    start=((L//120)%3)*4
                    n=start+j
                pic=still(str(V/f'rec/boss3/png/{4322+n:05}.png'),256,240).crop((114,130,178,194))
                canvas.paste(pic.resize((384,384),Image.Resampling.NEAREST),(x,374))
                label(x,328,('通過後' if j else '通過中') if I==1 else ('次のコマ' if j else '今のコマ'),A if j else Y,384)
                if I==1:rect(x+168,506,96,96,A if j else Y,5)
                if I==2 and j:
                    prev=still(str(V/f'rec/boss3/png/{4321+n:05}.png'),256,240)
                    for yy in range(6,55,8):
                        for xx in range(4,55,8):
                            if pic.crop((xx,yy,xx+8,yy+8)).tobytes()!=prev.crop((114+xx,130+yy,122+xx,138+yy)).tobytes():
                                rect(x+6*xx,374+6*yy,48,48,Y,2)
            arrow(1358,567,1420,567,C)
            mid(1389,831,'同じ位置を拡大' if I==1 else '黄色枠  /  画素に差があるマス',34,S,865)
        else:
            txt(955,258,'同じ順番で、何度でも' if I==3 else '次の形は、もう決まっている',47,A,871)
            frame=(L//2)%157 if I==3 else 0
            if I==3:
                put(V/f'rec/boss3/png/{4322+frame:05}.png',1090,315,534,501)
                mid(1357,855,f'{frame+1:03}  /  157    （繰り返し）',37,Y)
                return
            for j in range(3):
                x=944+300*j
                pic=still(str(V/f'rec/boss3/png/{4322+j:05}.png'),256,240).crop((109,103,205,199))
                canvas.paste(pic.resize((288,288),Image.Resampling.NEAREST),(x,395))
                rect(x,395,288,288,A if j==min(2,L//72) else G,5)
                mid(x+144,746,f'{j+1} コマ目',37,C)
    elif key=='code':
        if I<4:
            second=I==3
            head(['絵と一緒に、プログラムも作っておく','ここに、この値を書く','1 → 2 コマ目の専用プログラム','2 → 3 コマ目は、別のプログラム'][I],'Mesen   /   書き込みの一部')
            # 収録の先頭姿勢をここでは1コマ目と呼ぶ。ログのNMIから表示まで2フレーム。
            n=4322+int(second)
            pic=still(str(V/f'rec/boss3/png/{n:05}.png'),256,240).crop((80,116,240,220))
            codes=['7B','79','FF','FD','F9','FA'] if second else ['E4','E2','E0','DE','DA','DB']
            j=0 if I==0 else min(5,L//46) if I==1 else min(5,L//23)
            if I:
                after=still(str(V/f'rec/boss3/png/{n+1:05}.png'),256,240).crop((80,116,240,220))
                if j==5 and L>=(265 if I==1 else 151):pic=after
                else:pic.paste(after.crop((70,68,78+8*j,76)),(70,68))
            canvas.paste(pic.resize((960,624),Image.Resampling.NEAREST),(89,252))
            active=A if second else Y
            for i,val in enumerate(codes):
                x=89+(150-80+i*8)*6;y=252+(184-116)*6
                rect(x,y,48,48,active if i==j else S,5 if i==j else 2)
                if i==j:box(1117,344+i*76,670,63,active)
                txt(1142,373+i*76,f' ${0x22F7+i:04X}     <-     ${val}',43,D if i==j else C)
            txt(1120,283,'書き込み先       タイル番号',31,S)
            label(89,252,f'書き込みログ  #{n-1}',active,337)
            if I>=2:mid(1444,851,'専用プログラム  02' if second else '専用プログラム  01',39,active)
        else:
            head('最後から最初に戻る手順も、1本','Mesen   /   157 通り')
            k=min(156,2+round(154*cap(L/(lines[4]['end']-lines[4]['start']-15))))
            put(V/f'rec/boss3/png/{4322+k:05}.png',86,242,672,630)
            label(86,242,f'姿勢  {k+1:03}  /  157',C,333)
            for j in range(157):
                x=844+j%16*62;y=248+(j//16)*54
                box(x,y,56,47,Y if j==k else A if j<k else G)
                mid(x+28,y+23,f'{j+1:03}',22,D if j<=k else S)
            mid(1340,847,f'プログラム  {k+1:03}     /     {k+1:03} → {(k+1)%157+1:03} コマ目',40,Y,974)
    elif key=='cost':
        leftgame('mesen','Mesen   /   容量削減版',77)
        if I==0:
            txt(970,325,'描画手順をコードにする',46,C,850)
            txt(966,494,'コンパイルドスプライト',73,A,866)
            txt(970,670,'その発想を背景の書き換えに応用',36,S,850)
        elif I==1:milestone('あらかじめ用意した157本','実行時は書くだけ','位置の計算も、差分の検索も不要')
        else:milestone('尻尾のための PRG 領域','176 KB','容量削減版の割り当て',Y)
    elif key=='bill':
        head('絵の容量を一番使ったのは？','Mesen   /   CHR ROM')
        for j,(t,s) in enumerate([(80,'ボス'),(16,'回転リング'),(42,'レーザー')]):
            x=75+j*603
            if j==2:put(V/f'rec/late/png/{2685+F//3:05}.png',x,260,562,527)
            elif j==1:clip('ref5',x,295,562,456,11.7,.51,crop=(0,0,512,480))
            else:clip('mesen',x,260,562,527,t,.55)
            if I>0 and j<2:
                canvas.paste(Image.blend(canvas.crop((x,260,x+562,787)),Image.new('RGB',(562,527),D),.78),(x,260))
                line(x+157,424,x+414,630,RED,7);line(x+414,424,x+157,630,RED,7)
            mid(x+281,849,s,40,A if I and j==2 else C)
    elif key=='answer':
        if I>=2:
            pattern_table()
            return
        head('対空レーザーと背景の組み合わせ','Mesen   /   容量削減版' if not I else 'バンク切り替えの例   /   再掲')
        if not I:
            put(V/f'rec/late/png/{2669+F//4:05}.png',88,226,709,665)
            label(88,226,'1/4速   /   対空レーザー',C,375)
            txt(925,396,'いちばん容量を使った絵',45,C)
            txt(918,552,'対空レーザー',105,A)
        else:
            for j,name in enumerate(['tile_before.png','tile_after.png']):
                x=410+653*j
                tiles(name,x,254,448)
                label(x,744,['壁   /   42','壁 ＋ 光   /   42'][j],S if j==0 else A,448)
            arrow(904,477,1013,477,C)
    elif key=='saving':
        head('背景に描くと、スプライトに余裕ができる','Mesen  /  MMC5')
        clip('emu_laser',91,244,816,637,20.4,.39,crop=(512,81,1024,481))
        clip('ref5',992,244,816,637,11.62,.46,crop=(0,9,512,471))
        label(91,230,'BG   /   反射レーザー',A,371)
        label(992,230,'BG   /   円盤の外枠',A,371)
        if I:
            box(92,805,1715,78,D)
            mid(949,843,'横一列8枚の制限にかかりにくくなり、ちらつきが減る',40,A)
    elif key=='force':
        head('装着したときだけ、一体で描く','Mesen   /   分離時と装着時を拡大')
        # 同じ向きのフォースを、両側とも同じ窓・整数倍率で切り出す。
        for j,idx in enumerate([4343,4412]):
            x=87+j*917
            if j and F<lines[1]['start']+25:break
            pic=still(str(OUT/f'force_test/{idx:05}.png'),256,240).crop((9,110,66,136))
            canvas.paste(pic.resize((798,364),Image.Resampling.NEAREST),(x,343))
            label(x,297,['分離中','MAXフォース装着'][j],A if j else S,299)
            if j:
                arrow(911,525,978,525,A)
                if L>156 or I==2:
                    rect(x+30,373,570,304,A,4)
                    mid(x+399,799,'合体専用グラフィック' if I==1 else 'スプライトを最大 2 枚節約',47,Y if I==2 else A)
            else:mid(x+399,799,'自機とフォースを別々に描画',42,S,772)
    elif key=='recap':
        head('限られた描画時間に収めるために','実機録画   /   スロー再生')
        for j,(start,caption) in enumerate([(53.68,'反射レーザー'),(11.88,'回転リング'),(69.5,'尻尾')]):
            x=84+590*j
            clip('hw_full',x,246,566,448,start,.45 if j==0 else .7,crop=(256,69,1024,677),track=j)
            label(x,246,caption,A if j<2 else Y,253)
        box(84,711,1156,91,M)
        mid(662,757,'動いた先の絵を用意',47,A)
        if I:
            box(1264,711,566,91,M)
            mid(1547,757,'書き換え手順も用意',44,Y,536)
    elif key=='rom':
        head('1面に使った ROM 容量','容量削減版   /   Mesen で確認')
        for j,(name,n,c) in enumerate([('PRG',736,BLUE),('CHR',1024,A)]):
            y=300+j*166
            txt(122,y+51,name,54,C)
            box(374,y,1024,100,G);box(374,y,n*ease((F-23-j*26)/58),100,c)
            txt(1785,y+53,f'{n:,} KB',58,c,360,'r')
        if I>=1:txt(128,760,'1,760 KB',83,C)
        if I>=2:
            arrow(737,755,901,755,S)
            txt(1794,755,'約 1.72 MB',116,Y,831,'r')
    elif key=='clear':
        # 反射レーザーと尻尾が同時に動く実機テイクを、撃破から精算までノーカットで。
        if F<1425:
            clip('hw_full',0,0,W,H,88.7)
            if F<670:
                alpha=cap((670-F)/22)
                mask=canvas.copy()
                label(68,56,'ファミコン実機   /   MMC5',A,409)
                box(0,923,W,157,'#060c15')
                canvas.paste(Image.blend(mask,canvas,alpha))
        # 撃破音を残し、尻尾のひと言から挨拶まで字幕帯を戻す。
        first,last=lines[-2]['start'],lines[-1]['end']
        if first-18<=F<last+19:
            opacity=cap(min(F-first+18,last+19-F)/12)
            band=canvas.crop((0,923,W,H))
            canvas.paste(Image.blend(band,GRID.crop((0,923,W,H)),opacity),(0,923))
        if F>=1350:
            live=canvas.copy()
            box(0,0,W,H,D)
            mid(960,329,'ファミコンで',66,C)
            mid(960,510,'R-TYPE',196,C)
            box(621,654,678,6,A)
            mid(960,751,'その1　 /　 MMC5',54,A)
            # スコアとタイトルの文字を二重にしない。
            ink=Image.new('RGB',(W,H),D)
            canvas.paste(Image.blend(live,ink,cap((F-1350)/37)) if F<1387 else Image.blend(ink,canvas,cap((F-1387)/37)))
    else:raise KeyError(key)
