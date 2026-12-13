"""移植版BGの周期を示す、固定カメラのMMC5デモROMと収録の生成。"""
import json, subprocess as sp, math
from pathlib import Path
import numpy as np
from PIL import Image
from voice import ROOT,OUT
G=ROOT.parents[1]
V=G.parent/'Claude/video/rtype_mmc5'
P=G/'game/rtype_mmc3/experiments/authentic_ring/wide_span/packed.npz'
DIR=OUT/'demo'
ROM=DIR/'MMC5-Ring-12.nes'
def planes(t):
    return np.packbits(np.stack([t&1,t>>1])).tobytes()

def recover():
    # 同位相を重ね、移動する切れ目を多数決で除去。元はPRG736のBG単独記録。
    d=np.load(P)
    a=d['indices'][:,:,72:328]
    v=d['changes'][:,72:328]
    p=np.cumsum(np.r_[0,(a[1:,v]!=a[:-1,v]).any(1)])
    poses=np.stack([np.argmax(np.stack([(a[p%12==k]==i).sum(0) for i in range(4)]),axis=0) for k in range(12)])
    attr=d['g'].repeat(2,axis=0).repeat(2,axis=1)[:,9:41]
    frames=np.concatenate([poses,a[:1]],axis=0).astype(np.uint8)
    frames[:,0,:]=0  # 元記録の最上段にある計測用の値を表示しない
    opened=a[np.r_[True,np.diff(p)!=0]].copy()
    opened[:,0,:]=0
    return frames,attr,opened

def centers(t,k):
    # 各円盤の中央にある6×6の印から、実際のピクセル位置を取得。
    diag=np.eye(6,dtype=bool)
    w=np.lib.stride_tricks.sliding_window_view(t,(6,6))
    scores=(w[:,:,diag|diag[::-1]]==2).sum(-1)
    points=[]
    for j in range(20):
        angle=math.tau*(.65+j-k/12)/20
        x=round(126+64*math.sin(angle));y=round(120-74*math.cos(angle))
        patch=scores[y-9:y+4,x-9:x+4]
        assert patch.max()==12,(k,j,patch.max())
        dy,dx=np.unravel_index(patch.argmax(),patch.shape)
        points.append((int(x-6+dx),int(y-6+dy)))
    return points

