"""等速の通し、撃破同期のデモ、同じゲーム更新の比較を作成。"""

import json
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
    for a, b in [(840, 1120), (1330, 1480), (2100, 2550), (3000, 3200), (4400, 4830)]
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


def compare(a, b, name):
    with subprocess.Popen(
        [
            *ff,
            "-f",
            "rawvideo",
            "-pix_fmt",
            "rgb24",
            "-s",
            "512x240",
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
        for x, y in zip(a, b):
            s.stdin.write(
                np.hstack(
                    [np.frombuffer(im, "u1").reshape(240, -1) for im in [x, y]]
                ).tobytes()
            )
        s.stdin.close()
        assert s.wait() == 0


current = read("b29")
compare(read("b28"), current, "B28-B29.mp4")
compare(read("ref"), current, "MMC5-B29-updates.mp4")
run(
    "-i",
    "ref.avi",
    "-i",
    "b29.avi",
    "-filter_complex",
    "[0:v][1:v]hstack=inputs=2," + scale + "[lr]",
    "-map",
    "[lr]",
    "-map",
    "1:a",
    *opts,
    *audio,
    "MMC5-B29.mp4",
)
run("-i", "b29.avi", "-vf", scale, *opts, *audio, "B29.mp4")
frames = json.loads(Path("results.json").read_text())["best"]["publish_frames"]
left, right = frames[0] - 160, frames[2] - 160
length = 980
fps = 60.098811
run(
    "-i",
    "ref.avi",
    "-i",
    "b29.avi",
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
    *audio,
    "MMC5-B29-demo.mp4",
)
