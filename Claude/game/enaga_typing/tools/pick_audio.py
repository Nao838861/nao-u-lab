"""聞き取りが合わない単語について、af_heart で書き方の候補を作り、Whisper（small.en と medium.en）で確認する。
選んだものを audio/normal と audio/slow に置き、tools/audio_pick.json に記録する。
使い方: python tools/pick_audio.py --words fish,fox,...   （省略時は audio_check_normal.json で不一致の語）
"""
import argparse, json, pathlib, re, tempfile
from kokoro import KPipeline
from faster_whisper import WhisperModel
from make_audio import SPEEDS, VOICE, save_mp3, synth

ROOT = pathlib.Path(__file__).resolve().parent.parent
ap = argparse.ArgumentParser(); ap.add_argument('--words', default=''); ap.add_argument('--from', dest='src', default='audio_check_normal.json'); a = ap.parse_args()
W = {}
for f in sorted((ROOT / 'data').glob('words_*.json')):
    for w in json.loads(f.read_text(encoding='utf-8'))['words']: W[w['w'].lower()] = w
if a.words: targets = [x.lower() for x in a.words.split(',') if x]
else:
    chk = json.loads((ROOT / 'tools' / a.src).read_text(encoding='utf-8'))
    targets = [k for k, v in chk.items() if not v['ok'] and not W[k].get('hom')]
pipe = KPipeline(lang_code='a', repo_id='hexgrad/Kokoro-82M')
models = [WhisperModel(m, device='cpu', compute_type='int8') for m in ('small.en', 'medium.en')]
NUM = {'one': '1', 'two': '2', 'three': '3', 'four': '4', 'five': '5', 'six': '6', 'seven': '7', 'eight': '8', 'nine': '9', 'ten': '10',
       'eleven': '11', 'twelve': '12', 'twenty': '20', 'thirty': '30', 'fifty': '50', 'hundred': '100',
       'thirteen': '13', 'fourteen': '14', 'fifteen': '15', 'sixteen': '16', 'seventeen': '17', 'eighteen': '18', 'nineteen': '19',
       'forty': '40', 'sixty': '60', 'seventy': '70', 'eighty': '80', 'ninety': '90', 'thousand': '1000', 'zero': '0'}
HOM = {'bought': 'bot'}

def heard(m, path):
    t = ' '.join(s.text for s in m.transcribe(str(path), language='en', beam_size=5, initial_prompt='A single English word.')[0]).lower()
    return re.sub(r"[^a-z0-9 ]", '', t).strip()
def passes(key, path):
    hs = [heard(m, path) for m in models]
    good = any(h.replace(' ', '') == key or h in (NUM.get(key), HOM.get(key), 'a ' + key, 'the ' + key) or h.replace('ou', 'o') == key for h in hs)
    return good, hs
log_p = ROOT / 'tools' / 'audio_pick.json'
log = json.loads(log_p.read_text(encoding='utf-8')) if log_p.exists() else {}
tmpdir = pathlib.Path(tempfile.mkdtemp())
replaced = 0
for key in targets:
    w = W[key]; base = w.get('say', w['w'])
    texts = [base, base + '.', base + '!', base + '?', base + ',']
    if not base.startswith('['): texts.insert(2, base.capitalize() + '.')
    candidates = [(text, None) for text in texts]
    candidates += [(f'Ready. {base}.', key), (f'Next: {base}.', key), (f'Listen. {base}!', key)]
    chosen = None; tried = []
    for text, isolate in candidates:
        try:
            clips = {kind: synth(pipe, text, VOICE, speed, isolate) for kind, speed in SPEEDS.items()}
        except ValueError as error:
            print(error, flush=True)
            continue
        p = tmpdir / f'{key}.mp3'
        save_mp3(clips['normal'], p)
        normal_ok, normal_heard = passes(key, p)
        save_mp3(clips['slow'], p)
        slow_ok, slow_heard = passes(key, p)
        tried.append([VOICE, text, normal_heard, slow_heard])
        if normal_ok and slow_ok:
            chosen = text
            for kind, y in clips.items():
                save_mp3(y, ROOT / 'audio' / kind / f'{key}.mp3')
            log[key] = {'voice': VOICE, 'text': text, 'isolate': isolate is not None, 'tried': tried}
            replaced += 1
            break
    if not chosen:
        log.setdefault(key, {'voice': None, 'text': None})['tried'] = tried
    print(key, '->', chosen or 'なし', flush=True)
    log_p.write_text(json.dumps(log, ensure_ascii=False, indent=1), encoding='utf-8')
print('ok', replaced, '/', len(targets))
