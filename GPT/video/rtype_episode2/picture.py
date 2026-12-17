"""その2。台詞の時点を基準にカット、注目枠と実演を合わせる。"""
from episode import *
import film as p
from film import (av,Image,ImageDraw,np,functools,math,subprocess,concurrent,
    C,D,G,S,M,Y,A,RED,BLUE,GREEN,txt,mid,box,label,rect,line,arrow,put,still,cap,ease,head)
T=timeline()
END=sum(x['n'] for x in T.values())
O='#ff986c'
N=Image.Resampling.NEAREST
GAME25=BASE/'b26/capture'
PAIR=GAME.with_name('SameUpdate.mp4')
LASER=GAME25/'laser.mp4'
SRC='Mesen  /  MMC3   B36'
def at(i):return ls[i]['start']
def since(i):return F-at(i)
def image(im,x,y,w,h,area=None):
    p.canvas.paste(im.resize((int(w),int(h)),N,box=area),(int(x),int(y)))
def panel(name,time,x,y,w,h,crop=None):
    r=p.reader(str(name)[:-4])
    im=r.frame(max(0,min(round(time*r.fps),r.s.frames-1))).to_image()
    image(im,x,y,w,h,crop)
def game(t,x=80,y=151,w=800,h=750,r=1,tag=SRC,crop=None,off=0):
    panel(GAME,t+(F-off)*r/60,x,y,w,h,crop)
    if tag:label(x,y,tag,C,366)
def wide(t,tag=SRC,r=1,off=0):
    game(t,48,135,1824,767,r,tag,(16,132,496,334),off)
def title(t,sub=SRC):head(t,sub)
def stat(a,b,c,clr=A,x=971):
    txt(x,341,a,47,C,842)
    txt(x,519,b,101,clr,856)
    txt(x,705,c,38,S,841)
def meter(x,y,w,n,c,lit=0):
    for j in range(n):
        box(x+j*w/n,y,w/n-6,66,c if j<lit else G)
def overlay(x,y,w,h,c):
    color=tuple(bytes.fromhex(c[1:]))
    ImageDraw.Draw(p.canvas,'RGBA').rectangle((int(x),int(y),int(x+w-1),int(y+h-1)),(*color,83),outline=(*color,253),width=3)
def header():
    j=max(i for i,(k,_) in enumerate(CH) if T[k]['start']<=u['start'])
    label(68,35,'その2   /   MMC3',O,236)
    txt(330,56,CH[j][1],35)
    txt(1845,56,f'R-TYPE     //     STAGE 01     +     {j+1:02d}',29,S,670,'r')
    a=T[CH[j][0]]['start'];b=T[CH[j+1][0]]['start'] if j+1<len(CH) else END
    box(68,103,1784,2,G)
    box(68,102,1784*(u['start']+F-a)/(b-a),4,O)
def render(key,n):
    global k,F,u,ls,I,L
    k=key;F=n;u=T[k];ls=u['lines']
    I=max([i for i,l in enumerate(ls) if l['start']<=n]+[0]);L=since(I)
    p.canvas=p.GRID.copy();p.pen=ImageDraw.Draw(p.canvas)
    if k not in ['intro','kill','bye']:header()
    if k in list(T)[:6]:opening()
    else:
        import sections
        sections.page(k)
    p.F,p.lines,p.I=F,ls,I
    p.subs()
    return p.canvas
def encode(key):
    import time
    a=time.monotonic()
    tmp=WORK/(key+'.writing.mp4')
    with av.open(str(tmp),'w') as v:
        st=v.add_stream('libx264',rate=60)
        st.width=1920;st.height=1080;st.pix_fmt='yuv420p';st.thread_count=3
        st.options={'crf':'16','preset':'veryfast','x264-params':'keyint=120:scenecut=0'}
        step=1 if key in 'intro kill bye trial pass approach ring last fast'.split() else 2
        for i in range(T[key]['n']):
            if i%step==0:frame=av.VideoFrame.from_image(render(key,i)).reformat(format='yuv420p')
            frame.pts=i
            for a1 in st.encode(frame):v.mux(a1)
        for a1 in st.encode():v.mux(a1)
    tmp.replace(WORK/(key+'.mp4'))
    print(key,round(time.monotonic()-a,2),flush=True)
def build():
    keys=sys.argv[1:] or list(T)
    with concurrent.futures.ProcessPoolExecutor(int(os.getenv('RT_JOBS','5'))) as pool:
        list(pool.map(encode,keys))