def make():
    DIR.mkdir(exist_ok=True,parents=True)
    poses,pal,opened=recover()
    # 同じマスはどの組でも同じ番号。上位2bitで絵を一斉に切り替える。
    chrdata=bytearray(1024*1024)
    def tile(page,n,t):
        p=page*4096+n*16;chrdata[p:p+16]=planes(t)
    tiles=poses.reshape(13,30,8,32,8).transpose(1,3,0,2,4).reshape(960,13,8,8)
    varying=(tiles!=tiles[:,:1]).any((1,2,3))
    dynamic=np.flatnonzero(varying)
    assert len(dynamic)<=256
    ex=bytearray(1024);nt=bytearray(1024)
    groups=[[0,1,2,3],[4,5,6,3],[8,9,6,7],[0,9,10,11],[12]*4]
    for i,frames in enumerate(tiles):
        if varying[i]:
            number=int(np.searchsorted(dynamic,i));page=4 if (frames[12]!=frames[0]).any() else 0
            for g,ids in enumerate(groups):
                for hi,phase in enumerate(ids):tile(hi*64+g,number,frames[phase])
        else:
            number=i%256;page=8+i//256
            for hi in range(4):tile(hi*64+page,number,frames[0])
        ex[i]=(int(pal.flat[i])<<6)|page;nt[i]=number
    # 自作移植版の核を1枚取り出し、目印は別パレットと矢印スプライト。
    core=np.array(Image.open(V/'rec/a/png/00960.png').convert('RGB'))[41:49,106:114]
    art=np.zeros((8,8),np.uint8)
    for j,c in enumerate([(86,29,0),(181,49,32),(228,229,148)],1):art[(core==c).all(2)]=j
    icon=np.array([[int(c) for c in row] for row in ['00033000','00033000','00033000','33333333','03333330','00333300','00033000','00000000']],np.uint8)
    tile(16,1,art);tile(16,2,icon)
    pos=[centers(poses[k],k) for k in range(12)]
    def oam(k,mark=-1,omit=()):
        buf=bytearray([255]*84)
        for j,(x,y) in enumerate(pos[k]):
            if j in omit:continue
            buf[4*j:4*j+4]=bytes((y-5,1,int(j==mark),x-4))
        if mark>=0:
            x,y=pos[k][mark];buf[80:84]=bytes((y-24,2,1,x-4))
        return buf
    # VBLANK 中に OAM、上位2bit、参照先の1/3を更新。各組の最終コマは次の組と共有。
    patch=['patch_none: rts']
    def write(name,items,g):
        patch.append(name+':')
        for i in items:
            patch.append(f' lda #{(ex[i]&192)|g}\n sta ${0x5c00+i:04X}')
        patch.append(' rts')
    write('close_gap',[i for i in dynamic if (tiles[i,12]!=tiles[i,0]).any()],0)
    for g in range(4):
        for k in range(3):write(f'change{g}_{k}',np.array_split(dynamic,3)[k],g)
    steps=[];sprites={}
    def add(k,dur,mark=-1,op='patch_none',gap=False):
        b=bytes(oam(k,mark,(17,18,19) if gap else ()));i=sprites.setdefault(b,len(sprites))
        steps.append((k&3,dur,i,op))
    add(0,90,gap=True);add(0,90,op='close_gap')
    add(0,63,0)
    def roll(marked):
        for k in range(1,13):
            n=k%12;mark=(0 if k<12 else 19) if marked else -1
            if k%3:
                add(n,9 if marked else 3,mark)
            else:
                for j in range(3):add(n,3 if marked else 1,mark,f'change{(k//3)%4}_{j}')
    roll(True);add(0,45,19);add(0,100)
    cycle=len(steps)
    for _ in range(3):roll(False)
    # 完全な輪との画素差から、開口部のタイルだけ別のバンクに割り当てる。
    # 通常の組替えは同じサブルーチン。追加の書き込みだけを解説で色付けする。
    cuts=[]
    prior={}
    for k in range(73):
        phase=k%12
        missing=[j for j,(x,y) in enumerate(pos[phase])
                 if not np.array_equal(opened[k,y-3:y+3,x-3:x+3],poses[phase,y-3:y+3,x-3:x+3])]
        assert len(missing)==3
        b=bytes(oam(phase,omit=missing));sprite=sprites.setdefault(b,len(sprites))
        view=opened[k].reshape(30,8,32,8).transpose(0,2,1,3).reshape(960,8,8)
        different=np.flatnonzero((view!=tiles[:,phase]).any((1,2)))
        assert np.isin(different,dynamic).all()
        now={int(i):17+k//4 for i in different}
        for i,g in now.items():tile(64*(k%4)+g,nt[i],view[i])
        writes=[]
        for j in range(3 if k and k%3==0 else 1):
            name=f'cut{k}_{j}'
            patch.append(name+':')
            common=set()
            if k and k%3==0:
                patch.append(f' jsr change{(k//3)%4}_{j}')
                common=set(np.array_split(dynamic,3)[j])
            for i in sorted(set(prior)|set(now)):
                if i in common:
                    if i not in now:continue
                elif j or now.get(i)==prior.get(i):continue
                page=now.get(i,((k-1)//3)%4)
                val=(ex[i]&192)|page
                patch.append(f' lda #{val}\n sta ${0x5c00+i:04X}')
                writes.append((int(i),int(val)))
            patch.append(' rts')
            steps.append((k%4,55 if k==0 else 1 if k%3==0 else 3,sprite,name))
        prior=now
        cuts.append(writes)
    # 72コマで先頭の組に戻る。開口部を閉じ、次の周回へ。
    write('restore',sorted(prior),0)
    add(0,50,op='restore')
    # 角度を固定し、C字の輪の中身だけをOAMで出し入れする。
    write('reopen',[i for i in dynamic if (tiles[i,12]!=tiles[i,0]).any()],4)
    add(0,45,op='reopen',gap=True)
    for hide in [range(20),(17,18,19),(4,17,18,19),(17,18,19)]:
        sprite=sprites.setdefault(bytes(oam(0,omit=hide)),len(sprites))
        steps.append((0,45,sprite,'patch_none'))
    add(0,36,op='close_gap')
    print('steps',len(steps),'sprites',len(sprites),'cut writes',sum(map(len,cuts)))
    assert len(steps)<256
    (DIR/'cuts.json').write_text(json.dumps(cuts))
    data=['.segment "DATA"','names: .incbin "stage.bin"','attrs: .incbin "attr.bin"']
    for b,i in sprites.items():data.append(f'spr{i}: .byte '+','.join(map(str,b)))
    for col,name in enumerate(['bank','duration','sprite','fn']):
        vals=[str(s[col]) for s in steps]
        if col>=2:
            if col==2:vals=['spr'+v for v in vals]
            for prefix,part in [('<','lo'),('>','hi')]:data.append(name+part+': .byte '+','.join(prefix+v for v in vals))
        else:data.append(name+': .byte '+','.join(vals))
    data+=['COUNT = '+str(len(steps)),'LOOPSTEP = '+str(cycle)]+patch
    (DIR/'stage.bin').write_bytes(nt);(DIR/'attr.bin').write_bytes(ex)
    (DIR/'data.inc').write_text('\n'.join(data)+'\n',encoding='ascii')
    (DIR/'link.cfg').write_text('''MEMORY { ROM: start=$8000,size=$8000,fill=yes,file=%O; }
SEGMENTS { DATA: load=ROM,type=ro; CODE: load=ROM,type=ro,start=$FC00; VEC: load=ROM,type=ro,start=$FFFA; }
''')
    sp.run(['ca65',ROOT/'ring_demo.s','-I',DIR,'--bin-include-dir',DIR,'-o','demo.o'],cwd=DIR,check=True)
    sp.run(['ld65','-C','link.cfg','demo.o','-o','demo.prg'],cwd=DIR,check=True)
    prg=(DIR/'demo.prg').read_bytes()
    assert len(prg)==32768
    ROM.write_bytes(b'NES\x1a'+bytes([2,128,0x50,0])+bytes(8)+prg+chrdata)
    print('ExRAM',len(dynamic),'steps',len(steps),ROM,flush=True)
    (DIR/'points.json').write_text(json.dumps(pos))

def capture():
    zero=DIR/'no_input.txt';zero.write_text('0\n'*1180)
    sp.run(['python',V/'tools/record.py',ROM,zero,DIR/'capture','--frames','1180'],check=True)
    assert (DIR/'capture/png/01180.png').exists()
def extract():
    from itertools import groupby
    src=DIR/'capture/png'
    def read(i):
        return np.asarray(Image.open(src/f'{i:05}.png').convert('RGB'))
    runs=[(int(r[0].stem),len(r)) for _,g in groupby(sorted(src.glob('*.png')),key=lambda p:p.read_bytes()) if (r:=list(g))]
    start=next(i for i,n in runs if n==90)
    seq=[(i,n) for i,n in runs if i>=start]
    assert [n for i,n in seq[:17]]==[90,90,63]+[9]*11+[54,100,3]
    assert all(n==3 for i,n in seq[16:52])
    shots={'gap':seq[0][0],'before':seq[1][0],'after':seq[15][0]}
    shots.update({f'mark{k:02}':seq[2+k][0] for k in range(13)})
    shots.update({f'pose{(k+1)%12:02}':seq[16+k][0] for k in range(12)})
    a=read(shots['before'])
    assert np.array_equal(a,read(shots['after'])) and np.array_equal(a,read(shots['pose00']))
    first=seq[16][0]
    for i in range(first,first+36):
        assert np.array_equal(read(i),read(i+36)) and np.array_equal(read(i),read(i+72))
        y,x=np.where(np.any(read(i)!=a,axis=-1))
        assert ((x>=42)&(x<212)&(y>=30)&(y<212)).all()
    assert len({read(shots[f'pose{k:02}']).tobytes() for k in range(12)})==12
    for name,i in shots.items():
        (DIR/(name+'.png')).write_bytes((src/f'{i:05}.png').read_bytes())
    # record.py の書き込みログと表示 PNG はこの収録で2フレームずれる。
    waves=[[],[],[]]
    for row in (DIR/'capture/vid.txt').read_text().splitlines():
        frame,_,scan,addr,val=row.split()
        j=int(frame)-(shots['pose03']-2)
        if j in range(3) and addr[:2] in ('5C','5D','5E','5F'):
            i=int(addr,16)-0x5c00
            assert int(scan)>=241 and int(val,16)&63==1
            waves[j].append([i%32*8,i//32*8])
    assert len({tuple(pt) for w in waves for pt in w})==sum(map(len,waves))>180
    cut_start=first+108
    cuts=json.loads((DIR/'cuts.json').read_text())
    events={}
    for row in (DIR/'capture/vid.txt').read_text().splitlines():
        frame,_,scan,addr,val=row.split()
        if addr[:2] in ('5C','5D','5E','5F'):
            events.setdefault(int(frame),[]).append((int(addr,16)-0x5c00,int(val,16)))
    poses,_,opened=recover()
    pos=json.loads((DIR/'points.json').read_text())
    for k,writes in enumerate(cuts):
        idx=cut_start+(55+3*(k-1) if k else 0)
        shots[f'cut{k:02}']=idx
        image=read(idx)
        assert all(np.array_equal(image,read(idx+j)) for j in [1,2])
        # 閉じた輪との差は切れ目と、そこから取り除いた核スプライトだけ。
        allowed=opened[k]!=poses[k%12]
        for x,y in pos[k%12]:
            if allowed[y-3:y+3,x-3:x+3].any():
                allowed[y-4:y+4,x-4:x+4]=True
        diff=(image!=read(shots[f'pose{k%12:02}'])).any(2)
        assert diff.any() and not (diff & ~allowed).any(),k
        for i,val in writes:
            assert any((i,val) in events.get(f,[]) for f in range(idx-2,idx+1))
        (DIR/f'cut{k:02}.png').write_bytes((src/f'{idx:05}.png').read_bytes())
    assert np.array_equal(read(cut_start),read(shots['gap']))
    assert np.array_equal(read(cut_start+55+216),a)
    show=cut_start+55+216+50
    for n,name in enumerate(['loaded','rim','intact','hit','reset']):
        idx=show+45*n
        shots[name]=idx
        (DIR/f'{name}.png').write_bytes((src/f'{idx:05}.png').read_bytes())
    assert all(np.array_equal(read(shots[n]),read(start)) for n in ['loaded','intact','reset'])
    assert np.array_equal(read(show+225),a)
    assert not any(events.get(q) for q in range(show-1,show+225-2))
    changes=np.any(read(shots['intact'])!=read(shots['hit']),axis=2)
    x,y=pos[0][4]
    assert changes.any() and changes.sum()==changes[y-4:y+4,x-4:x+4].sum()
    assert np.array_equal(read(shots['hit'])[y-10:y+10,x-10:x+10],read(shots['rim'])[y-10:y+10,x-10:x+10])
    for row in (DIR/'capture/vid.txt').read_text().splitlines():
        frame,_,scan,addr,val=row.split()
        if show-2<int(frame)<show+225-2:
            assert addr!='2007' and (addr!='5130' or val=='00')
    print('OAM only: changed pixels inside 8x8 =',int(changes.sum()))
    (DIR/'waves.json').write_text(json.dumps(waves))
    (DIR/'shots.json').write_text(json.dumps(shots,indent=2))
    print('fixed camera, 12 poses x 3 frames x 3 loops, exact match. ExRAM:',list(map(len,waves)))

if __name__=='__main__':
    make()
    capture()
    extract()
