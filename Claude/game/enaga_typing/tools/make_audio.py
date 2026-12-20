"""単語の発音を Kokoro で作り、audio/normal と audio/slow に MP3 で置く。
使い方: python tools/make_audio.py [--voice af_heart] [--only dog,cat] [--force]
採用済みの読み方は audio_pick.json、それ以外の読み指定は words_*.json の say から読む。
"""
import argparse
import json
import pathlib
import subprocess
import sys

import numpy as np
from kokoro import KPipeline

ROOT = pathlib.Path(__file__).resolve().parent.parent
SR = 24000
VOICE = 'af_heart'
SPEEDS = {'normal': 1.0, 'slow': .72}


def synth(pipe, text, voice, speed, isolate=None):
    chunks = list(pipe(text, voice=voice, speed=speed))
    if isolate is None:
        y = np.concatenate([chunk.audio.cpu().numpy() for chunk in chunks])
    else:
        # 短い語は文の中で発音させ、Kokoro の単語境界を使って語だけを切り出す。
        matches = [(chunk, token) for chunk in chunks for token in chunk.tokens or []
                   if token.text.lower() == isolate and token.start_ts is not None and token.end_ts is not None]
        if len(matches) != 1:
            raise ValueError(f'{text!r} から {isolate!r} を切り出せません')
        chunk, token = matches[0]
        start = max(0, int((token.start_ts - .045) * SR))
        end = int((token.end_ts + .13) * SR)
        y = chunk.audio.cpu().numpy()[start:end]

    # 小さい子音を削らないよう、しきい値を低くして前後に余白を残す。
    idx = np.where(np.abs(y) > .002)[0]
    if len(idx):
        y = y[max(0, idx[0] - int(SR * .08)):idx[-1] + int(SR * .15)]
    return np.pad(y, (int(SR * .05), int(SR * .05)))


def save_mp3(y, path):
    path.parent.mkdir(parents=True, exist_ok=True)
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-f', 'f32le', '-ar', str(SR), '-ac', '1',
                    '-i', 'pipe:0', '-b:a', '48k', str(path)], input=y.astype('<f4').tobytes(), check=True)


def slow_down(y, rate):
    result = subprocess.run(['ffmpeg', '-loglevel', 'error', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', 'pipe:0',
                             '-af', f'atempo={rate}', '-f', 'f32le', 'pipe:1'], input=y.astype('<f4').tobytes(),
                            stdout=subprocess.PIPE, check=True)
    return np.frombuffer(result.stdout, dtype='<f4')


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--voice', default=VOICE)
    parser.add_argument('--only', default='')
    parser.add_argument('--force', action='store_true')
    parser.add_argument('--out', default=str(ROOT / 'audio'))
    args = parser.parse_args()
    only = {w.strip().lower() for w in args.only.split(',') if w.strip()}
    out = pathlib.Path(args.out)
    words = [w for f in sorted((ROOT / 'data').glob('words_*.json'))
             for w in json.loads(f.read_text(encoding='utf-8'))['words']]
    pick_path = ROOT / 'tools' / 'audio_pick.json'
    picks = json.loads(pick_path.read_text(encoding='utf-8')) if pick_path.exists() else {}
    pipe = KPipeline(lang_code='a', repo_id='hexgrad/Kokoro-82M')

    count = 0
    for word in words:
        key = word['w'].lower()
        if only and key not in only:
            continue
        recipe = picks.get(key, {})
        text = recipe.get('text') or word.get('say', word['w'])
        isolate = key if recipe.get('isolate') else None
        normal = None
        for kind, speed in SPEEDS.items():
            path = out / kind / f'{key}.mp3'
            if path.exists() and not args.force:
                continue
            if kind == 'slow' and recipe.get('slow_from_normal'):
                if normal is None:
                    normal = synth(pipe, text, args.voice, SPEEDS['normal'], isolate)
                y = slow_down(normal, speed)
            else:
                y = synth(pipe, text, args.voice, speed, isolate)
                if kind == 'normal':
                    normal = y
            save_mp3(y, path)
        count += 1
        if count % 25 == 0:
            print(count, 'words', flush=True)
    print('done', count, file=sys.stderr)


if __name__ == '__main__':
    main()
