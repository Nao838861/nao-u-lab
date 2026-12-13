"""入力更新・OAM DMA・等速AVIを照合する。"""

from pathlib import Path
import subprocess, csv
import numpy as np
from PIL import Image


def check(tag):
    d = Path("best" + tag)
    q = np.fromfile(d / "palette.bin", "u1").reshape(-1, 38)[:, :6].copy().view("<u2")
    frames = {
        int(pub): int(n) + 1 for pub, i, n in reversed(q) if pub > 0 and pub < 5477
    }
    png = {
        int(f.stem): Image.open(f).convert("RGB").tobytes()
        for f in d.glob("*.png")
        if 100 < int(f.stem) < 5477
    }
    cmd = [
        "ffmpeg",
        "-loglevel",
        "error",
        "-i",
        tag + ".avi",
        "-map",
        "0:v",
        "-fps_mode",
        "passthrough",
        "-pix_fmt",
        "rgb24",
        "-f",
        "rawvideo",
        "-",
    ]
    samples = {}
    want = {frames[i] + v for i in png for v in range(-3, 5)} | {
        5528,
        5702,
        5800,
        6000,
        6400,
    }
    dark = []
    with subprocess.Popen(cmd, stdout=subprocess.PIPE) as pipe:
        for j in range(1, 6401):
            raw = pipe.stdout.read(256 * 240 * 3)
            assert len(raw) == 256 * 240 * 3
            if j in want:
                samples[j] = raw
            if not any(raw):
                dark.append(j)
        assert not pipe.stdout.read(1) and pipe.wait() == 0
    print(tag, "black", len(dark), dark[:20], dark[-10:])
    target = Path("images") / tag
    target.mkdir(parents=True, exist_ok=True)
    matches = []
    for i, v in sorted(png.items()):
        j = frames[i]
        seen = [k - j for k, r in samples.items() if r == v and -3 <= k - j <= 4]
        matches.append([i, j, " ".join(map(str, seen))])
        Image.frombytes("RGB", (256, 240), samples[j]).save(target / f"{i}.png")
    for j in [5528, 5702, 5800, 6000, 6400]:
        Image.frombytes("RGB", (256, 240), samples[j]).save(target / f"f{j}.png")
    with (target / "match.csv").open("w", newline="") as f:
        w = csv.writer(f)
        w.writerow(["update", "first_dma_frame", "screenshot_offset"])
        w.writerows(matches)
    assert len(matches) == 64 and all(row[2] for row in matches)
    print(
        len(matches),
        "match",
        sum(bool(row[2]) for row in matches),
        matches[:5],
        matches[-5:],
    )


for t in ("ref", "b25"):
    check(t)
