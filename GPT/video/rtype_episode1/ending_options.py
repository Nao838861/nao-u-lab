"""本編はそのままに、ボス撃破後のひと言を同じ実機映像と声で試聴する。"""
from concurrent.futures import ThreadPoolExecutor
import subprocess as sp
import sys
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
# 一言目はCで固定。最後の二つは、従来案との比較用。
FOLLOW = {
    'screen': 'でも、ファミコンでこの画面が見たかったんです。',
    'rom': 'ちなみに、ROMの空きは、1バイトも増えません。',
    'boss': '作った側としては、|もうちょっと粘ってほしいところです。',
    'clear': IDEAS['A'],
    'bg': IDEAS['B'],
}
# 試聴用の元映像と音声は、挨拶をまだ入れていないv7を使う。
BASE = OUT.parent / 'v7'
DEST = BASE / 'closing'
START = 8 * 60
def add_line(key,line,audio,start=None):
    file,n=narration(line)
    sr,a=wavfile.read(CACHE/file)
    assert sr==RATE
    # 単独版では語尾を合わせ、二言版では画面に合わせて読み始めを指定する。
    if start is None:start=round(20.45*60)-n
    end=start+n
    assert end<=round(22.5*60)
    assert start>13.4*60
    sos=signal.butter(2,85,'highpass',fs=RATE,output='sos')
    a=normalize(signal.sosfilt(sos,a.astype(float)/32768),-18.4)
    a=fade(.82*np.tanh(a/.82),.012,.018)
    i=start*800
    j=i+len(a)
    part=audio[i-12000:j+12000]
    duck=np.interp(np.arange(len(part)),[0,12000,len(part)-12000,len(part)-1],[1,.26,.26,1])
    dry=np.arctanh(part/.94)/1.45*duck
    dry[12000:-12000]+=a
    part[:]=.94*np.tanh(dry*1.45)
    f.canvas=f.Image.new('RGB',(1920,157),'#060c15')
    parts=line.split('|')
    for row,text in enumerate(parts):
        f.mid(960,66+(row-(len(parts)-1)/2)*54,text,44,f.C,1750)
    f.canvas.save(DEST/(key+'.png'))
    print(key,'voice',start/60,end/60,line,flush=True)
    return key,start,end

def prepare(key,source,pairs):
    audio=source.copy()
    if pairs:
        # 撃破音のあとに尻尾のひと言。語尾から約1秒空けて、クリア表示に二言目を重ねる。
        cues=[add_line('tail',IDEAS['C'],audio,852),add_line(key,FOLLOW[key],audio,1134)]
        assert cues[0][2]+45<=cues[1][1]
    else:
        cues=[add_line(key,IDEAS[key],audio)]
    wavfile.write(DEST/(key+'.wav'),RATE,(fade(audio[START*800:],.06,.05)*32767).astype('<i2'))
    return key,cues

def encode(task):
    key,cues=task
    inputs=[]
    filters=[]
    for i,(name,start,end) in enumerate(cues,1):
        inputs.extend(['-i',DEST/(name+'.png')])
        prev='0:v' if i==1 else f'v{i-1}'
        filters.append(f"[{prev}][{i}:v]overlay=0:923:enable='between(n,{start-START-3},{end-START+6})'[v{i}]")
    filters.append(f'[v{len(cues)}]scale=1280:720[v]')
    sp.run(['ffmpeg','-y','-v','error','-ss',str(START/60),'-i',BASE/'clear.mp4',
        *inputs,'-i',DEST/(key+'.wav'),'-filter_complex',';'.join(filters),
        '-map','[v]','-map',f'{len(cues)+1}:a','-c:v','libx264','-threads','4','-preset','veryfast',
        '-crf','17','-pix_fmt','yuv420p','-c:a','aac','-b:a','192k','-movflags','+faststart',
        DEST/(key+'.mp4')],check=True)
    with f.av.open(str(DEST/(key+'.mp4'))) as c:
        assert c.streams.video[0].frames==f.T['clear']['n']-START
        assert abs(c.streams.audio[0].duration*c.streams.audio[0].time_base-(f.T['clear']['n']-START)/60)<.03

if __name__=='__main__':
    pairs='--pairs' in sys.argv
    if pairs:DEST=DEST/'pairs'
    DEST.mkdir(exist_ok=True)
    sr,data=wavfile.read(BASE/'mix.wav',mmap=True)
    assert sr==RATE
    source=data[800*f.T['clear']['start']:].astype(float)/32767
    tasks=[prepare(k,source,pairs) for k in (FOLLOW if pairs else IDEAS)]
    with ThreadPoolExecutor(3) as pool:
        list(pool.map(encode,tasks))
