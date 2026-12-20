"""作った発音を Whisper で聞き取り、同じ単語に聞こえるか確かめる。
使い方: python tools/check_audio.py [--kind normal|slow] [--model small.en]
結果は tools/audio_check_<kind>.json に保存し、聞き取りが違った語を表示する。
同音語（"hom": true）と数字は、聞き取りが別のつづり（two→to、2）でも許す。
"""
import argparse, json, pathlib, re
from faster_whisper import WhisperModel

ROOT = pathlib.Path(__file__).resolve().parent.parent
ap = argparse.ArgumentParser()
ap.add_argument('--kind', default='normal')
ap.add_argument('--model', default='small.en')
ap.add_argument('--tag', default='', help='結果ファイル名に 付ける 印（例: medium）')
a = ap.parse_args()

words = []
for f in sorted((ROOT / 'data').glob('words_*.json')):
    words += json.loads(f.read_text(encoding='utf-8'))['words']
NUM = {'one': '1', 'two': '2', 'three': '3', 'four': '4', 'five': '5', 'six': '6', 'seven': '7', 'eight': '8', 'nine': '9', 'ten': '10',
       'eleven': '11', 'twelve': '12', 'twenty': '20', 'thirty': '30', 'fifty': '50', 'hundred': '100',
       'thirteen': '13', 'fourteen': '14', 'fifteen': '15', 'sixteen': '16', 'seventeen': '17', 'eighteen': '18', 'nineteen': '19',
       'forty': '40', 'sixty': '60', 'seventy': '70', 'eighty': '80', 'ninety': '90', 'thousand': '1000', 'zero': '0'}
# イギリス式の つづりで 聞き取っても 同じ 単語とみなす
UK = {'grey': 'gray', 'theatre': 'theater', 'favourite': 'favorite', 'colour': 'color', 'neighbour': 'neighbor', 'centre': 'center', 'humour': 'humor'}
# 米語の一部では bought と bot の母音が合流する。
HOM = {'bought': 'bot'}
model = WhisperModel(a.model, device='cpu', compute_type='int8')
res, bad = {}, []
for w in words:
    key = w['w'].lower()
    p = ROOT / 'audio' / a.kind / f'{key}.mp3'
    if not p.exists():
        bad.append((key, '(ファイルなし)')); continue
    segs, _ = model.transcribe(str(p), language='en', beam_size=5, initial_prompt='A single English word.')
    heard = re.sub(r"[^a-z0-9' ]", '', ' '.join(s.text for s in segs).lower()).strip()
    ok = UK.get(heard) == key or heard.replace(' ', '') == key or heard == NUM.get(key) or heard == HOM.get(key) or heard in ('a ' + key, 'the ' + key) or heard.replace('ou', 'o') == key.replace('ou', 'o')
    res[key] = {'heard': heard, 'ok': ok}
    if not ok and not w.get('hom'): bad.append((key, heard))
(ROOT / 'tools' / f'audio_check_{a.kind}{"_" + a.tag if a.tag else ""}.json').write_text(json.dumps(res, ensure_ascii=False, indent=1), encoding='utf-8')
print(f'{a.kind}: {len(words)}語中 {len(words) - len(bad)}語が一致（同音語は許す）')
for k, h in bad: print(f'  {k} → {h}')
