"""通常速の無編集動画と、撃破同期の比較動画を出力。"""

import json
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
    print(t, len(png), "samples")


for tag in ["b28", "ref"]:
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
run("-i", "b28.avi", "-vf", scale, *opts, "B28.mp4")
# それぞれ撃破の2秒前から。比較用だけ開始位置を合わせ、コマの補間は行わない。

frames = json.loads(Path("results.json").read_text())["best"]["frames"]
left = frames[0] - 120
right = frames[2] - 120
length = 480
fps = 60.098811
pcm = np.frombuffer(
    subprocess.check_output(
        [
            "ffmpeg",
            "-loglevel",
            "error",
            "-i",
            "b28.avi",
            "-map",
            "0:a",
            "-ac",
            "1",
            "-f",
            "s16le",
            "-",
        ]
    ),
    "<i2",
)


def rms(a, b):
    return np.std(
        pcm[round((frames[2] + a) * 48000 / fps) : round((frames[2] + b) * 48000 / fps)]
    )


assert rms(10, 60) > rms(135, 175) > rms(205, 215)
assert rms(225, 250) > rms(205, 215)
run(
    "-i",
    "ref.avi",
    "-i",
    "b28.avi",
    "-filter_complex",
    f"[0:v]trim=start_frame={left}:end_frame={left + length},setpts=PTS-STARTPTS[a];"
    f"[1:v]trim=start_frame={right}:end_frame={right + length},setpts=PTS-STARTPTS[b];"
    "[a][b]hstack=inputs=2," + scale + "[lr];"
    f"[1:a]atrim=start={right / fps}:duration={length / fps},asetpts=PTS-STARTPTS[sound]",
    "-map",
    "[lr]",
    "-map",
    "[sound]",
    *opts,
    "MMC5-B28-boss.mp4",
)
