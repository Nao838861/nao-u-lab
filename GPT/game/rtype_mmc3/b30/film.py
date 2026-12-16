"""同一更新の3画面スロー、起動からの等速比較とB30通しを生成。"""

import subprocess
from pathlib import Path

import numpy as np
from PIL import Image

ff = ["ffmpeg", "-loglevel", "error", "-y"]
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
    "-movflags",
    "+faststart",
    "-fps_mode",
    "passthrough",
]
audio = ["-c:a", "aac", "-b:a", "192k"]
idx = [
    i
    for a, b in [
        (105, 410),
        (2070, 2340),
        (2740, 3070),
        (3160, 3260),
        (3460, 3705),
        (4000, 4770),
    ]
    for i in range(a, b)
]


def read(tag):
    d = Path("best" + tag)
    dma = np.fromfile(d / "palette.bin", "u1").reshape(-1, 38)[:, :6].copy().view("<u2")
    frames = {int(u): int(n) for u, _, n in reversed(dma)}
    last = {int(u): int(n) for u, _, n in dma}
    samples = {
        int(f.stem): Image.open(f).convert("RGB").tobytes()
        for f in d.glob("*.png")
        if f.stem.isdigit() and 100 < int(f.stem) < 5477
    }
    assert len(samples) > 50
    # 同じ更新で複数回 DMA が来ると audit.lua は最後の画像で上書きする。
    # 比較用には各更新が最初に表示されたコマを使う。
    want = {last[i] - 1 for i in samples} | {frames[i] - 1 for i in idx}
    keep = {}
    with subprocess.Popen(
        [
            *ff,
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
        ],
        stdout=subprocess.PIPE,
    ) as s:
        for i in range(6400):
            f = s.stdout.read(256 * 240 * 3)
            assert len(f) == 256 * 240 * 3
            if i in want:
                keep[i] = f
        assert not s.stdout.read(1) and s.wait() == 0
    for i, data in samples.items():
        assert keep[last[i] - 1] == data, (tag, i)
    print(tag, len(samples), flush=True)
    return [keep[frames[i] - 1] for i in idx]


def run(*args):
    subprocess.run([*ff, *args], check=True)


def compare(a, b, c, name):
    with subprocess.Popen(
        [
            *ff,
            "-f",
            "rawvideo",
            "-pix_fmt",
            "rgb24",
            "-s",
            "768x240",
            "-r",
            "30",
            "-i",
            "-",
            "-vf",
            scale,
            *opts,
            name,
        ],
        stdin=subprocess.PIPE,
    ) as s:
        for x, y, z in zip(a, b, c):
            s.stdin.write(
                np.hstack(
                    [np.frombuffer(im, "u1").reshape(240, -1) for im in [x, y, z]]
                ).tobytes()
            )
        s.stdin.close()
        assert s.wait() == 0


current = read("b30")
compare(read("ref"), read("b29"), current, "MMC5-B29-B30.mp4")
run(
    "-i",
    "ref.avi",
    "-i",
    "b30.avi",
    "-filter_complex",
    "[0:v][1:v]hstack=inputs=2," + scale + "[lr]",
    "-map",
    "[lr]",
    "-map",
    "1:a",
    *opts,
    *audio,
    "MMC5-B30.mp4",
)
run("-i", "b30.avi", "-vf", scale, *opts, *audio, "B30.mp4")
