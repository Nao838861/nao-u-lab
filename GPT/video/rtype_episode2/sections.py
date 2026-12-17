"""実際のROMの部品、録画、模式図を組み合わせた各章の描画。"""
from picture import *
import picture as q
def page(name):
    global k,F,I,L,u,ls
    k,F,I,L,u,ls=q.k,q.F,q.I,q.L,q.u,q.ls
    if k in list(T)[6:16]:wall()
    elif k in list(T)[16:27]:road()
    else:final()
@functools.lru_cache(1)
def parts():
    d=(GAME.parent/'B36-Blue.nes').read_bytes()
    a=np.unpackbits(np.frombuffer(d[-992:-368],np.uint8)).reshape(39,2,8,8)
    t=a[:,0]+a[:,1]*2
    assert np.where(~t.any(axis=(1,2)))[0].tolist()==[10]
    return t
GRAY='#505050';BLACK='#010101';AZ='#1664e3';RUST='#cc4229';ICE='#b0eaff';CREAM='#f7d8a5'
def swatch(x,y,a,w=124):
    for j,c in enumerate(a):
        box(x+j*w,y,w-9,72,c);rect(x+j*w,y,w-9,72,S,2)
def pixels(arr,pal,x,y,size,grid=False):
    im=Image.fromarray(np.array([p.rgb(c) for c in pal],np.uint8)[arr])
    image(im,x,y,size,size)
    if grid:
        for i in range(1,len(arr)):
            d=size*i//len(arr)
            line(x+d,y,x+d,y+size,M,2);line(x,y+d,x+size,y+d,M,2)
    rect(x,y,size,size,S,2)
