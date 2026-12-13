"""通常速の無編集動画と、B26・B27で同じコマの回帰確認。"""

import subprocess
from pathlib import Path

import numpy as np
from PIL import Image


def run(*args):
    subprocess.run(
        ["ffmpeg", "-hide_banner", "-loglevel", "error", "-y", *args], check=True
    )


def verify(t):
    d = Path("best" + t)
    dma = np.fromfile(d / "palette.bin", "u1").reshape(-1, 38)[:, :6].copy().view("<u2")
    frames = {int(u): int(n) for u, _, n in reversed(dma)}
    png = {
        int(file.stem): Image.open(file).convert("RGB").tobytes()
        for file in d.glob("*.png")
        if 100 < int(file.stem) < 5477
    }
    want = {frames[i] + j for i in png for j in range(-3, 5)}
    samples = {}
    with subprocess.Popen(
        [
            "ffmpeg",
            "-loglevel",
            "error",
            "-i",
            t + ".avi",
            "-map",
            "0:v",
            "-fps_mode",
            "passthrough",
            "-pix_fmt",
            "rgb24",
            "-f",
            "rawvideo",
            "-",
        ],
        stdout=subprocess.PIPE,
    ) as s:
        for n in range(6400):
            rgb = s.stdout.read(256 * 240 * 3)
            assert len(rgb) == 256 * 240 * 3
            if n in want:
                samples[n] = rgb
        assert not s.stdout.read(1) and s.wait() == 0
    for i, v in png.items():
        assert any(samples[frames[i] + j] == v for j in range(-3, 5)), (t, i)
    if t != "ref":
        assert samples[952] == png[944] and samples[4508] == png[4472]
    print(t, len(png), "samples")


for tag in ["b26", "b27", "ref"]:
    verify(tag)
scale = (
    "scale=iw*2:ih*2:flags=neighbor+accurate_rnd:out_color_matrix=bt709,format=yuv420p"
)
opts = [
    "-c:v",
    "libx264",
    "-crf",
    "14",
    "-preset",
    "fast",
    "-colorspace",
    "bt709",
    "-color_primaries",
    "bt709",
    "-color_trc",
    "bt709",
    "-c:a",
    "aac",
    "-b:a",
    "192k",
    "-movflags",
    "+faststart",
    "-fps_mode",
    "passthrough",
]
run("-i", "b27.avi", "-vf", scale, *opts, "B27.mp4")
run(
    "-i",
    "ref.avi",
    "-i",
    "b27.avi",
    "-filter_complex",
    "[0:v][1:v]hstack=inputs=2," + scale + "[lr]",
    "-map",
    "[lr]",
    "-map",
    "1:a",
    *opts,
    "MMC5-B27.mp4",
)
