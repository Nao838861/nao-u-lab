"""同じ表示番号のゲーム画面を左からMMC5・B35・B36の順で並べる。"""

from pathlib import Path
import io
import subprocess
import numpy as np
from PIL import Image
from check import frames

out = Path(__file__).resolve().parent / "capture"
out.mkdir(exist_ok=True)
src = [dict(frames("best" + tag)) for tag in ("ref", "b35laser", "b36laser")]
labels = ["MMC5  PRG736", "MMC3  B35", "MMC3  B36"]
font = "drawtext=fontfile='C\\:/Windows/Fonts/meiryob.ttc':fontsize=19"
filters = ["scale=1536:480:flags=neighbor", "pad=1536:522:0:42:color=0x111a2b"]
for i, t in enumerate(labels):
    filters.append(
        font
        + f":text='{t}':fontcolor={'0x67edcf' if i == 2 else 'white'}:x={i * 512 + 16}:y=10"
    )
with subprocess.Popen(
    [
        "ffmpeg",
        "-y",
        "-loglevel",
        "error",
        "-f",
        "rawvideo",
        "-pix_fmt",
        "rgb24",
        "-s",
        "768x240",
        "-framerate",
        "60",
        "-i",
        "pipe:0",
        "-vf",
        ",".join(filters),
        "-c:v",
        "libx264",
        "-pix_fmt",
        "yuv420p",
        "-crf",
        "14",
        "-movflags",
        "+faststart",
        out / "SameUpdate.mp4",
    ],
    stdin=subprocess.PIPE,
) as proc:
    for i in range(1, 5478):
        if not all(i in d for d in src):
            assert i in (3706, 3707)
            continue
        imgs = [np.asarray(Image.open(io.BytesIO(d[i])).convert("RGB")) for d in src]
        proc.stdin.write(np.hstack(imgs).tobytes())
    proc.stdin.close()
    assert proc.wait() == 0
