"""その1の再検査。台本、収録ログ、書き出した本編の映像と音声を突き合わせる。"""
import json,re,sys,subprocess as sp
from film import av,OUT,T,chapters,Image,V
from voice import read,CACHE
from mix import stamp,frames,voice
import numpy as np
import ring_demo

MAIN=OUT/'MMC5_13.mp4'

def check_script():
    script=read()
    assert list(script)==list(T)
    sub=[]
    for k,rows in script.items():
        t=8
        lines=iter(T[k]['lines'])
        for words,gap in rows:
            if words:
                line=next(lines)
                assert t==line['start'] and words==line['text'],(k,words)
                assert line['file'].startswith('x110-') and (CACHE/line['file']).exists()
                a=T[k]['start']
                t=line['end']
                sub.extend([str(len(sub)//4+1),stamp(a+line['start'])+' --> '+stamp(a+t),words.replace('|','\n'),''])
            t+=round(60*gap)
        assert T[k]['n']==(1800 if k=='open' else t+8)
    text='\n'.join(sub)+'\n'
    assert MAIN.with_suffix('.srt').read_text(encoding='utf8')==text
    assert not re.search('前編|後編|MMC3|次回|[２2]面|58回|ブイ.?ブランク|それでも、?間に合う|マッパー|泡|原作|Mbit|メガビット',text,re.I)
    def order(words):
        idx=0
        for w in words:
            idx=text.index(w,idx)+len(w)
    order(['VBLANK','42番','ExRAM','1バイト','ネームテーブル','3マス','3倍','緑','折り返し','対空レーザー','4色','グレー','かっこいい'])
    order(['外枠','中身','スプライト','壊す前と後','20個','12コマ','4コマ','5コマ','同じ4コマ目','3フレーム','くり抜','穴だけ','ドブケラドプス','19個','157通り','元の絵','専用のプログラム','別のプログラム','コンパイルドスプライト','176 KB','656 KB','ちらつき','MAXフォース','最大2枚','約1.72 MB','同じ一枚の背景'])
    assert 'MMC5のこの機能で選べるのは4コマまで' in T['tick']['lines'][1]['text']
    for k,low in dict(cycles=13,result=21,core=15,period=16,twosets=16,swap=23,gap=26,code=20,clear=23).items():
        assert T[k]['n']>=60*low,k
    from pattern_count import totals
    slots, unique, kb = totals()
    assert (slots, unique, kb) == (36326, 4418, 656)
    answer = T['answer']['lines']
    assert f'{unique:,}パターン' in answer[4]['text']
    assert f'{kb} KB' in answer[5]['text']
    print(f'ROMと台本の照合 {unique:,}パターン、参照範囲 {kb} KB OK')
    from film import pattern_sheet, plain_wall
    a=np.asarray(pattern_sheet()).reshape(32,44,64,60,3).transpose(0,2,1,3,4)[:,:,2:42,2:58]
    assert len({q.tobytes() for q in a.reshape(-1,40,56,3)})==2048
    assert ((a[:,:,:,:,1]==235).sum(axis=(2,3))>=22).all()
    assert (np.isin(a[:,:,:,:,0],[173,247,255]).sum(axis=(2,3))>=174).all()
    base=np.asarray(plain_wall())[::7,::7]
    assert ((a[15:17,30:34,:,:,0]==173)==(base[:,:,0]==173)).all()
    print('画面の切り抜き2,048例の重複なし、光と壁、冒頭の配管の位置 OK')
    assert f'{(736+1024)/1024:.2f} MB' in T['rom']['lines'][-1]['text']
    assert T['answer']['lines'][5]['start']-T['answer']['lines'][3]['start']>=60*5
    pair=[np.asarray(Image.open(OUT/f'force_test/{i:05}.png').convert('RGB'))[110:136,9:66] for i in (4343,4412)]
    # 装着時は列19からフォースが重なる。重ならない機体後部とフォース先端を照合。
    assert np.array_equal(pair[0][:,:19],pair[1][:,:19])
    assert np.array_equal(pair[0][:,43:54],pair[1][:,31:42])
    assert np.flatnonzero(~pair[0][:,3:54].any(axis=(0,2))).tolist()==[24,25,26,27]
    assert pair[1][:,3:42].any(axis=(0,2)).all()
    close=T['clear']['lines']
    assert '尻尾も、|消えるときは一瞬ですね。' in close[-2]['text']
    assert close[-1]['text']=='今回はここまでです。|ご視聴ありがとうございました。'
    assert close[-2]['start']-close[-3]['end']>=60*3
    assert close[-1]['start']-close[-2]['end']>=42
    assert close[-1]['end']+18<1350 and T['clear']['n']-close[-1]['end']>=60*4
    assert T['result']['lines'][4]['start']>=60*18
    print('字幕と台本',len(sub)//4,'件。項目の順、除外項目、実演時間 OK')
    ring_demo.extract()
    rows=(V/'rec/boss3/vid.txt').read_text().splitlines()
    for f,expected in [(4321,'E4 E2 E0 DE DA DB'),(4322,'7B 79 FF FD F9 FA')]:
        log=[r.split()[-2:] for r in rows if r.startswith(str(f)+' ')]
        for j,value in enumerate(expected.split()):
            i=next(i for i,r in enumerate(log) if r[0]==f'{0x5EF7+j:04X}')
            assert log[i-1]==['2007',value]

def orbit(im):
    # 動画をデコードして赤い中身を抽出。全20個が揃うときに真円の比率を調べる。
    from scipy.ndimage import label,find_objects
    pixels=np.asarray(im.crop((92,229,758,895)),dtype=float)
    r,g,b=pixels.transpose(2,0,1)
    mask,n=label((r>127)&(r>g*2.3)&(r>b*2.3))
    sizes=np.bincount(mask.ravel())
    xy=np.array([[(s.start+s.stop)/2 for s in v[::-1]] for i,v in enumerate(find_objects(mask),1) if sizes[i]>=18])
    assert len(xy)==20,len(xy)
    return xy

def check_orbit():
    with av.open(str(MAIN)) as c:
        stream=c.streams.video[0]
        start=T['twelve']['start']
        c.seek(int(start/60/stream.time_base),stream=stream)
        targets={start+20+i*28 for i in range(12)}
        spans=[]
        for frame in c.decode(stream):
            number=round(frame.time*60)
            if number in targets:
                spans.append(np.ptp(orbit(frame.to_image()),axis=0))
                if len(spans)==12:break
        assert len(spans)==12 and max(abs(w-h) for w,h in spans)<=1.5,spans
        print('円盤の中心間の幅・高さ 全12コマ',sorted(set(map(tuple,spans))))

def movie():
    meta=json.loads(sp.check_output(['ffprobe','-v','error','-show_chapters','-show_format','-of','json',MAIN]))
    assert 'その1' in meta['format']['tags']['title']
    assert len(meta['chapters'])==len(chapters)
    for c,(k,t) in zip(meta['chapters'],chapters):
        assert c['tags']['title']==t and abs(float(c['start_time'])-T[k]['start']/60)<.002
    for file,a,b in [(MAIN,None,None),('Laser.mp4','bank','duel'),('Ring.mp4','rings','tail'),('RingOrbit.mp4','period','twelve'),('RingBank.mp4','tick','twosets'),('Boss.mp4','tail','bill'),('Capacity.mp4','cost','saving'),('Docking.mp4','saving','recap'),('DockingCloseup.mp4','force','recap'),('Ending.mp4','recap',None),('Goodbye.mp4','clear',None),('Patterns.mp4','answer','saving'),('RomSize.mp4','rom','clear')]:
        p=OUT/file
        with av.open(str(p)) as c:
            vid,sound=c.streams.video[0],c.streams.audio[0]
            n=(T[b]['start'] if b else frames)-(T[a]['start'] if a else 0)
            print(p.name,vid.frames,n,round(float(sound.duration*sound.time_base)-n/60,4))
            assert (vid.width,vid.height,vid.average_rate,vid.frames)==(1920,1080,60,n)
            assert abs(float(sound.duration*sound.time_base)-n/60)<.055
    with av.open(str(OUT/'Title.mp4')) as c:
        assert c.streams.video[0].frames==8*60
        assert abs(float(c.streams.audio[0].duration*c.streams.audio[0].time_base)-8)<.055
        for i,frame in enumerate(c.decode(video=0)):
            if i>=180:
                # 帯の右端の内側は濃紺、旧レイアウトで隠れていた位置には映像。
                band=np.asarray(frame.to_image().crop((720,0,855,903)),float)
                assert band[:,:24].std(axis=(0,1)).max()<6
                assert band[:,40:].mean()>18
    pcm=np.frombuffer(sp.check_output(['ffmpeg','-v','error','-xerror','-i',MAIN,'-map','0:a:0','-ar','48000','-ac','1','-f','f32le','-']),'<f4')
    reference,_=voice()
    scores=[]
    for k,u in T.items():
        for l in u['lines']:
            sl=slice(800*(l['start']+u['start']),800*(l['end']+u['start']))
            x,y=reference[sl],pcm[sl]
            scores.append((float((x@y)/np.sqrt((x@x)*(y@y))),k,l['start']))
    print('合成後の声の波形相関 最小',min(scores),'ピーク',abs(pcm).max())
    assert min(scores)[0]>.70 and abs(pcm).max()<1
    sp.run(['ffmpeg','-v','error','-xerror','-i',MAIN,'-map','0:v','-f','null','-'],check=True)
    print('全編デコード OK',frames,stamp(frames))

def gallery():
    # 本編から抜き取る。単独の描画関数を呼ぶと、古いカットの混入を見落とす。
    groups=[
        dict(open=[5,28],chip=[4],bank=[3,10],switch=[2,5.9],cycles=[3,6,9,12,15]),
        dict(result=[3,7.7,10,13,16,21],duel=[10],groove=[1.5],colors=[8,17],rings=[4],ringab=[3]),
        dict(core=[2,6,10,15],period=[2,5,9,12,16],twelve=[4,8],tick=[15]),
        dict(twosets=[6,14,19],swap=[3,7,11,14,17.5,20,22,24],gap=[3]),
        dict(gap=[6,9,11,14,17,19,21,25,27],ringplay=[3],tail=[6],tailpose=[11]),
        dict(tailwrite=[6,10,18,24],code=[1,7,11,16,20,22],cost=[2,11]),
        dict(bill=[8],answer=[12.5,14.6,16,18,20,27.5],saving=[3,8],force=[2,11],recap=[5]),
        dict(rom=[6,10],clear=[1,4.4,7.2,10,12.5,16,20.6,22.8,25,26.5])]
    with av.open(str(MAIN)) as c:
        stream=c.streams.video[0]
        for page,group in enumerate(groups,1):
            g=Image.new('RGB',(1600,675))
            j=0
            for k,times in group.items():
                for d in times:
                    assert 0<=d*60<T[k]['n'],k
                    t=T[k]['start']/60+d
                    c.seek(round(t/stream.time_base),stream=stream)
                    frame=next(r for r in c.decode(stream) if r.time>=t-.001)
                    g.paste(frame.to_image().resize((400,225)),(400*(j%4),225*(j//4)))
                    j+=1
            g.save(OUT/f'review{page}.jpg',quality=95)
if __name__=='__main__':
    if 'gallery' in sys.argv:gallery()
    else:
        check_script()
        movie()
        check_orbit()
        gallery()
