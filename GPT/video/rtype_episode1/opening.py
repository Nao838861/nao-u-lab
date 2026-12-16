"""比較用。元の1本の音声から、声の高さと発話間の休止を保って2種類の30秒を作る。"""
import numpy as np
from scipy.io import wavfile
from scipy import signal
import json, subprocess as sp
from voice import CACHE, OUT, speech, RATE
from mix import normalize,fade,put
from film import W,H,V,av,reader,D,A,C
from PIL import Image,ImageDraw
import concurrent.futures
import film as f
DEST=OUT/'opening'
SCRIPT=[
    'ファミコンの実機で動く、R-TYPEの1面です。',
    'いま、壁で跳ね返ったレーザー。|実はこれ、背景の一部なんです。',
    '光が通るところだけ、レーザーを描き込んだ壁に|差し替えて、通り過ぎたら元に戻す。',
    'この仕掛け、もっと大きなものにも使えます。',
    'たとえば、この回転リング。|それから、ボスの長い尻尾です。',
    'でも、ファミコンで、これだけの背景を|どうやって書き換えているんでしょう？',
]
def master():
    with concurrent.futures.ThreadPoolExecutor(4) as pool:
        files=list(pool.map(lambda s:speech(s,'+8%')[0],SCRIPT))
    return [wavfile.read(CACHE/f)[1] for f in files]

FPS=60
CLIPS=[(0,7.6,49.47),(16,21.2,11.5),(21.2,30,70.0)]
def soundtrack():
    track=np.zeros(RATE*30,np.float32)
    raw=np.frombuffer(sp.check_output(['ffmpeg','-loglevel','error','-i',V/'public/video/hw_full.mp4','-ac','1','-vn','-ar',str(RATE),'-f','f32le','-']),dtype='<f4')
    for start,end,at in CLIPS:
        i=round(at*RATE)
        put(track,start,fade(normalize(raw[i:i+round((end-start)*RATE)],-29),.06,.35))
    from mix import note
    for j in range(44):
        when=7.38+j*.5
        n=[38,45,52,57,34,41,48,53,36,43,50,55,33,40,47,52][j%16]
        note(track,when,n,.62,-34,1)
    return track

def narrate(waves,speed,bed):
    name=f'Opening-{speed:.1f}x'
    timeline=[]
    track=bed.copy()
    sos=signal.butter(2,85,'highpass',fs=RATE,output='sos')
    t=1.25
    for sentence,w in zip(SCRIPT,waves):
        a=np.frombuffer(sp.check_output(['ffmpeg','-v','error','-f','s16le','-ar',str(RATE),'-ac','1','-i','-','-af',f'atempo={speed}','-f','f32le','-'],input=w.astype('<i2').tobytes()),dtype='<f4')
        a=signal.sosfilt(sos,a.astype(float))
        a=.82*np.tanh(normalize(a,-18.4)/.82)
        put(track,t,fade(a,.012,.018))
        end=t+len(a)/RATE
        timeline.append(dict(start=round(t*FPS),end=round(end*FPS),text=sentence))
        t=end+.39
    assert end<29.7
    wavfile.write(DEST/(name+'.wav'),RATE,(fade(np.tanh(track*1.45)*.94,.08,.6)*32767).astype('<i2'))
    (DEST/(name+'.json')).write_text(json.dumps(timeline,ensure_ascii=False,indent=2),encoding='utf8')
    print(name,[round(l['start']/FPS,2) for l in timeline],round(end,2),flush=True)
    return name,timeline
def bind(im):
    f.canvas=im
    f.pen=ImageDraw.Draw(im)
