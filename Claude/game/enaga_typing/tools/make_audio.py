"""単語の発音を Kokoro（アメリカ英語・女性の声）で作り、audio/normal と audio/slow に mp3 で置く。
使い方: python tools/make_audio.py [--voice af_heart] [--only dog,cat] [--force]
読み方が2つある語は words_*.json の "say"（misaki の [語](/発音/) 書式）で読みを指定する。
"""
import argparse, json, pathlib, subprocess, sys, tempfile
import numpy as np, soundfile as sf
from kokoro import KPipeline

ROOT = pathlib.Path(__file__).resolve().parent.parent
ap = argparse.ArgumentParser()
ap.add_argument('--voice', default='af_heart')
ap.add_argument('--only', default='')
ap.add_argument('--force', action='store_true')
ap.add_argument('--out', default=str(ROOT / 'audio'))
a = ap.parse_args()

words = []
for f in sorted((ROOT / 'data').glob('words_*.json')):
    words += json.loads(f.read_text(encoding='utf-8'))['words']
only = {w.lower() for w in a.only.split(',') if w}
pipe = KPipeline(lang_code='a', repo_id='hexgrad/Kokoro-82M')
SR = 24000

def synth(text, speed):
    chunks = [aud.numpy() if hasattr(aud, 'numpy') else aud for _, _, aud in pipe(text, voice=a.voice, speed=speed)]
    y = np.concatenate(chunks)
    # 前後の無音だけを切る。f・s・ch・th のような 小さい子音を 削らないよう、しきい値は 低く、前後に 余白を 残す
    idx = np.where(np.abs(y) > 0.002)[0]
    if len(idx): y = y[max(0, idx[0] - int(SR * .08)): idx[-1] + int(SR * .15)]
    pad = np.zeros(int(SR * .05), dtype=y.dtype)
    return np.concatenate([pad, y, pad])

def save_mp3(y, path):
    path.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.NamedTemporaryFile(suffix='.wav', delete=False) as t: tmp = t.name
    sf.write(tmp, y, SR)
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', tmp, '-ac', '1', '-b:a', '48k', str(path)], check=True)
    pathlib.Path(tmp).unlink()

out = pathlib.Path(a.out)
n = 0
for w in words:
    key = w['w'].lower()
    if only and key not in only: continue
    text = w.get('say', w['w'])
    for kind, speed in (('normal', 1.0), ('slow', 0.72)):
        p = out / kind / f'{key}.mp3'
        if p.exists() and not a.force: continue
        save_mp3(synth(text, speed), p)
    n += 1
    if n % 25 == 0: print(n, 'words', flush=True)
print('done', n, file=sys.stderr)
