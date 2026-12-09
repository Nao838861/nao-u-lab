"""聞き取りが合わない単語について、声と書き方の候補を作り、Whisper（small.en と medium.en の両方）が正しく聞き取れる候補を選ぶ。
af_heart を優先し、だめなら ほかの女性の声へ。選んだものを audio/normal と audio/slow に置き、tools/audio_pick.json に記録する。
使い方: python tools/pick_audio.py --words fish,fox,...   （省略時は audio_check_normal.json で不一致の語）
"""
import argparse, json, pathlib, re, subprocess, tempfile
import numpy as np, soundfile as sf
from kokoro import KPipeline
from faster_whisper import WhisperModel

ROOT = pathlib.Path(__file__).resolve().parent.parent
ap = argparse.ArgumentParser(); ap.add_argument('--words', default=''); ap.add_argument('--from', dest='src', default='audio_check_normal.json'); a = ap.parse_args()
W = {}
for f in sorted((ROOT / 'data').glob('words_*.json')):
    for w in json.loads(f.read_text(encoding='utf-8'))['words']: W[w['w'].lower()] = w
if a.words: targets = [x.lower() for x in a.words.split(',') if x]
else:
    chk = json.loads((ROOT / 'tools' / a.src).read_text(encoding='utf-8'))
    targets = [k for k, v in chk.items() if not v['ok'] and not W[k].get('hom')]
SR = 24000
pipes = {'a': KPipeline(lang_code='a', repo_id='hexgrad/Kokoro-82M')}
models = [WhisperModel(m, device='cpu', compute_type='int8') for m in ('small.en', 'medium.en')]
NUM = {'one': '1', 'two': '2', 'three': '3', 'four': '4', 'five': '5', 'six': '6', 'seven': '7', 'eight': '8', 'nine': '9', 'ten': '10',
       'eleven': '11', 'twelve': '12', 'twenty': '20', 'thirty': '30', 'fifty': '50', 'hundred': '100',
       'thirteen': '13', 'fourteen': '14', 'fifteen': '15', 'sixteen': '16', 'seventeen': '17', 'eighteen': '18', 'nineteen': '19',
       'forty': '40', 'sixty': '60', 'seventy': '70', 'eighty': '80', 'ninety': '90', 'thousand': '1000', 'zero': '0'}

def synth(voice, text, speed):
    y = np.concatenate([aud.numpy() if hasattr(aud, 'numpy') else aud for _, _, aud in pipes['a'](text, voice=voice, speed=speed)])
    idx = np.where(np.abs(y) > 0.002)[0]
    if len(idx): y = y[max(0, idx[0] - int(SR * .08)): idx[-1] + int(SR * .15)]
    pad = np.zeros(int(SR * .05), dtype=y.dtype); return np.concatenate([pad, y, pad])
def heard(m, path):
    t = ' '.join(s.text for s in m.transcribe(str(path), language='en', beam_size=5, initial_prompt='A single English word.')[0]).lower()
    return re.sub(r"[^a-z0-9 ]", '', t).strip()
def passes(key, path):
    hs = [heard(m, path) for m in models]
    good = all(h in (key, NUM.get(key), 'a ' + key, 'the ' + key) or h.replace('ou', 'o') == key for h in hs)
    return good, hs
def mp3(y, path):
    path.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.NamedTemporaryFile(suffix='.wav', delete=False) as t: tmp = t.name
    sf.write(tmp, y, SR); subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', tmp, '-ac', '1', '-b:a', '48k', str(path)], check=True); pathlib.Path(tmp).unlink()

log_p = ROOT / 'tools' / 'audio_pick.json'
log = json.loads(log_p.read_text(encoding='utf-8')) if log_p.exists() else {}
tmpdir = pathlib.Path(tempfile.mkdtemp())
for key in targets:
    w = W[key]; base = w.get('say', w['w'])
    cands = []
    for voice in ('af_heart', 'af_bella', 'af_sarah', 'af_nicole'):
        texts = [base] if base.startswith('[') else [base, base.capitalize() + '.', base + '!']
        cands += [(voice, t) for t in texts]
    chosen = None; tried = []
    for voice, text in cands:
        y = synth(voice, text, 1.0); p = tmpdir / f'{key}.mp3'; mp3(y, p)
        good, hs = passes(key, p); tried.append([voice, text, hs])
        if good: chosen = (voice, text); break
    if chosen:
        voice, text = chosen
        mp3(synth(voice, text, 1.0), ROOT / 'audio' / 'normal' / f'{key}.mp3')
        mp3(synth(voice, text, .72), ROOT / 'audio' / 'slow' / f'{key}.mp3')
    log[key] = {'voice': chosen[0] if chosen else None, 'text': chosen[1] if chosen else None, 'tried': tried}
    print(key, '->', chosen or ('なし', tried[-1][2]), flush=True)
    log_p.write_text(json.dumps(log, ensure_ascii=False, indent=1), encoding='utf-8')
print('ok', sum(1 for k in targets if log[k]['voice']), '/', len(targets))
