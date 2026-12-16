"""ナレーション・録画音・短いオリジナル伴奏を合成。章と字幕を同梱する。"""
from film import T, OUT, V, chapters, av
from voice import CACHE
import subprocess as sp
import numpy as np
from scipy import signal
from scipy.io import wavfile
import sys, json
RATE=48000
frames=sum(x['n'] for x in T.values())
count=frames*800
def samples(s):return int(round(s*RATE))
def seconds(k):return T[k]['start']/60
def cue(k,i):return seconds(k)+T[k]['lines'][i]['start']/60
def length(k):return T[k]['n']/60
def amp(db):return 10**(db/20)
def normalize(a,db):
    return a*(amp(db)/max(1e-5,np.mean(a**2)**.5))
def put(dst,t,a):
    j=samples(t);n=min(len(dst)-j,len(a))
    dst[j:j+n]+=a[:n]
def fade(a,s=.06,e=.15):
    for sl,n in ((a,s),(a[::-1],e)):
        z=min(samples(n),len(a));sl[:z]*=np.linspace(0,1,z)
    return a
def voice():
    out=np.zeros(count,np.float32)
    keyframes=np.zeros(frames+1,np.float32)
    sos=signal.butter(2,85,'highpass',fs=RATE,output='sos')
    for k,d in T.items():
        for l in d['lines']:
            sr,a=wavfile.read(CACHE/l['file']);assert sr==RATE
            a=signal.sosfilt(sos,a.astype(float)/32768)
            a=normalize(a,-18.4)
            a=.82*np.tanh(a/.82)
            s=d['start']+l['start'];e=d['start']+l['end']
            assert len(a)<=800*(e-s)
            put(out,s/60,fade(a,.012,.018))
            keyframes[max(0,s-5):e+11]=1
    kf=np.convolve(keyframes,np.hanning(24)/np.hanning(24).sum(),'same')
    return out,np.interp(np.arange(count,dtype=np.float32)/800,np.arange(len(kf)),kf).astype(np.float32)
def recording(bed,p,k,start,offset=0,duration=None,vol=-20):
    duration=duration or length(k)-offset
    a=np.frombuffer(sp.check_output(['ffmpeg','-loglevel','error','-i',p,'-vn','-ac','1','-ar',str(RATE),'-f','f32le','-']),dtype='<f4')
    a=a[samples(start):samples(start+duration)]
    assert len(a)>RATE*(duration-.08),(k,duration,len(a)/RATE)
    put(bed,seconds(k)+offset,fade(normalize(a,vol),.055,min(.55,duration*.09)))
def note(a,t,n,len_s,db,kind=0):
    x=np.arange(samples(len_s))/RATE
    f=440*2**((n-69)/12)
    ph=2*np.pi*f*x
    if kind==0:s=np.sin(ph)+.24*np.sin(2*ph)+.16*np.sin(3*ph)
    if kind==1:s=np.sin(ph+.68*np.sin(ph*2.005))+.18*np.sin(ph*3.01)
    if kind==2:s=np.sin(ph)+.3*np.sin(ph*.5)+.17*np.sin(ph*1.5)
    a0=s*np.exp(-x*(3.3 if kind==1 else 1.65)/len_s)
    put(a,t,fade(a0*amp(db),.006 if kind!=2 else .12,.06))
def score(bed):
    # 4小節のベースと、間を空けた短い分散和音。章ごとに音域・速度を替える。
    for j,(first,last,bpm,base) in enumerate([('vblank','bank',104,38),('bank','result',108,35),('duel','rings',108,35),('rings','ringplay',117,40),('tailpose','cost',91,38),('bill','clear',108,41)]):
        a,b=seconds(first),seconds(last);beat=60/bpm
        for i,t in enumerate(np.arange(a,b,beat*4)):
            chord=([0,7,14,15],[-4,3,7,12],[-2,5,10,14],[-5,2,7,14])[(i+j)%4]
            if b-t<beat*2:continue
            for pos,n in [(0,0),(2.5,1)]:
                if t+(pos+1.7)*beat<b:note(bed,t+pos*beat,base+chord[n],beat*1.64,-27,2)
            for u,n in enumerate([1,2,3,2,1,3,2,1]):
                if (i+u)%5==0 or (u>3 and j in [1,3,5]):continue
                when=t+beat*.5*u
                if when+beat<b:
                    note(bed,when,base+12+chord[n],beat*.88,-32.5,1)
                    note(bed,when+beat*.75,base+12+chord[n],beat*.66,-43,1)
    for k,ids in [('swap',[0,2]),('gap',[1,6]),('period',[4]),('scan',[1,2]),('switch',[0,1]),('answer',[2,3,5])]:
        for j,i in enumerate(ids):note(bed,cue(k,i)-.078,[76,79,83,88][j],.22,-27,0)
    for i in range(3):
        note(bed,[cue('swap',0)+240/60,cue('swap',1)+191/60,cue('swap',3)][i],64+i*3,.15,-28,0)
    for i in range(3):
        note(bed,cue('gap',2)+183/60+i*.07,76-5*i,.22,-24,1)
        note(bed,cue('swap',3)+142/60+i*.07,72+4*i,.23,-25,1)
    for j,step in enumerate((42,152,236,313)):
        note(bed,cue('answer',3)+step/60,64+3*j,.26,-31,1)
    for i in range(3):note(bed,24.85+i*.085,[50,57,64][i],.75,-24,1)
    for i in range(6):note(bed,cue('code',1)+i*46/60,71+i,.097,-33,1)
