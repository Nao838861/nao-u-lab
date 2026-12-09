"""Mesen の録画（PNG連番＋vid.txt の書き込みログ）から、そのフレームで書き換えたBGのマスを画面に重ねた動画を作る。
緑：ExRAM だけ書き換えたマス　オレンジ：ネームテーブル（タイル番号）も書き換えたマス
VBlank に書いた値は次のフレームの表示に効くので、画面 N には「フレーム N-1 に記録された書き込み」を重ねる（--lag で変更可）。
usage: python tools/overlay.py rec/laser 260 690 public/video/ov_laser.mp4 [--json src/ov_laser.json]
"""
import argparse, json, subprocess, tempfile
from collections import defaultdict
from pathlib import Path
from PIL import Image, ImageDraw

p = argparse.ArgumentParser()
p.add_argument('rec', type=Path); p.add_argument('start', type=int); p.add_argument('end', type=int); p.add_argument('out', type=Path)
p.add_argument('--lag', type=int, default=1); p.add_argument('--json', type=Path); p.add_argument('--scale', type=int, default=4)
a = p.parse_args()

ex = defaultdict(set); nt = defaultdict(set); scroll = {}; ctrl = {}
addr = 0; latch = 0; inc = 1; sx = 0; nts = 0
for line in open(a.rec / 'vid.txt'):
    q = line.split()
    if len(q) < 5 or q[3] in ('NMI', 'IRQ'):
        continue
    f = int(q[0]); ad = int(q[3], 16); v = int(q[4], 16)
    if ad == 0x2000:
        inc = 32 if v & 4 else 1; nts = v & 3
    elif ad == 0x2005:
        if latch == 0: sx = v
        latch ^= 1
    elif ad == 0x2006:
        addr = ((v & 0x3F) << 8) if latch == 0 else (addr | v)
        latch ^= 1
    elif ad == 0x2007:
        a2 = addr & 0x3FFF
        if 0x2000 <= a2 < 0x3000 and (a2 & 0x3FF) < 960:
            nt[f].add(a2)
        addr += inc
    elif 0x5C00 <= ad <= 0x5FFF and ad - 0x5C00 < 960:
        ex[f].add(ad - 0x5C00)
    scroll[f] = sx + (256 if nts & 1 else 0)

def sc_at(f):
    while f > 0 and f not in scroll: f -= 1
    return scroll.get(f, 0)

S = a.scale
counts = []
with tempfile.TemporaryDirectory() as td:
    for i, f in enumerate(range(a.start, a.end)):
        im = Image.open(a.rec / 'png' / f'{f:05d}.png').convert('RGB').resize((256 * S, 240 * S), Image.NEAREST)
        ov = Image.new('RGBA', im.size, (0, 0, 0, 0)); d = ImageDraw.Draw(ov)
        w = f - a.lag; X = sc_at(w)
        ntcells = {(((ad >> 10) & 1), (ad & 0x3FF)) for ad in nt[w]}
        ntidx = {c for _, c in ntcells}
        def box(x, y, col):
            d.rectangle([x * S, y * S, (x + 8) * S - 1, (y + 8) * S - 1], fill=col + (90,), outline=col + (255,), width=max(2, S // 2))
        for side, c in ntcells:
            x = (c % 32) * 8 + 256 * side - X
            x %= 512
            if x < 256: box(x, (c // 32) * 8, (255, 170, 40))
        for c in ex[w] - ntidx:
            x = ((c % 32) * 8 - X) % 256
            box(x, (c // 32) * 8, (60, 230, 120))
        im.paste(ov, (0, 0), ov)
        im.save(f'{td}/{i:05d}.png')
        counts.append({'f': f, 'ex': len(ex[w]), 'nt': len(nt[w])})
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-framerate', '60', '-i', f'{td}/%05d.png', '-c:v', 'libx264', '-crf', '16', '-pix_fmt', 'yuv420p', str(a.out)], check=True)
if a.json:
    a.json.write_text(json.dumps(counts))
print(a.out, 'frames', len(counts), 'max ex', max(c['ex'] for c in counts), 'max nt', max(c['nt'] for c in counts))
