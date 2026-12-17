"""音声、台詞と同期した演出音、章と字幕を合わせて配信用MP4を作る。"""
from picture import *
import mix as m
import subprocess as sp
from scipy.io import wavfile
m.T=T
m.CACHE=WORK/'voice'
m.frames=END
m.count=END*800
DEST.mkdir(parents=True,exist_ok=True)
MAIN=DEST/'R-Type_02_MMC3.mp4'
def bedmusic(b):
    for j,(start,stop,base,bpm) in enumerate([
        ('intro','rom',38,112),('rom','trial',35,106),('tiles','broken',40,108),
        ('broken','pass',38,96),('delta','ring',40,118),('ring','last',43,111),
        ('last','kill',38,94),('total','bye',38,106)]):
        a=m.seconds(start);z=m.seconds(stop)
        if start=='intro':a+=4
        beat=60/bpm
        for i,t in enumerate(np.arange(a,z,beat*4)):
            chord=([0,7,12,16,19],[-3,4,9,12,16],[-5,2,7,11,14],[-7,0,5,9,14])[(i+j)%4]
            if t+2*beat>z:break
            m.note(b,t,base+chord[0],1.85*beat,-27,2)
            for d in [0,2.5]:
                if t+(d+1.4)*beat<z:m.note(b,t+beat*d,base+chord[1],1.3*beat,-31,2)
            for n,idx in enumerate([1,2,3,2,4,3,2,3]):
                off=t+n*.5*beat
                if off+beat>=z or (n+i)%5==0 or (n>3 and i%4==3):continue
                m.note(b,off,base+chord[idx]+12,beat*.81,-32,1)
                m.note(b,off+.7*beat,base+chord[idx]+12,beat*.71,-44,1)
    for k,idx,ns in [('intro',2,[55,62,67,71]),('freeze',2,[67,63]),('shift',1,[67]),
        ('race',2,[63,70]),('walls',2,[67,71]),('palette',3,[72,65]),('choose',2,[64,71]),
        ('broken',2,[67,62]),('fixed',2,[60,67,72]),('four',2,[67,74]),('price',2,[69,62]),
        ('red',2,[61,65]),('total',2,[65,69,72]),('wish',3,[65,72]),('wish',4,[67,74])]:
        for n,pitch in enumerate(ns):m.note(b,m.cue(k,idx)+n*.107,pitch,.48,-26,0)
    for n in range(4):
        m.note(b,m.cue('fifth',1)+n*28/60,60+n*2,.22,-27,0)
        m.note(b,m.seconds('many')+(n*87+60)/60,62+n*3,.28,-28,1)
    for n,pitch in enumerate([60,67,72]):m.note(b,m.cue('fifth',2)+n*.115,pitch,.48,-24)
    for n in range(13):m.note(b,m.seconds('tiles')+.45*n,61+n,.16,-35,1)
    for n,pitch in enumerate([50,57,62,66,69]):m.note(b,m.seconds('bye')+8.38+n*.14,pitch,2.5-n*.12,-26,1)
def audio():
    vox,duck=m.voice()
    b=np.zeros_like(vox);bedmusic(b)
    for k,t,d in [('intro',INTRO_START,INTRO_NORMAL),('trial',27.14,None),('pass',36.1,None),('last',67.38,None),('kill',BOSS_PLAY,None),('bye',97.6,8.68)]:
        m.recording(b,GAME,k,t,duration=d,vol=-20.7 if k!='kill' else -19.8)
    b*=1-.73*duck
    wave=m.fade(np.tanh((vox+b)*1.44)*.94,.07,.65)
    wavfile.write(WORK/'mix.wav',48000,(wave*32767).astype('<i2'))
def files():
    subs=[];playlist=[];chap=[';FFMETADATA1','title=ファミコンでR-TYPE　その2　MMC3で動いてしまった']
    for k,info in T.items():
        with av.open(str(WORK/(k+'.mp4'))) as c:
            s=c.streams.video[0]
            assert (s.width,s.height,s.average_rate,s.frames)==(1920,1080,60,info['n']),k
        playlist.append(f"file '{k}.mp4'")
        for l in info['lines']:
            a=info['start']
            subs.extend([str(len(subs)//4+1),m.stamp(a+l['start'])+' --> '+m.stamp(a+l['end']),l['text'].replace('|','\n'),''])
    for j,(k,title) in enumerate(CH):
        z=T[CH[j+1][0]]['start'] if j+1<len(CH) else END
        chap+=['[CHAPTER]','TIMEBASE=1/60','START='+str(T[k]['start']),'END='+str(z),'title='+title]
    for path,rows in [(WORK/'order.txt',playlist),(MAIN.with_suffix('.srt'),subs),(WORK/'chapters.txt',chap)]:
        path.write_text('\n'.join(rows)+'\n',encoding='utf8')
    return subs
def finish():
    files()
    sp.run(['ffmpeg','-v','error','-y','-f','concat','-safe','0','-i','order.txt','-i','mix.wav','-i','chapters.txt','-map','0:v','-map','1:a','-map_metadata','2','-map_chapters','2','-c:v','copy','-c:a','aac','-b:a','192k','-movflags','+faststart',MAIN],cwd=WORK,check=True)
    for a,e,name in [('intro','green','Opening'),('glow','approach','Colors'),('choose','edge','Bridge'),('ring','last','Ring'),('delta','cost','Delta'),('broken','cost','Palette'),('kill',None,'Ending')]:
        start=T[a]['start'];end=T[e]['start'] if e else END
        sp.run(['ffmpeg','-v','error','-y','-ss',str(start/60),'-i',MAIN,'-frames:v',str(end-start),'-t',str((end-start)/60),'-map','0:v','-map','0:a','-map_chapters','-1','-map_metadata','-1','-c','copy','-movflags','+faststart',DEST/(name+'.mp4')],check=True)
    print(MAIN,END,m.stamp(END))
if __name__=='__main__':
    if 'join' not in sys.argv:audio()
    if 'audio' not in sys.argv:finish()