@functools.lru_cache(1)
def log():
    prev={};now={}
    for row in (p.V/'rec/late_r/vid.txt').open():
        f,_,_,a,t=row.split()[:5]
        if int(f)>2462:break
        if '5C00'<=a<'6000':(now if int(f)==2462 else prev)[a]=t
    pos=[(int(a,16)%32*8+21,int(a,16)%1024//32*8,t!=prev.get(a)) for a,t in now.items()]
    assert len(pos)==26 and sum(q[2] for q in pos)==3
    return pos
def frozen(mode):
    im=still(str(p.V/'rec/late_r/png/02462.png'),256,240)
    image(im,85,222,1008,672,(4,50,172,162))
    for x,y,changed in log():
        if mode==0 or changed:overlay(85+(x-4)*6,222+(y-50)*6,48,48,GREEN if not mode else O)
    txt(1180,307,'書き込んだ場所',39,S)
    txt(1175,414,'26 マス',91,GREEN)
    line(1180,521,1789,521,G,3)
    txt(1180,622,'前のコマと違う場所',39,C)
    txt(1175,745,'3 マス' if mode else '？',108,O)
def opening():
    if k=='intro':
        if F<at(2):
            # 上下の壁を常に画面に残し、スローでは同一フレームの反射点も拡大。
            slow=F>=248
            t=51.68+(F-248)/240 if slow else 51.91+F/60
            r=p.reader(str(GAME)[:-4])
            im=r.frame(round(t*r.fps)).to_image()
            x=33 if slow else 420
            image(im,x,0,1080,918,(16,32,496,440))
            if slow:
                for j,(y,top) in enumerate([(66,46),(520,306)]):
                    image(im,1145,y,742,371,(201,top,449,top+124))
                    rect(1145,y,742,371,G,3)
                    label(1145,y-46,['上の壁   /   1/4速','下の壁   /   1/4速'][j],C,302)
                if F>=at(1)+72:label(1529,20,'MMC3   /   Mesen',O,358)
        else:
            box(0,0,1920,925,D)
            panel(GAME,36.8+since(2)/60*.72,793,0,1127,925,(16,45,496,439))
            label(65,54,'Mesen   /   MMC3',O,372)
            label(66,189,'その2',O,164)
            txt(62,341,'ファミコンで',76)
            txt(47,514,'R-TYPE',190,C,701)
            box(67,651,632,6,O)
            if I>=3:txt(63,746,'MMC3で動いてしまった',52,O,662)
    elif k=='green':
        title('壁で跳ね返る光を、背景に描く','その1   /   MMC5・反射レーザー')
        source=2347+round(F*.086) if F<at(2) else 2443+round(since(2)*19/(u["n"]-at(2)))
        for j in range(2):
            x=78+911*j
            panel(p.V/'public/video/ov_reflect.mp4',(source-2340)/60,x,228,846,651,(32,76,912,753)) if j else image(still(str(p.V/f'rec/late_r/png/{source:05}.png'),256,240),x,228,846,651,(8,19,228,188))
            label(x,228,['プレイ画面','緑   /   ExRAM 更新'][j],[C,GREEN][j],360)
    elif k=='freeze':
        title('書いた場所と、変わった場所','MMC5   /   ExRAM 記録  2462')
        frozen(I>=2)
    elif k=='shift':
        title('まっすぐ、ひとマス進むだけなら？','模式図   /   直線部分')
        for row in range(2):
            y=315+row*257
            txt(98,y+56,['移動前','移動後'][row],40)
            for j in range(12):
                x=312+125*j
                box(x,y,117,112,G)
                active=1<=j<=9 if not row else 2<=j<=10 and F>=at(1)
                if active:
                    box(x,y+38,117,36,'#125cce');box(x,y+51,117,11,'#b6efff')
                if row and I>=1 and (j==10 or j==1 and L>=76 or j==1 and I>1):
                    rect(x,y,117,112,A if j==10 else O,6)
                    mid(x+59,y+164,'足す' if j==10 else '消す',38,A if j==10 else O)
                elif row and j==1 and I==1 and L<76:
                    box(x,y+38,117,36,'#125cce');box(x,y+51,117,11,'#b6efff')
        arrow(896,504,1021,504,A)
        if I>=2:
            line(566,714,1552,714,S,3);mid(1059,771,'真ん中の8マスはそのまま',45,C)
    elif k=='fast':
        panel(p.V/'public/video/ov_reflect.mp4',1.96+F/60*.24,80,151,800,750)
        label(80,151,'MMC5   /   書き込み位置',GREEN,400)
        if I==0:stat('最初の見込み','両端だけ','変わったところに絞る',Y)
        else:stat('実際の MMC5版','全体を更新','これでも描画が間に合った',GREEN)
    elif k=='race':
        title('書くのが遅くても、書く数を減らせたら？','離れたマス   /   即値の例')
        txt(540,302,'同じ 18 サイクル',36,S)
        line(541,347,1477,347,G,3)
        for j in range(2):
            y=397+j*196;c=[BLUE,A][j]
            txt(101,y+58,['ネームテーブル','ExRAM'][j],43,c,368)
            for i in range(3):
                on=since(1)>[7,145][j]+i*19
                x=539+317*i
                box(x,y,305,110,c if on else M)
                mid(x+152,y+55,[['宛先 上位','宛先 下位','絵の番号'],['1マス目','2マス目','3マス目']][j][i],37,D if on else S)
            if since(1)>[48,182][j]:txt(1551,y+54,['1 マス','3 マス'][j],62,c)
        if I>=2:mid(960,821,'MMC3   /   ネームテーブルだけで間に合う？',46,O)

if __name__=='__main__':
    import picture
    picture.build()
