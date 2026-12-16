"""Mesenで対空レーザーを試射し、背景だけの画面を記録する。"""
import hashlib
import sys
from voice import ROOT

R=ROOT.parents[1]/'game/rtype_mmc3'
sys.path.insert(0,str(R/'experiments/transfer_probe'))
from run import run

def capture(out):
    out.mkdir(exist_ok=True,parents=True)
    # capture_compact_terrain.py と同様、録画用コピーのみスプライトを非表示。
    b=bytearray((R/'baseline/R-Type-MMC5-PRG736-13p75Mbit.nes').read_bytes())
    assert hashlib.sha256(b).hexdigest()=='a5f7ca633d9624f63366f4c151b101dfd0f4c9019bcb1f2c1d7e5ba1fae01c9d'
    hits=[i for i in range(16,16+736*1024-5) if b[i:i+5]==bytes.fromhex('A91C8D0120')]
    assert len(hits)==6
    for i in hits:b[i+1]=12
    rom=out/'capture-bg.nes'
    rom.write_bytes(b)
    run(out,rom,r"""
local m=emu.memType.nesMemory
local function r(a) return emu.read(a,m) end
local function w(a,v) emu.write(a,v,m) end
local frame,input=0,{}
local log=assert(io.open("frames.txt","w"))
emu.addEventCallback(function() emu.setInput(input,0) end,emu.eventType.inputPolled)
emu.addEventCallback(function()
 frame=frame+1
 local cam=r(0x6b8)+256*r(0x6b9)
 local x,y=r(0x6ae),r(0x6af)
 if frame>70 and cam>3 then
  w(0x6a2f,120);w(0x6a30,0)
  w(0x6a4b,3);w(0x6a42,0);w(0x6a32,1);w(0x6a33,2)
  local ty=116+math.floor(46*math.sin(frame/31))
  local tx=42
  input={left=x>tx+1,right=x<tx,up=y>ty+2,down=y<ty-2,a=frame%4==0}
 end
 if cam>=380 and cam<=1110 and frame>500 then
  local h=assert(io.open(string.format("%05d.png",frame),"wb"))
  h:write(emu.takeScreenshot());h:close()
  log:write(frame," ",cam," ",x," ",y,"\n")
 end
 if cam>1110 or frame>=4950 then log:close();emu.stop(0) end
end,emu.eventType.endFrame)
""")

def prepare(out):
    """実際の画面の中から、明るい構造物と光の芯が両方写る窓を集める。"""
    from collections import defaultdict
    import numpy as np
    from PIL import Image

    entries=np.loadtxt(out/'frames.txt',dtype=int)
    candidates=defaultdict(list)
    used=set()
    main={}
    first=[3635,3327,3506,3248,3251,3612,3428,3322]
    for i,(f,cam,_,_) in enumerate(entries):
        if not 612<=cam<=1055 or entries[i-2,1]!=cam:continue
        frame=np.array(Image.open(out/f'{f:05}.png').convert('RGB'))
        # 切り出すのは56×40ドット。光だけが写る窓、白い構造物が少ない窓は除外。
        y,x=np.mgrid[24:185:8,8+(-cam)%8:201:8]
        def sums(mask):
            z=np.zeros((241,257),np.int32)
            z[1:,1:]=mask.cumsum(0,dtype=np.int32).cumsum(1,dtype=np.int32)
            return z[y+40,x+56]-z[y,x+56]-z[y+40,x]+z[y,x]
        red,green=frame[:,:,0],frame[:,:,1]
        light=sums(green==235)
        pipe=sums((red==173)|(red==247)|(red==255))
        for a,b in zip(*np.where((light>=22)&(pipe>=174))):
            u,v=x[a,b],y[a,b]
            piece=frame[v:v+40,u:u+56]
            data=piece.tobytes()
            sample=(f,u,v,data)
            if f in first and u+cam==832 and v==80:
                main[f]=sample
            if data in used:continue
            used.add(data)
            # 小さくなっても区別できるよう、光が長く壁の濃淡が多い順に選ぶ。
            score=min(light[a,b],80)+min(pipe[a,b],540)/20+min(30,(piece[:,:,0]==247).sum()/6)
            candidates[(u+cam,v)].append((score,sample))

    picks=[main[f] for f in first]
    used={p[-1] for p in picks}
    groups=[sorted(g,reverse=True) for g in candidates.values()]
    rng=np.random.default_rng(20261216)
    for i in range(max(map(len,groups))):
        choices=[g[i] for g in groups if len(g)>i and g[i][1][-1] not in used]
        if i==0:
            # 最初に広がる24例には、場所の異なるものを先に入れる。
            spread=set()
            for _,t in sorted(choices,reverse=True):
                f,u,v,data=t
                pos=((u+entries[f-entries[0,0],1])//40,v//24)
                if pos not in spread and len(picks)<32:
                    spread.add(pos)
                    picks.append(t)
                    used.add(data)
            picks_slice=picks[8:]
            rng.shuffle(picks_slice)
            picks[8:]=picks_slice
        rng.shuffle(choices)
        picks.extend(t for _,t in choices if t[-1] not in used)
        if len(picks)>=2048:break

    # 同心の長方形。最初の8例は最後まで同じ位置関係で残る。
    sheet=Image.new('RGB',(64*60,32*44),'#08121f')
    order=sorted(((x,y) for y in range(32) for x in range(64)),
                 key=lambda p:max(abs(2*p[0]-63),abs(4*p[1]-62)))
    picks=picks[:2048]
    assert len(set(t[-1] for t in picks))==2048
    index=[]
    for (x,y),(f,u,v,data) in zip(order,picks):
        sheet.paste(Image.frombytes('RGB',(56,40),data),(x*60+2,y*44+2))
        index.append(f'{x} {y} {f} {u} {v}')
    sheet.save(out/'sheet.png')
    (out/'sources.txt').write_text('\n'.join(index)+'\n',encoding='utf8')
    print('背景と光の表示例',len(index))

if __name__=='__main__':
    from voice import OUT
    folder=OUT/'patterns'
    if '--sheet-only' not in sys.argv:capture(folder)
    prepare(folder)