def arc_sheet(y,n):
    for i,t in enumerate(parts()):
        x=98+(i%13)*133;b=y+133*(i//13)
        if i<n:pixels(t,[GRAY,BLACK,AZ,RUST],x,b,123)
        else:box(x,b,123,123,M)
def example(a):
    b=np.zeros((8,8),int)
    b[1+a:3+a,0:6-a]=1
    b[5+a%2,3:8]=1
    if a==1:b[2:,2]=1
    if a==2:b[:5,5:7]=1
    return b
def wall():
    if k=='rom':
        title('絵を入れるROMは、どれだけある？','CHR ROM  /  今回の2本')
        for j,(name,kb) in enumerate([('MMC5',1024),('MMC3',256)]):
            if j and I<1:break
            y=342+j*244
            txt(99,y+59,name,61,C)
            box(355,y,1136,120,G)
            box(355,y,1136*(kb/1024)*ease(since(j)/62),120,A if j==0 else O)
            txt(1813,y+58,f'{kb:,} KB',61,A if j==0 else O,297,'r')
        if I>=1:mid(960,811,'使える容量は  1 / 4',53,O)
        if I==2:
            rect(355,586,728,120,Y,5)
            mid(722,646,'対空レーザーの参照範囲',37,C)
    elif k=='many':
        title('壁の柄ごとに、違う光の絵を用意した','その1   /   MMC5版')
        level=sum(p.smooth((F-i)/60) for i in [16,103,185,272])
        view=p.contact_view(level,1536)
        p.canvas.paste(view,(192,224))
        if I==0:mid(960,851,'8×8ドットの合成タイル   /   4,418 パターン',45,A)
        else:
            box(180,560,1560,342,D)
            for j,(msg,kb) in enumerate([('前回の参照範囲',656),('今回のCHR全体',256)]):
                y=603+j*143
                txt(202,y+42,msg,37,C)
                box(551,y,844,86,G)
                box(551,y,844*kb/656*ease((since(1)-j*25)/75),86,[A,O][j])
                txt(1450,y+42,str(kb)+' KB',57,[A,O][j])
    elif k=='black':
        title('水色の芯と引き換えに、消したもの','その1   /   開発版を拡大')
        for j in range(2):
            x=83+887*j
            put('groove_'+['before','after'][j]+'.png',x,309,850,304)
            label(x,261,['通過前','レーザー通過中'][j],[C,A][j],308)
            if I>0:rect(x+round(850*54/112),306+84,139,99,Y,5)
            mid(x+425,739,['壁の黒い溝','グレーで埋める'][j],46,[C,A][j])
        if I==2:mid(960,854,'光の下には、何が残る？',41,Y)
    elif k=='walls':
        title('違う柄の壁が、同じ絵になる','8×8ドット   /   模式図')
        for j in range(3):
            x=203+j*545
            mid(x+211,278,'壁  '+'ABC'[j],38,C)
            a=example(j)
            clear=since(1)>j*21+33
            lit=since(3)>j*29+13
            if clear:a[:]=0
            if lit:a=parts()[25]
            pixels(a,[GRAY,BLACK,AZ,RUST],x,336,424,True)
        mid(960,845,['溝の位置はバラバラ','黒をグレーに置き換える','残ったのは、同じグレー','同じ光の絵を使い回せる'][I],46,A)
    elif k=='trial':
        title('では、撃ってみよう','Mesen   /   MMC3')
        game(27.14,87,231,1746,659,1,None,(16,140,496,321))
        label(87,231,'MMC3   /   対空レーザー',O,432)
    elif k=='tiles':
        title('赤と青の弧に、何枚の絵が必要？','B36-Blue   /   CHR 255')
        arc_sheet(269,min(39,1+F//9))
        if I==0:mid(960,785,'壁の柄を含まない、光だけの部品',41,S)
        else:
            mid(561,795,'39 枠',85,A)
            mid(914,795,'×   16 バイト',46,C)
            if I>=2:mid(1418,794,'624 バイト',77,Y)
    elif k=='glow':
        title('ひとつだけ、惜しいところ','Mesen   /   対空レーザー')
        for j in range(2):
            x=78+904*j
            panel(PAIR,30.55+F/60*.27,x,271,853,518,(j*1024+54,169,j*1024+481,428))
            label(x,225,['前回   /   MMC5','今回   /   MMC3'][j],[A,O][j],367)
            if I:mid(x+425,849,['真ん中に水色の芯','赤と青の単色'][j],41,[A,O][j])
    elif k in ('palette','choose'):
        title('光の下の黒と、隣の黒','パレットの共有   /   模式図')
        start=k=='palette' and I<2
        test=(k=='palette' and F>=at(3)+145) or (k=='choose' and I<2)
        colored=(start and I==1 and L>=153) or test
        pal=[GRAY,BLACK,AZ,RUST,ICE]
        a=np.block([[example(1),example(0)],[example(0),example(2)]])
        a[:8,:8]=0
        a[2:5,:8]=2
        if colored:a[3,:8]=4
        if test:a[a==1]=4
        x,y=126,248
        pixels(a,pal,x,y,608,True)
        line(x,y+304,x+608,y+304,S,4)
        line(x+304,y,x+304,y+608,S,4)
        if start:
            # 四つの独立した枠から、レーザーが通る左上の1枚に注目を移す。
            for j in range(4):
                if I==0 and L<j*38:continue
                active=I==0 or j==0
                rect(x+304*(j%2)+4,y+304*(j//2)+4,296,296,A if active else S,6 if active else 2)
        else:
            rect(x,y,608,608,O,7)
        if test:arrow(835,327,710,327,Y)
        txt(935,311,'MMC5    /    8 × 8' if start else 'MMC3    /    16 × 16',61,A if start else O)
        txt(935,425,'タイル1枚ごとにパレットを選べる' if start else 'タイル4枚でひとつのパレット',43,C,879)
        swatch(941,511,[GRAY,AZ,RUST,ICE if colored else BLACK],181)
        if colored:rect(1484,511,172,72,A if start else Y,5)
        if start:desc='左上の1枚だけ、黒を水色に' if I else '8 × 8 ドットで1枚'
        elif test:desc='黒を水色に替えると……'
        elif k=='palette':desc='縦2枚 × 横2枚でひと組'
        else:desc='黒を残す。芯は入れない。'
        txt(933,706,desc,44,Y,870)
        if test and (I==4 or k=='choose'):txt(935,803,'隣の溝まで光ってしまう',42,O)
    elif k=='approach':
        title('壁とレーザーで、ちょうど4色' if I<2 else '爪の先の白は、どこに入れる？','Mesen   /   MMC3   道中')
        # 上下の爪が見えた瞬間に止め、矢印を先端に合わせる。
        stop=at(1)+201
        panel(GAME,29.55+(38.12-29.55)*min(F/stop,1),80,232,828,656,(16,43,496,423))
        if F>=stop:
            label(409,547,'白い爪',Y,158)
            for j,(cx,cy) in enumerate([(646,482),(646,659)]):
                if F<stop+13*j:continue
                arrow(564,559+22*j,cx-28,cy,Y)
                p.pen.ellipse((cx-24,cy-24,cx+24,cy+24),outline=Y,width=5)
        # 壁と光で4枠が埋まってから、爪の白を枠の外に示す。
        for j,(c,name) in enumerate(zip([GRAY,BLACK,RUST,AZ],['グレー','黒','赤','青'])):
            xx=1031+192*j
            rect(xx,395,180,113,G,3)
            if F>=[9,58,135,166][j]:
                box(xx,395,180,113,c)
                rect(xx,395,180,113,S,3)
                mid(xx+90,554,name,35,C)
        for j,name in enumerate(['壁','レーザー']):
            if F>=[9,117][j]:
                x=1031+j*384
                mid(x+186,302,name,43)
                line(x,354,x+372,354,S,3)
        if I==2:
            box(1031,673,180,113,'#ffffff')
            mid(1121,729,'爪の白',39,D)
            rect(1031,673,180,113,Y,5)
            txt(1260,729,'どの色と替える？',49,Y,570)
        elif F>199:
            mid(1409,731,'4色すべて使用中',54,A)

@functools.lru_cache(2)
def claw(b):
    return Image.open(GAME25/f'b{b}-2423.png').convert('RGB')
def arc(right,x,y,w=816,h=648,area=(141,74,247,158),tag=True):
    image(claw(26 if right else 25),x,y,w,h,area)
    if tag:label(x,y,'改良版    B26' if right else '試作    B25',A if right else O,265)
def cell(b,x,y,size,grid=False):
    image(claw(b),x,y,size,size,(190,96,206,112))
    if grid:
        for i in range(1,16):
            off=i*size//16
            line(x+off,y,x+off,y+size,G,1);line(x,y+off,x+size,y+off,G,1)
    rect(x,y,size,size,O if b==25 else A,4)
def full_arc(b):
    arc(b,88,229,1744,659,(50,78,251,154))
def old_new(x,y):
    image(claw(25),x,y,896,672,(132,72,244,156))
    rect(x+(190-132)*8,y+24*8,128,128,Y,6)
    arrow(x+745,y+109,x+605,y+184,Y)
@functools.lru_cache(1)
def transfer_frames():
    return (json.loads((WORK/'cells.json').read_text()),
            Image.open(WORK/'frame2422.png').convert('RGB'),claw(26))

def transfer_view():
    cells,prev,now=transfer_frames()
    stage=I+(3 if k=='four' else 0)
    title(['レーザーの、どこを書き換えた？','このコマのレーザーは、37マス',
           '前のコマと同じ34マスは、そのまま','自機の前に、3マス描き足す',
           '光が去ったら、壁を1マス戻す','書き込んだのは、この4マス'][stage],
          '対空レーザー   /   1コマの変化')
    # 更新前と更新後の録画を同じ画角で切り替え、マスの位置を固定する。
    old=(stage==2 and (L<84 or 158<=L<223)) or (stage==3 and L<115) or (stage==4 and 48<=L<164) or (stage==5 and 4<=L<72)
    image(prev if old else now,78,232,1764,558,(46,88,242,150))
    label(78,232,'更新前' if old else '更新後',C if old else A,175)
    def coord(pos):
        x,y=pos
        return 78+9*(x-46),232+9*(y-88)
    if stage in [1,2]:
        for j,pos in enumerate(cells['same']+cells['add']):
            if stage==1 and L<2*j:continue
            x,y=coord(pos)
            if stage==1:overlay(x,y,72,72,GREEN)
            elif j<34:rect(x,y,72,72,C,3)
    if stage<3:
        mid(960,856,['前のコマと見比べます','緑の枠　 レーザーのある37マス','白い枠　 書き換えずに残す34マス'][stage],44,[S,GREEN,C][stage])
        return
    def mark(key,col,word):
        pts=cells[key]
        x,y=coord(pts[-1])
        for pt in pts:
            xx,yy=coord(pt)
            rect(xx,yy,72,72,D,7)
            rect(xx+2,yy+2,68,68,col,5)
        anchor=x+36
        target=anchor+(-145 if key=='add' else 145)
        line(anchor,y+72,anchor,763,col,4)
        line(anchor,763,target,805,col,4)
        mid(target,853,word,44,col)
    mark('add',A,'描く   3マス')
    if stage>=4:mark('erase',O,'戻す   1マス')
    if stage==5:
        mid(960,853,'合計   4マス',57,Y)
    elif not old and L>(115 if stage==3 else 164):
        # 小さな変化を見逃しても、マスの中身を前後で見比べられるようにする。
        key,col=('add',A) if stage==3 else ('erase',O)
        sx,sy=cells[key][0]
        w,h=(104,312) if stage==3 else (136,136)
        left=960-w-39
        top=522-h//2
        box(left-15,top-59,w*2+108,h+74,D)
        for j,frame in enumerate([prev,now]):
            xx=left+j*(w+78)
            image(frame,xx,top,w,h,(sx,sy,sx+8,sy+8*len(cells[key])))
            rect(xx,top,w,h,S if j==0 else col,3)
            mid(xx+w//2,top-31,['前','後'][j],30,C if j==0 else col)
        arrow(936,522,984,522,col)
def road():
    if k=='broken':
        title('白い爪の間を通る、右の輪に注目','Mesen  /  改良前の B25')
        if I<2:
            t=173/30-(at(2)-F)/60*.59
            panel(LASER,t,88,227,1744,662,(528,143,1008,325))
            label(88,227,'試作   /   スロー',O,314)
        else:
            full_arc(False)
            if L>22:rect(1210,441,350,290,Y,6)
    elif k=='edge':
        title('壁に当たっていないのに、輪が切れる','B25   /   更新 2423')
        old_new(86,224) if I>=2 else arc(False,86,224,896,672,(132,72,244,156))
        if I<2:
            txt(1072,343,'爪の先',44,S)
            arrow(1050,344,654,404,Y)
            txt(1072,621,'レーザーの通り道',44,C)
            arrow(1050,613,694,541,O)
            if I==1:txt(1072,767,'上下に隙間がある',50,O)
        else:
            cell(25,1120,257,528,True)
            mid(1384,852,'16 × 16 ドットを拡大',39,Y)
    elif k=='conflict':
        title('ひとかけらの爪が、通路の色まで決める','B25   /   同じ16×16ドット')
        cell(25,125,243,624,True)
        rect(125,243,624,117,Y,5)
        arrow(941,305,766,305,Y)
        txt(973,309,'上の3行だけが爪の先',46,Y)
        if I>=1:
            txt(973,427,'この区画の4色',34,C)
            swatch(977,490,[GRAY,BLACK,'#adadad',CREAM],167)
        if I>=2:
            txt(970,666,'赤も青もない',66,O)
            txt(974,788,'ここでは光を描けない',41,C)
            rect(125,711,624,156,O,6)
    elif k=='repair':
        title('境目の階調を減らして、光の色を確保する','B25 → B26   /   更新 2423')
        for j in range(2):
            x=132+j*904
            cell(25+j,x,313,448,True)
            label(x,243,['修正前','修正後'][j],[O,A][j],194)
            txt(x+486,404,['グレー','グレー'][j],33)
            txt(x+486,497,['黒','青'][j],33,[C,BLUE][j])
            txt(x+486,590,['明るい灰','赤'][j],33,[C,O][j])
            txt(x+486,683,'クリーム',33)
            for i,col in enumerate([[GRAY,BLACK,'#adadad',CREAM],[GRAY,AZ,RUST,CREAM]][j]):
                box(x+694,375+i*93,70,64,col);rect(x+694,375+i*93,70,64,S)
        arrow(915,551,1001,551,A)
        if I>=2:mid(960,846,'上下の境界用に、地形の絵を15枚追加',44,Y)
        else:mid(960,846,'同じ場所の16×16ドットを比較',38,S)
    elif k=='fixed':
        title('同じ瞬間、同じ場所で見比べる','Mesen   /   更新 2423')
        full_arc(I>=2)
        if 30<since(1)<at(2)-at(1):rect(1210,441,350,290,Y,5)
        if since(2)>48:label(1440,229,'輪がつながった',A,392)
    elif k=='pass':
        title('今度は、奥の壁から爪の先までつながる','Mesen  /  MMC3   B36')
        game(36.1,88,234,1744,651,1,None,(16,142,496,321))
        label(88,234,'B36   /   等速',A,415)
    elif k in ['delta','four']:
        transfer_view()
    elif k=='cost':
        title('転送リストは、どれだけ短くなった？','最高装備  /  更新 1627〜3707')
        for j,(name,n) in enumerate([('改良前   B25',53246),('改良後   B26',20319)]):
            y=332+204*j
            txt(120,y+49,name,39)
            box(434,y,924,101,G)
            box(434,y,924*n/53246*ease((F-45*j)/82),101,[O,A][j])
            txt(1421,y+51,f'{n:,} 件',61,[O,A][j])
        mid(960,744,'背景に戻す分も含めた、レーザー転送リストの合計',37,S)
        if I>=1:mid(960,835,'差分を探すのにも、CPU時間が必要',44,Y)
    elif k=='path':
        title('判定をまとめられる場所を探す','道中の対空レーザー   /   模式図')
        game(30.1,81,217,743,665,.59,None,(8,24,504,468))
        label(81,217,'Mesen   /   MMC3',C,324)
        for y in range(6):
            for x in range(7):
                a,b=1063+85*x,282+y*85
                box(a,b,80,80,G)
                if I==2 and x>=6 and y<3:box(a,b,80,80,CREAM)
                elif (x-3)**2+(y-2.5)**2<9 and (x-3)**2+(y-2.5)**2>3:
                    box(a,b,80,80,AZ if y<3 else RUST)
                if I!=1 and (F//6)%42==x+7*y:rect(a,b,80,80,Y,6)
        if I==1:rect(1054,273,608,522,A,7)
        mid(1351,845,['一つずつ判定','安全なら一括で生成','壁際では個別に判定'][I],44,A if I==1 else Y)
    elif k=='price':
        title('小さくなった絵。では、プログラムは？','B36   /   道中の対空レーザー')
        for j,t in enumerate(parts()):
            x=90+(j%13)*65;y=286+(j//13)*65
            pixels(t,[GRAY,BLACK,AZ,RUST],x,y,59)
        mid(507,589,'弧の絵   /   39枠',42,C)
        mid(507,724,'624 バイト',91,A)
        line(969,235,969,853,G,3)
        if I>=1:
            for j in range(8):
                x=1083+(j%4)*179;y=295+(j//4)*95
                box(x,y,165,80,M)
                mid(x+83,y+40,'PRG '+str(42+j),31,Y if F>at(1)+19*j else S)
            mid(1432,586,'専用コードと表の割り当て',42,C)
            mid(1432,724,'約 56 KB' if I>=2 else '？',91,Y)
            if I>=2:mid(1434,832,'57,254 バイト',33,S)

def reel(n,limited):
    p.display(n)
    label(92,229,'円盤の位置    '+str(n+1),O,273)
    for a in range(12):
        x=877+(a%4)*239;y=233+(a//4)*222
        p.framecard(x,y,a,a==n,225,205,O if not limited else A,limited and a>=4)
        if limited and a==4:mid(x+112,y+94,'?',80,Y)
    if limited:rect(869,225,958,221,A,4)
def ringview(t,off=0):
    game(t,77,171,901,741,.86,'Mesen   /   MMC3',off=off)
def boss_pause(b):
    times=[76.23,78.0]
    area=[(96,146,376,314),(117,169,397,337)]
    panel(GAME,times[b],91,253,976,587,area[b])
    rect(91,253,976,587,G,3)
    label(91,253,'尻尾と泡   /   拡大',C,357)
def totals():
    for j,(name,prg,chr_) in enumerate([('MMC5',736,1024),('MMC3',512,256)]):
        if I<j+1 and k=='total':continue
        y=365+212*j
        t=F-at(j+1) if k=='total' else 500
        txt(93,y+58,name,58)
        w=1028/1760
        box(350,y,1028,116,G)
        for left,number,col in [(0,prg,BLUE),(prg,chr_,A)]:
            ww=w*number*ease(t/68)
            box(350+w*left,y,ww-2,116,col)
            if t>48:mid(350+w*left+ww/2,y+57,f'{number:,}',45,D)
        if t>69:txt(1430,y+56,['約 1.72 MB','768 KB'][j],63,[A,O][j],424)
    for j,(s,c) in enumerate([('PRG   プログラム',BLUE),('CHR   絵',A)]):
        x=353+j*478;box(x,250,35,35,c);txt(x+58,267,s,33,S)
    if k=='wish' and I>=1:
        arrow(1132,623,1132,507,Y)
        mid(960,825,'今回の工夫を、MMC5版に持ち帰ったら？',49,Y)
    if k=='total' and I>=2:mid(960,803,'512 KB  ＋  256 KB  ＝  768 KB',48,O)
def final():
    if k=='ring':
        ringview(9.25)
        if I==0:stat('レーザーは','試行錯誤の連続','転送・配色・判定',O,1055)
        else:stat('ところが、回転リングは','むしろ簡単に','前回の5コマ目、覚えていますか？',A,1055)
    elif k=='bank':
        if I==0:
            title('ひとつ分の回転に、12コマ','その1の専用ROM   /   切り替えの模式図')
            reel((F//18)%12,False)
        elif I==1:
            title('背景の1マスに、どの絵を置く？','MMC5   /   拡張属性モード')
            p.display(3)
            # 同じ画面上のマスを順に選び、実際の8×8ドットを拡大する。
            j=min(2,max(0,(L-68)//77))
            px,py,w,h=p.FULL.bounds(112,40,8*(1+j),8)
            rect(92+px-3,229+py-3,w+6,h+6,Y,4)
            line(92+px+w+3,229+py+h//2,802,229+py+h//2,Y,3)
            arrow(802,229+py+h//2,866,375,Y)
            for a in range(3):
                if a>j:continue
                xx=897+291*a
                image(still(str(PRE/'demo/pose03.png'),256,240),xx,261,232,232,(112+8*a,40,120+8*a,48))
                rect(xx,261,232,232,Y if a==j else G,5)
            mid(1310,552,'8×8ドットごとに選択',37,C)
            if L>=153:
                mid(1310,657,'タイル番号 256通り   ×   ExRAM 64通り',36,S,920)
            if L>=218:mid(1310,793,'16,384 パターン',86,A)
        elif I==2:
            title('輪全体を一斉に切り替えると、4通り','MMC5   /   $5130 の上位バンク指定')
            reel(min(L//44,3),True)
        else:
            # 専用ROMで4コマ目を表示中に記録したExRAMの更新位置を順に重ねる。
            n=sum(L>=t for t in (77,156,235))
            advance=L>=370
            title('5コマ目へ切り替え' if advance else '4コマ目を映したまま、5コマ目を準備','その1の専用ROM   /   Mesen')
            p.canvas.paste(p.MAP.picture('pose04' if advance else 'pose03'),(105,237))
            label(105,237,'表示中   /   5コマ目' if advance else '表示中   /   4コマ目',A,343)
            p.canvas.paste(p.mapframe(n),(1204,237))
            label(1204,237,'黄色   /   ExRAM 更新',Y,356)
            mid(954,360,'書き換えに3フレーム',37,C,461)
            for j in range(3):
                x=754+139*j
                box(x,449,124,88,Y if j<n else M)
                mid(x+62,493,f'{j+1} F',40,D if j<n else S)
            mid(953,644,['準備開始','69 マス','137 マス','205 マス'][n],66,Y if n else S)
            if n:mid(953,735,'累計   /   この収録例',31,S)
    elif k=='fifth':
        if I<3:
            title('MMC3では、5コマ目もそのまま選べる' if I==2 else '今回は、4コマの制約がない','前回の12枚を使った模式図')
            n=(F//12)%12 if I==0 else min(3,L//28) if I==1 else 4
            reel(n,False)
        else:
            title('輪を回すには、バンクを切り替えるだけ','MMC3   /   回転部分の模式図')
            n=(4+since(3)//15)%12
            p.display(n)
            txt(902,301,'表示するコマ',40,S)
            for j in range(12):
                x=900+149*(j%6);y=369+118*(j//6)
                box(x,y,136,105,O if j==n else M)
                mid(x+68,y+52,f'{j+1:02}',45,D if j==n else C)
            if I>=4:
                line(900,653,1784,653,G,3)
                txt(903,759,'回転に伴うVRAM更新',41,C,550)
                txt(1784,757,'0 バイト',64,A,348,'r')
    elif k=='last':
        game(67.38,83,142,902,763,1,SRC,(14,21,508,439))
        if I:stat('ドブケラドプス','157通り','長い尻尾の動き',O,1066)
        else:stat('1面の最後に','もうひとつ','前回、手を焼いたもの',A,1066)
    elif k=='bubble':
        if not I:
            title('16×16の色の制約が、ボスにも','道中   /   B26')
            old_new(86,224)
            cell(26,1144,257,528,True)
            mid(1394,845,'爪の先と、通路',43,Y)
        else:
            title('今度は、どちらも動く','Mesen  /  MMC3   ボス戦')
            game(74.98,84,235,858,654,.265,None,(10,55,496,425),at(1))
            panel(GAME,74.98+since(1)*.265/60,987,235,844,654,(119,122,380,324))
            label(84,235,'ボス戦',C,158);label(987,235,'尻尾と泡   /   スロー',O,374)
    elif k=='red':
        title('泡の縁を、よく見ると……','Mesen  /  MMC3   ボス戦')
        if I==0:
            panel(GAME,77.86+F/60*.061,87,251,988,602,(140,124,445,310))
            txt(1150,350,'泡の中心をそろえる',41)
            for i in range(9):
                for j in range(3):p.dot(1167+74*i,480+74*j,5,S)
            x=1167+74*(8-(F//32)%9)
            p.pen.ellipse((x-53,500,x+53,606),outline=O,width=10);p.dot(x,553,7,C)
            txt(1150,743,'4ドット刻み',55,A)
            txt(1150,834,'位置の模式図',31,S)
        else:
            boss_pause(int(I==2))
            txt(1150,350,'尻尾の赤を優先',49,O)
            txt(1150,514,'泡の縁にも',44)
            txt(1140,651,'同じ赤' if I==2 else '色の制約',81,O if I==2 else C)
            if I==2:
                rect(556,446,310,224,Y,5);arrow(1002,398,878,461,Y)
    elif k=='core':
        title('胴体の絵に、コアの一部を描き込む','Mesen   /   MMC3   B36')
        # 泡の解説に続き、最後の静止画（78秒）から撃破実演の直前までを追う。
        panel(GAME,78+(BOSS_PLAY-78)*F/u['n'],82,239,834,632,(324,194,480,312))
        if I==1:rect(317,400,342,342,Y,4)
        label(82,239,'コア周辺   /   拡大',C,333)
        txt(1018,322,'コアのスプライト数',45,C)
        for j,num in enumerate([18,11]):
            if j and I<2:break
            y=439+j*182
            txt(1019,y,'変更前' if not j else '背景を併用',32,S)
            txt(1810,y,'最大 '+str(num)+' 枚',44,[C,A][j],350,'r')
            meter(1022,y+45,795,18,[S,A][j],num)
        if I>=2:mid(1420,847,'7枚分の余裕',51,A)
    elif k=='kill':
        box(0,0,1920,1080,'#03070e')
        panel(GAME,BOSS_PLAY+F/60,273,0,1374,1080,(16,21,496,456))
        if F>=at(0)-11:
            box(0,919,1920,161,'#060c15')
            label(49,43,'Mesen   /   MMC3',O,358)
            if I==1:label(1450,43,'STAGE  01   CLEAR',A,415)
    elif k=='total':
        title('1面に使ったROM容量','今回の2本  /  単位 KB')
        if I==0:
            for j in range(2):
                x=99+898*j
                panel(PAIR,39+F/60*.44,x,260,826,585,(j*1024+12,100,j*1024+502,447))
                label(x,260,['MMC5','MMC3'][j],[A,O][j],182)
        else:totals()
    elif k=='wish':
        if I<2:
            title('この節約を、MMC5でも使えたら？','ROMの構成   /   単位 KB')
            totals()
        else:
            title('1面の、その先へ','構想   /   容量は未検証')
            for j in range(3):
                x=95+j*593
                if j==0:
                    panel(GAME,39+since(2)/60*.42,x,267,548,503,(16,27,496,468))
                    rect(x,267,548,503,A,4)
                else:
                    box(x,267,548,503,M)
                    if I>=j+2:mid(x+274,519,'?',188,Y)
                if j==0 or I>=j+2:mid(x+274,837,str(j+1)+'面',54,A if not j else Y)
    elif k=='bye':
        box(0,0,1920,1080,'#03070e')
        panel(GAME,min(106.40,97.6+F/60),325,0,1270,922,(16,40,496,438))
        label(58,47,'その2   /   MMC3',O,318)
        if F>u['n']-148:
            end=p.canvas
            p.canvas=Image.new('RGB',(1920,1080),D);p.pen=ImageDraw.Draw(p.canvas)
            mid(960,315,'ファミコンで',62,C)
            mid(960,498,'R-TYPE',200,C)
            box(602,636,716,6,O)
            mid(960,741,'その2   /   MMC3',56,O)
            p.canvas=Image.blend(end,p.canvas,cap((F-u['n']+148)/33))
        if F>=u['n']-42:p.canvas=Image.blend(p.canvas,Image.new('RGB',(1920,1080)),cap((F-u['n']+43)/42))
    else:raise KeyError(k)
