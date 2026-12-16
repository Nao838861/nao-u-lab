"""台本の台詞単位で音声をキャッシュ。映像と同じ60Hzの台本を作る。"""
from pathlib import Path
import json, hashlib, subprocess as sp, concurrent.futures, time, wave, sys
import numpy as np
ROOT=Path(__file__).resolve().parent
OUT=ROOT/'out'/'v13'
CACHE=OUT/'voice'
RATE=48000
def read():
    scenes={}
    for row in (ROOT/'台本.txt').read_text(encoding='utf8').splitlines():
        if row.startswith('@'):
            key=row[1:]; scenes[key]=[]
        elif row.startswith('-'):
            scenes[key].append(('',float(row[1:])))
        elif row and not row.startswith('#'):
            line,_,gap=row.partition('~')
            scenes[key].append((line,float(gap or .20)))
    return scenes

def speech(line,speed='+8%'):
    text=line.replace('|','')
    for word,s in [('4,418','よんせんよんひゃくじゅうはち'),('MAX','マックス'),('VBLANK','ブイブランク'),('8×8','はちかけるはち'),('BG','ビージー'),('VRAM','ブイラム'),('PRG','ピーアールジー'),('CHR','キャラ'),('ROM','ロム'),('KB','キロバイト'),('MB','メガバイト'),('42番','よんじゅうにばん'),('1組','ひとくみ'),('60Hz','ろくじゅうヘルツ'),('1個','いっこ'),('BANK A','バンクエー'),('BANK B','バンクビー'),('R-TYPE','アールタイプ'),('MMC5','エムエムシーファイブ'),('ExRAM','イーエックスラム'),('CPU','シーピーユー'),('1.72','いってんななに'),('1.3','いってんさん'),('2.6','にてんろく'),('1面','いちめん'),('2面','にめん'),('1周','いっしゅう'),('1秒','いちびょう'),('1フレーム','いちフレーム'),('1ドット','いちドット'),('1コマ','ひとコマ'),('1マス','ひとマス'),('1バイト','いちバイト'),('1回','いっかい'),('4色','よんしょく'),('1枚','いちまい'),('3倍','さんばい'),('4通り','よんとおり'),('4分の1','よんぶんのいち'),('何マス','なんマス'),('胴体','どうたい')]:
        text=text.replace(word,s)
    voice='ja-JP-NanamiNeural'
    p=CACHE/(hashlib.sha256((voice+speed+text).encode()).hexdigest()[:16]+'.wav')
    if not p.is_file():
        for i in range(5):
            try:
                sp.run(['edge-tts','--voice',voice,'--rate='+speed,'--text',text,'--write-media',p.with_suffix('.mp3')],check=True,timeout=55,capture_output=True)
                pcm=np.frombuffer(sp.check_output(['ffmpeg','-v','error','-i',p.with_suffix('.mp3'),'-ar','48000','-ac','1','-f','s16le','-']),dtype='<i2')
                a=np.flatnonzero(abs(pcm)>220)
                pcm=pcm[max(0,a[0]-3200):a[-1]+5300]
                assert len(pcm)>13500
                with wave.open(str(p),'wb') as w:
                    w.setparams((1,2,RATE,0,'NONE','NONE'));w.writeframes(pcm.tobytes())
                break
            except Exception as exc:
                if i==4: raise
                time.sleep(1+i*2)
    with wave.open(str(p)) as w:
        return p.name,(w.getnframes()+799)//800

def narration(line):
    # 比較用の冒頭と同じ声とテンポ。無音の間隔は速度変更に含めない。
    src,_=speech(line)
    path=CACHE/('x110-'+src)
    if not path.is_file():
        sp.run(['ffmpeg','-v','error','-y','-i',CACHE/src,'-af','atempo=1.1',path],check=True)
    with wave.open(str(path),'rb') as w:
        return path.name,(w.getnframes()+799)//800

def generate():
    CACHE.mkdir(exist_ok=True,parents=True)
    scenes=read()
    with concurrent.futures.ThreadPoolExecutor(4) as pool:
        tasks={line:pool.submit(narration,line) for line in dict.fromkeys(t for rows in scenes.values() for t,_ in rows if t)}
        timeline={};total=0
        for name,rows in scenes.items():
            t=8;sub=[]
            for line,gap in rows:
                if line:
                    file,n=tasks[line].result()
                    sub.append(dict(start=t,end=t+n,text=line,file=file));t+=n
                t+=round(gap*60)
            if name=="open":
                assert t+8<=1800
                t=1792
            timeline[name]=dict(start=total,n=t+8,lines=sub)
            print(name,round(total/60,1),round(t/60,1),flush=True)
            total+=t+8
        (OUT/'timing.json').write_text(json.dumps(timeline,ensure_ascii=False,indent=1),encoding='utf8')
    print('total',total/60)

if __name__=='__main__':generate()
