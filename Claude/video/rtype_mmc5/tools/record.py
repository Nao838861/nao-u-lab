"""電源投入から inputs.txt を再生して録画する（ローカルの Mesen コピー runtime/ を使う。ROMは無改変）。
usage: python tools/record.py ROM inputs.txt rec/main [--frames N] [--no-png]"""
import argparse, json, subprocess
from pathlib import Path
root = Path(__file__).resolve().parent.parent
p = argparse.ArgumentParser(); p.add_argument('rom', type=Path); p.add_argument('inputs', type=Path); p.add_argument('out', type=Path)
p.add_argument('--frames', type=int, default=0); p.add_argument('--png-from', type=int, default=0); p.add_argument('--no-png', action='store_true')
a = p.parse_args(); out = a.out.resolve(); (out / 'png').mkdir(parents=True, exist_ok=True)
n = a.frames or len(a.inputs.read_text().split())
s = Path(__file__).with_name('record.lua').read_text(encoding='utf-8')
for k, v in {'@OUTDIR@': json.dumps(out.as_posix()), '@INPUTS@': json.dumps(a.inputs.resolve().as_posix()),
             '@MAXF@': str(n), '@PNG@': 'false' if a.no_png else 'true', '@PNGFROM@': str(a.png_from)}.items():
    s = s.replace(k, v)
(out / 'record_run.lua').write_text(s, encoding='utf-8')
rt = root / 'runtime'
r = subprocess.run([str(rt / 'Mesen.exe'), '--testRunner', '--timeout=6000', '--doNotSaveSettings', '--enableStdout', str(a.rom.resolve()), str(out / 'record_run.lua')],
                   cwd=rt, capture_output=True, timeout=6600)
print('exit', r.returncode, r.stdout.decode('utf-8', 'replace')[-800:])