def sound():
    out,duck=voice()
    bed=np.zeros(count,np.float32);score(bed)
    h=V/'public/video/hw_full.mp4';m=V/'public/video/mesen.mp4'
    from opening import soundtrack
    put(bed,0,soundtrack())
    for p,k,t in [(h,'ringplay',10.38),(h,'tail',69.5),(m,'cost',77)]:
        # 実機テイクの末尾はクリア音を残してフェード。
        recording(bed,p,k,t)
    recording(bed,h,'clear',88.7,duration=23.75,vol=-18)
    # クリア音を聴かせてから、冒頭の伴奏と同じ音色で短く解決。
    for j,n in enumerate([38,45,52,57,62,66]):
        note(bed,seconds('clear')+22.7+.185*j,n,3.6-.2*j,-27 if j<2 else -31,1)
    live=T['result']['lines'][4]['start']/60
    recording(bed,h,'result',53.33,offset=live+36/60)
    count_open=30*RATE
    bed[count_open:]*=1-.74*duck[count_open:]
    out+=bed
    out=fade(np.tanh(out*1.45)*.94,.08,.8)
    wavfile.write(OUT/'mix.wav',RATE,(out*32767).astype('<i2'))
    print('peak dB',20*np.log10(abs(out).max()),'rms',10*np.log10(np.mean(out*out)))
def stamp(f):
    ms=round(f*1000/60)
    return f'{ms//3600000:02}:{ms//60000%60:02}:{ms//1000%60:02},{ms%1000:03}'
def finish():
    sub=[];files=[];marks=[';FFMETADATA1','title=ファミコンで R-TYPE　その1　MMC5'];i=0
    for k,u in T.items():
        path=OUT/(k+'.mp4')
        with av.open(str(path)) as c:
            s=c.streams.video[0]
            assert (s.frames,s.average_rate,s.width,s.height)==(u['n'],60,1920,1080),k
            assert abs(s.duration*s.time_base*60-s.frames)<.01,k
        files.append("file '"+k+".mp4'")
        for l in u['lines']:
            i+=1;sub.extend([str(i),stamp(l['start']+u['start'])+' --> '+stamp(l['end']+u['start']),l['text'].replace('|','\n'),''])
    for i,(k,t) in enumerate(chapters):
        end=T[chapters[i+1][0]]['start'] if i+1<len(chapters) else frames
        marks+=['[CHAPTER]','TIMEBASE=1/60','START='+str(T[k]['start']),'END='+str(end),'title='+t]
    for f,rows in [('shots.txt',files),('chapters.txt',marks),('MMC5_13.srt',sub)]:
        (OUT/f).write_text('\n'.join(rows)+'\n',encoding='utf8')
    sp.run(['ffmpeg','-y','-loglevel','error','-f','concat','-safe','0','-i','shots.txt','-i','mix.wav','-i','chapters.txt','-map','0:v','-map','1:a','-map_metadata','2','-map_chapters','2','-c:v','copy','-c:a','aac','-b:a','192k','-movflags','+faststart','MMC5_13.mp4'],cwd=OUT,check=True)
    # 重要な実演を個別に確認できるようにする。
    excerpt('open','vblank','Title.mp4',offset=22*60)
    excerpt('bank','duel','Laser.mp4')
    excerpt('saving','recap','Docking.mp4')
    excerpt('force','recap','DockingCloseup.mp4')
    excerpt('rings','tail','Ring.mp4')
    excerpt('period','twelve','RingOrbit.mp4')
    excerpt('tick','twosets','RingBank.mp4')
    excerpt('tail','bill','Boss.mp4')
    excerpt('cost','saving','Capacity.mp4')
    excerpt('recap',None,'Ending.mp4')
    excerpt('clear',None,'Goodbye.mp4')
    excerpt('answer','saving','Patterns.mp4')
    excerpt('rom','clear','RomSize.mp4')
    print(frames,stamp(frames))

def excerpt(first,last,filename,offset=0):
    assert filename.casefold() not in {k.casefold()+'.mp4' for k in T},filename
    start=T[first]['start']+offset
    n=(T[last]['start'] if last else frames)-start
    sp.run(['ffmpeg','-y','-loglevel','error','-ss',str(start/60),'-i','MMC5_13.mp4',
            '-frames:v',str(n),'-t',str(n/60),'-map','0:v','-map','0:a','-map_chapters','-1',
            '-map_metadata','-1','-c','copy','-movflags','+faststart',filename],cwd=OUT,check=True)
if __name__=='__main__':
    if 'join' not in sys.argv:sound()
    if 'audio' not in sys.argv:finish()
