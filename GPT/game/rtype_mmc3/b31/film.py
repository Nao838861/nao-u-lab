"""Mesen実画面から同じ更新の比較と、音声ありの等速通しを作る。"""

import io
import subprocess
from pathlib import Path

import numpy as np
from PIL import Image
from verify import images

out = Path(__file__).resolve().parent / "capture"
out.mkdir(exist_ok=True)
cmd = ["ffmpeg", "-y", "-loglevel", "error"]
codec = [
    "-c:v",
    "libx264",
    "-crf",
    "13",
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
scale = (
    "scale=iw*2:ih*2:flags=neighbor+accurate_rnd:out_color_matrix=bt709,format=yuv420p"
)
subprocess.run(
    cmd
    + [
        "-i",
        "b31laser.avi",
        "-vf",
        scale,
        *codec,
        "-c:a",
        "aac",
        "-b:a",
        "192k",
        out / "B31-Laser.mp4",
    ],
    check=True,
)

clips = [
    ("near", 4009, 4055, "壁際の折り返し"),
    ("best", 3941, 4008, "ボス登場中"),
    ("best", 4175, 4240, "尻尾の通過後"),
    ("best", 3080, 3130, "道中の上側"),
    ("base", 1844, 1889, "道中の下側"),
    ("best", 4905, 4955, "ボス戦"),
]
still = [("near", 4030, 20, 96), ("best", 3986, 128, 104), ("best", 3103, 83, 16)]
frames = {}
for route in ("near", "best", "base"):
    wanted = {i for r, j, k, _ in clips if r == route for i in range(j, k)}
    sets = [
        {i: png for i, png in images(route + t) if i in wanted}
        for t in ("ref", "pickpack", "b31laser")
    ]
    for i in wanted:
        frames[route, i] = [np.asarray(Image.open(io.BytesIO(m[i]))) for m in sets]


def label(x, y, text, on="1"):
    return (
        r"drawtext=fontfile='C\:/Windows/Fonts/meiryob.ttc':fontsize=20:"
        + f"fontcolor=0xe4eef8:x={x}:y={y}:text='{text}':enable='{on}'"
    )


heads = ["MMC5   PRG736", "MMC3   B30・2ドット", "MMC3   B31・2ドット"]


def raw(w, h):
    return [
        "-f",
        "rawvideo",
        "-pix_fmt",
        "rgb24",
        "-s",
        f"{w}x{h}",
        "-r",
        "20",
        "-i",
        "pipe:0",
    ]


video = np.full((282, 784, 3), [13, 20, 31], "u1")
filters = [scale] + [label(i * 528 + 12, 10, name) for i, name in enumerate(heads)]
start = 0
for route, a, b, title in clips:
    filters.append(
        label(
            12,
            534,
            f"{title}     /     更新 {a} ～ {b - 1}     /     20 更新毎秒",
            f"between(n,{start},{start + b - a - 1})",
        )
    )
    start += b - a
proc = subprocess.Popen(
    cmd + raw(784, 282) + ["-vf", ",".join(filters), *codec, out / "Compare.mp4"],
    stdin=subprocess.PIPE,
)
try:
    for route, a, b, _ in clips:
        for i in range(a, b):
            for j, m in enumerate(frames[route, i]):
                video[20:260, j * 264 : j * 264 + 256] = m
            proc.stdin.write(video.tobytes())
finally:
    proc.stdin.close()
    assert proc.wait() == 0

# 原画のまま4倍にして8ドットの欠けが分かるように並べる。
page = np.full((328, 392, 3), [13, 20, 31], "u1")
labels = ["scale=iw*4:ih*4:flags=neighbor"] + [
    label(i * 528 + 12, 14, name) for i, name in enumerate(heads)
]
for i, (route, n, x, y) in enumerate(still):
    y0 = 22 + 103 * i
    for j, m in enumerate(frames[route, n]):
        page[y0 : y0 + 96, j * 132 : j * 132 + 128] = m[y : y + 96, x : x + 128]
    labels.append(
        label(
            12,
            y0 * 4 - 26,
            ("壁際の折り返し", "ボス登場中の下側", "道中の上側")[i]
            + f"    /    更新 {n}",
        )
    )
subprocess.run(
    cmd
    + raw(392, 328)
    + ["-vf", ",".join(labels), "-frames:v", "1", out / "Compare.png"],
    input=page.tobytes(),
    check=True,
)
