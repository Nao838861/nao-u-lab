"""本編と抜粋を読み返して音、章、字幕、画面の対応を点検する。"""
from finish import *
from sections import parts
import re
def verify():
    with (HERE/'台本.txt').open(encoding='utf8') as text:
        words=[x.strip().split('~')[0] for x in text if x.strip() and x[0] not in '@-#']
    assert [l['text'] for d in T.values() for l in d['lines']]==words
    caption=MAIN.with_suffix('.srt').read_text(encoding='utf8')
    # 前稿のSRTが紛れても、文面が同じだけでは合格にしない。
    cues=caption.strip().split('\n\n')
    timings=[(s['start']+l['start'],s['start']+l['end'])
             for s in T.values() for l in s['lines']]
    assert len(cues)==len(timings)==len(words)
    previous_end=0
    for i,(cue,word,(a,b)) in enumerate(zip(cues,words,timings),1):
        assert previous_end<=a<b<=END
        assert cue.splitlines()==[str(i),m.stamp(a)+' --> '+m.stamp(b),*word.split('|')],i
        previous_end=b
    assert not re.search(r'KiB|Mbit|前編|後編|ファミコン実機',caption)
    assert all(s in caption for s in ['26マス','3マス','4,418','39枚','624バイト','37マス','56 KB','5コマ目','18枚','11枚','768 KB','2面','3面'])
    assert '上下の白い爪' in caption and '爪の白は' in caption and 'この白を' not in caption
    colors=''.join(l['text'] for l in T['palette']['lines'])
    assert all(w in colors for w in ('MMC5','8×8ドットのタイル1枚ごと','MMC3','ハードの制約','4枚が同じパレット'))
    recap=''.join(l['text'] for l in T['bank']['lines'])
    assert all(w in recap for w in ('16,384種類','4通り','3フレーム','ExRAMを200マス以上'))
    assert [len(row) for row in json.loads((PRE/'demo/waves.json').read_text())]==[69,68,68]
    assert '輪を回すだけなら、VRAMは1バイトも書き換えません。' in caption
    assert 'パッドの入力' not in caption and '1面まるごと' in caption
    data=json.loads((WORK/'cells.json').read_text())
    assert len(data['same'])==34 and data['add']==[[110,112],[110,120],[110,128]] and data['erase']==[[174,128]]
    assert len(log())==26 and len(parts())==39
    chapters=json.loads(sp.check_output(['ffprobe','-v','error','-show_chapters','-of','json',MAIN]))['chapters']
    assert len(chapters)==len(CH)
    for c,(k,title) in zip(chapters,CH):
        assert c['tags']['title']==title and abs(float(c['start_time'])-T[k]['start']/60)<.002
    for name,n in [(MAIN,END),('Opening.mp4',T['green']['start']),('Colors.mp4',T['approach']['start']-T['glow']['start']),('Bridge.mp4',T['edge']['start']-T['choose']['start']),('Delta.mp4',T['cost']['start']-T['delta']['start']),('Ring.mp4',T['last']['start']-T['ring']['start']),('Palette.mp4',T['cost']['start']-T['broken']['start']),('Ending.mp4',END-T['kill']['start'])]:
        with av.open(str(DEST/name)) as c:
            v,a=c.streams.video[0],c.streams.audio[0]
            print(name,v.frames,n,float(a.duration*a.time_base)-n/60,flush=True)
            assert (v.width,v.height,v.average_rate,v.frames)==(1920,1080,60,n)
            assert abs(float(a.duration*a.time_base)-n/60)<.055
    audio=np.frombuffer(sp.check_output(['ffmpeg','-v','error','-xerror','-i',MAIN,'-map','0:a','-ar','48000','-ac','1','-f','f32le','-']),'<f4')
    ref,_=m.voice();checks=[]
    for k,s in T.items():
        for l in s['lines']:
            a=slice((s['start']+l['start'])*800,(s['start']+l['end'])*800)
            x,y=ref[a],audio[a]
            checks.append((float(x@y/np.sqrt((x@x)*(y@y))),k,l['start']))
    print('音声',len(checks),'最小相関',min(checks),'peak',abs(audio).max(),flush=True)
    assert min(checks)[0]>.7 and abs(audio).max()<1
    with av.open(str(MAIN)) as c:
        v=c.streams.video[0]
        targets={s['start']+(l['start']+l['end'])//2:(k,i) for k,s in T.items() for i,l in enumerate(s['lines'])}
        samples=0;sheet=Image.new('RGB',(1440,810))
        for j,frame in enumerate(c.decode(v)):
            if j%5000==0:print('decode',j,flush=True)
            assert abs(frame.time-j/60)<.002,j
            if j not in targets:continue
            k,i=targets[j]
            im=frame.to_image()
            assert np.std(im.crop((0,0,1920,900)))>10,(k,i)
            sheet.paste(im.resize((360,202)),((samples%4)*360,(samples%16//4)*202))
            samples+=1
            if samples%16==0 or samples==len(targets):
                sheet.save(WORK/f'check{(samples-1)//16}.jpg',quality=96)
                sheet=Image.new('RGB',sheet.size)
        assert j+1==END and samples==len(targets)
    print('全編確認',END,len(T),samples)
if __name__=='__main__':
    verify()
