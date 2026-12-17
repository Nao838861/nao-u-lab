"""B26の更新2423。転送アドレスと同じ時点の録画から注釈座標を得る。"""
import shutil
from picture import BASE, WORK, GAME25, av, np, Image, subprocess, sys, json

root=WORK/'audit'
run=root/'bestb26'

def capture():
    root.mkdir(exist_ok=True)
    prior=BASE/'b25'
    shutil.copyfile(GAME25/'b26.nes',root/'b26.nes')
    (root/'max.pad').write_bytes(bytes.fromhex((prior/'max.hex').read_text()))
    lua=(prior/'audit.lua').read_text('utf-8-sig')
    lua=lua.replace('local shots={}','local shots={[2422]=true,[2423]=true,[2424]=true}')
    (root/'audit.lua').write_text(lua+'\n'+(BASE/'b26/delta.lua').read_text('utf-8-sig'),encoding='utf8')
    subprocess.run([sys.executable,prior/'audit.py','best','b26'],cwd=root,check=True)

def extract():
    raw=np.fromfile(run/'arc.bin','u1').reshape(3707,458).astype(int)
    log=np.loadtxt(run/'log.csv',int,delimiter=',')
    dma=np.fromfile(run/'palette.bin','u1').reshape(-1,38)[:,:6].copy().view('<u2')
    bg=(root/'b26.nes').read_bytes()[16+40*8192:][:8192]
    def tiles(i):
        row=raw[i-1]
        cells={}
        for x,y,t in row[8:296].reshape(3,96)[:,:row[0]].T:
            x+=row[1]
            if bg[256*y+x]!=255:cells.setdefault((x,y),192+t)
        return cells
    before,after=tiles(2422),tiles(2423)
    same=[p for p,v in after.items() if before.get(p)==v]
    add=[p for p in after if p not in same]
    erase=[p for p in before if p not in after]
    def addr(x,y):return 0x2000+((x>>5)&1)*1024+y*32+(x&31)
    row=raw[2422]
    writes=[(lo+256*hi,t) for lo,hi,t in row[296:].reshape(3,54)[:,:row[2]].T]
    assert sorted(writes)==sorted([(addr(*p),after[p]) for p in add]+
                                  [(addr(x,y),bg[256*y+x]) for x,y in erase])
    assert len(same)==34 and len(add)==3 and len(erase)==1 and row[3]==0
    scroll=int(log[2422,6])
    assert log[2421,6]==scroll
    coords={k:[(int(x*8-scroll),int(y*8)) for x,y in cells]
            for k,cells in [('same',same),('add',add),('erase',erase)]}
    # 比較動画の compare.py と同じく、DMA時点で最初に対応するAVIフレームを採用。
    frames=[]
    with av.open(str(GAME25/'b26.avi')) as video:
        stream=video.streams.video[0]
        for i in (2422,2423):
            n=next(int(n) for u,_,n in dma if u==i)
            video.seek(n,stream=stream)
            f=next(f for f in video.decode(stream) if f.pts>=n)
            assert f.pts==n
            im=f.to_image()
            assert np.array_equal(im,Image.open(run/f'{i+1}.png').convert('RGB'))
            frames.append(np.asarray(im))
            im.save(WORK/f'frame{i}.png')
    assert np.array_equal(frames[1],Image.open(GAME25/'b26-2423.png').convert('RGB'))
    for x,y in coords['add']+coords['erase']:
        assert not np.array_equal(*(f[y:y+8,x:x+8] for f in frames))
    (WORK/'cells.json').write_text(json.dumps(coords))
    print(coords)

if __name__=='__main__':
    if '--reuse' not in sys.argv:capture()
    extract()