def plate(i,r):
    t=i/FPS
    if 7.6<=t<16:
        bind(f.GRID.copy())
        f.label(70,54,'Mesen   /   表示の仕組み',A,425)
        f.txt(78,198,'レーザーが通るマスだけ、壁の絵を入れ替える',58,C)
        top=311;left=180;u=120
        head=round(13*f.cap((t-9.65)/2.22));tail=round(13*f.cap((t-13.38)/2.01))
        for j in range(13):
            glow=tail<=j<head
            sx=2+8*j
            tile=f.floor_patch('core' if glow else 'plain').crop((sx,4,sx+8,36))
            f.canvas.paste(tile.resize((u,u*4),Image.Resampling.NEAREST),(left+j*u,top))
            f.rect(left+j*u,top+180,u,u,A if glow else '#888b90',4 if glow else 2)
        f.mid(960,850,'通過前' if head==0 else '元の壁に戻る' if tail==13 else '壁 ＋ レーザー',42,A)
    else:
        start,_,at=next(c for c in CLIPS if c[0]<=t<c[1])
        fr=r.frame(round((at+t-start)*r.fps))
        if t>=24.85:
            # 右端のテレビの枠を外し、頭から尻尾、自機まで収める固定窓。
            panel=748
            bind(Image.new('RGB',(W,H),D))
            view=fr.to_image().crop((232,30,972,613))
            f.canvas.paste(view.resize((W-panel,923),Image.Resampling.BILINEAR),(panel,0))
            f.label(69,192,'その1',A,164)
            f.txt(68,336,'ファミコンで',70,C)
            f.txt(55,514,'R-TYPE',188,C,648)
            f.box(68,650,618,6,A)
            f.txt(70,741,'背景を、どう動かす？',49,A,630)
        else:
            bind(fr.reformat(width=W,height=H,format='rgb24',interpolation='BILINEAR').to_image())
        f.label(70,54,'ファミコン実機   /   MMC5',A,423)
        if 16<=t<24.85:f.label(70,119,'回転リング' if t<21.2 else 'ボスの尻尾',C,288)
    f.box(0,923,W,157,'#060c15')
    return f.canvas

def build():
    DEST.mkdir(parents=True,exist_ok=True)
    waves=master();bed=soundtrack()
    versions=[]
    for speed in [1.1,1.2]:
        name,lines=narrate(waves,speed,bed)
        mux=av.open(str(DEST/(name+'.video.mp4')),'w')
        stream=mux.add_stream('libx264',rate=FPS)
        stream.width=W;stream.height=H;stream.pix_fmt='yuv420p';stream.thread_count=5
        stream.options={'preset':'veryfast','crf':'16','x264-params':'keyint=120:scenecut=0'}
        versions.append((speed,name,lines,mux,stream))
    r=reader('hw_full')
    for i in range(30*FPS):
        im=plate(i,r)
        for speed,name,lines,mux,stream in versions:
            bind(im.copy())
            f.label(1636,54,f'{speed:.1f} 倍',C,212)
            f.lines=lines;f.F=i
            f.I=max([0]+[j for j,l in enumerate(lines) if i>=l['start']-3])
            f.subs()
            opacity=f.cap(min(i/12,(1799-i)/27))
            if opacity<1:f.canvas=Image.blend(Image.new('RGB',(W,H),'black'),f.canvas,opacity)
            fr=av.VideoFrame.from_image(f.canvas).reformat(format='yuv420p')
            fr.pts=i
            for packet in stream.encode(fr):mux.mux(packet)
        if i%300==0:print('frame',i,flush=True)
    for speed,name,lines,mux,stream in versions:
        for packet in stream.encode():mux.mux(packet)
        mux.close()
        sp.run(['ffmpeg','-v','error','-y','-i',name+'.video.mp4','-i',name+'.wav','-c:v','copy','-c:a','aac','-b:a','192k','-movflags','+faststart',name+'.mp4'],cwd=DEST,check=True)
def compare():
    names=['Opening-1.1x','Opening-1.2x']
    (DEST/'clips.txt').write_text(''.join(f"file '{n}.video.mp4'\n" for n in names))
    (DEST/'markers.txt').write_text(';FFMETADATA1\n'+''.join(
        f'[CHAPTER]\nTIMEBASE=1/60\nSTART={i*1800}\nEND={(i+1)*1800}\ntitle={speed}倍\n'
        for i,speed in enumerate([1.1,1.2])),encoding='utf8')
    samples=np.concatenate([wavfile.read(DEST/(n+'.wav'))[1] for n in names])
    assert len(samples)==60*RATE
    wavfile.write(DEST/'both.wav',RATE,samples)
    sp.run(['ffmpeg','-v','error','-y','-f','concat','-safe','0','-i','clips.txt',
            '-i','both.wav','-i','markers.txt','-map','0:v','-map','1:a','-map_chapters','2',
            '-c:v','copy','-c:a','aac','-b:a','192k','-movflags','+faststart','Compare.mp4'],
            cwd=DEST,check=True)

if __name__=='__main__':
    build()
    compare()
