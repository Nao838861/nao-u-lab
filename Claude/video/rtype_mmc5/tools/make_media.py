"""引き継ぎ資料の映像を public/ 用に変換する（60fps H.264、音声は付けない。必要なものだけ別に取り出す）。
usage: python tools/make_media.py"""
import subprocess, shutil
from pathlib import Path
H = Path(r'C:/Users/owner/Documents/R-Type-MMC5-Video-Handoff/sources')
root = Path(__file__).resolve().parent.parent
V = root / 'public/video'; I = root / 'public/img'; A = root / 'public/audio'
for d in (V, I, A): d.mkdir(parents=True, exist_ok=True)

def enc(src, dst, ss=None, t=None, vf=None, audio=False):
    cmd = ['ffmpeg', '-y', '-loglevel', 'error']
    if ss is not None: cmd += ['-ss', str(ss)]
    cmd += ['-i', str(src)]
    if t is not None: cmd += ['-t', str(t)]
    f = 'fps=60' + (',' + vf if vf else '')
    cmd += ['-vf', f, '-c:v', 'libx264', '-crf', '16', '-preset', 'medium', '-pix_fmt', 'yuv420p']
    cmd += (['-c:a', 'aac', '-b:a', '192k'] if audio else ['-an'])
    cmd += [str(V / dst)]
    subprocess.run(cmd, check=True); print(dst)

hw = H / 'hardware'
enc(hw / 'R-Type-Optimized-Real-Famicom-Ring.mp4', 'hw_ring.mp4')
enc(hw / 'R-Type-Compact-48K-Real-Famicom-Boss.mp4', 'hw_boss48.mp4')
enc(hw / 'R-Type-Famicom-Boss-IRQ-Fix.mp4', 'hw_irqfix.mp4')
enc(hw / 'R-Type-Stock-vs-RC3-Famicom.mp4', 'hw_ab.mp4')
enc(hw / 'R-Type-Stock-MMC5-Famicom-Test.mp4', 'hw_stock.mp4')
em = H / 'emulator'
enc(em / 'R-Type-Laser-Grooves-Gray-vs-Blue.mp4', 'emu_gray_blue.mp4')
enc(em / 'R-Type-Laser-Cyan-vs-White-Core.mp4', 'emu_cyan_white.mp4')
enc(em / 'R-Type-Laser-Comparison-Real-Time-No-Blink.mp4', 'emu_laser.mp4')
enc(em / 'R-Type-Bubble-Eye-and-Tail-Comparison.mp4', 'emu_bubble_ab.mp4')
enc(em / 'R-Type-Ship-Wave-Flicker-AB.mp4', 'emu_flicker.mp4')
enc(em / 'R-Type-Arcade-vs-NES-Boss-Explosion-and-Clear.mp4', 'emu_boss_clear.mp4', audio=True)
enc(em / 'boss-attack.mp4', 'emu_boss_attack.mp4')
ar = H / 'arcade'
enc(ar / 'RT参考動画1.mp4', 'arc_ring.mp4', ss=11, t=10, vf='crop=iw:ih*0.86:0:0,scale=1280:-2')
enc(ar / 'RT参考動画1.mp4', 'arc_boss.mp4', ss=70, t=10, vf='crop=iw:ih*0.86:0:0,scale=1280:-2')
for s in ['stills/palette-study/comparison.png', 'early-code/v004/reflection-detail.png', 'early-code/v004/background-palettes.png',
          'stills/R-Type-Famicom-Stock-vs-RC3.png', 'stills/R-Type-Ring-Real-Hardware-Frames.png', 'stills/ring.png',
          'stills/R-Type-Bubble-Eye-and-Tail-Comparison.png', 'stills/R-Type-Stock-MMC5-Famicom-Stills.png', 'stills/path.png', 'stills/poses2.png']:
    shutil.copy(H / s, I / Path(s).name)
shutil.copy(H / 'audio/R-Type-Boss-BGM-Before-After.m4a', A / 'boss_bgm_ab.m4a')
