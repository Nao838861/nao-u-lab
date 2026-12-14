"""本編はそのままに、ボス撃破後のひと言を同じ実機映像と声で試聴する。"""
from concurrent.futures import ThreadPoolExecutor
import subprocess as sp
import numpy as np
from scipy.io import wavfile
from scipy import signal
import film as f
from voice import CACHE, narration, OUT, RATE
from mix import fade, normalize

IDEAS = {
    'A': 'と、ここまでやって、ようやく一面クリアです。',
    'B': 'この一面、いちばん働いたのは、|背景かもしれません。',
    'C': 'あれだけ苦労して動かした尻尾も、|消えるときは一瞬ですね。',
}
DEST = OUT / 'closing'
START = 8 * 60
def prepare(key,source):
    line=IDEAS[key]
    file,n=narration(line)
    sr,a=wavfile.read(CACHE/file)
    assert sr==RATE
    # STAGE 1 CLEARED の表示をまたぐように語尾を合わせる。
    end=round(20.45*60)
    start=end-n
    assert start>13.4*60
    sos=signal.butter(2,85,'highpass',fs=RATE,output='sos')
    a=normalize(signal.sosfilt(sos,a.astype(float)/32768),-18.4)
    a=fade(.82*np.tanh(a/.82),.012,.018)
    audio=source.copy()
    i=start*800
    j=i+len(a)
    part=audio[i-12000:j+12000]
    duck=np.interp(np.arange(len(part)),[0,12000,len(part)-12000,len(part)-1],[1,.26,.26,1])
    dry=np.arctanh(part/.94)/1.45*duck
    dry[12000:-12000]+=a
    part[:]=.94*np.tanh(dry*1.45)
    wavfile.write(DEST/(key+'.wav'),RATE,(fade(audio[START*800:],.06,.05)*32767).astype('<i2'))
    f.canvas=f.Image.new('RGB',(1920,157),'#060c15')
    parts=line.split('|')
    for row,text in enumerate(parts):
        f.mid(960,66+(row-(len(parts)-1)/2)*54,text,44,f.C,1750)
    f.canvas.save(DEST/(key+'.png'))
    print(key,'voice',start/60,end/60,line,flush=True)
    return key,start,end

def encode(task):
    key,start,end=task
    overlay=f"[0:v][1:v]overlay=0:923:enable='between(n,{start-START-3},{end-START+6})',scale=1280:720[v]"
    sp.run(['ffmpeg','-y','-v','error','-ss',str(START/60),'-i',OUT/'clear.mp4',
        '-i',DEST/(key+'.png'),'-i',DEST/(key+'.wav'),'-filter_complex',overlay,
        '-map','[v]','-map','2:a','-c:v','libx264','-threads','4','-preset','veryfast',
        '-crf','17','-pix_fmt','yuv420p','-c:a','aac','-b:a','192k','-movflags','+faststart',
        DEST/(key+'.mp4')],check=True)
    with f.av.open(str(DEST/(key+'.mp4'))) as c:
        assert c.streams.video[0].frames==f.T['clear']['n']-START
        assert abs(c.streams.audio[0].duration*c.streams.audio[0].time_base-(f.T['clear']['n']-START)/60)<.03

if __name__=='__main__':
    DEST.mkdir(exist_ok=True)
    sr,data=wavfile.read(OUT/'mix.wav',mmap=True)
    assert sr==RATE
    source=data[800*f.T['clear']['start']:].astype(float)/32767
    tasks=[prepare(k,source) for k in IDEAS]
    with ThreadPoolExecutor(3) as pool:
        list(pool.map(encode,tasks))
