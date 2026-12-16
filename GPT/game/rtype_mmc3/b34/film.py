"""Mesen実画面から同じ更新の比較と、音声ありの等速通しを作る。"""

import io
import subprocess
import sys
from pathlib import Path

import numpy as np
from PIL import Image

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "b31"))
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
        "run34.avi",
        "-vf",
        scale,
        *codec,
        "-c:a",
        "aac",
        "-b:a",
        "192k",
        out / "B34-Blue.mp4",
    ],
    check=True,
)

clips = [
    ("best", 1630, 1730, "対空に切り替え"),
    ("best", 1820, 1980, "大きい弧と小さい弧"),
    ("best", 2314, 2430, "上下の壁付近"),
    ("best", 2630, 2730, "交差と端の形"),
]
frames = {}
for route in ("best",):
    wanted = {i for r, j, k, _ in clips if r == route for i in range(j, k)}
    sets = [
        {i: png for i, png in images(route + t) if i in wanted}
        for t in ("b33laser", "b34laser", "b34uniform")
    ]
    for i in wanted:
        frames[route, i] = [np.asarray(Image.open(io.BytesIO(m[i]))) for m in sets]


def label(x, y, text, on="1"):
    return (
        r"drawtext=fontfile='C\:/Windows/Fonts/meiryob.ttc':fontsize=20:"
        + f"fontcolor=0xe4eef8:x={x}:y={y}:text='{text}':enable='{on}'"
    )


heads = ["B33   修正前・青", "B34   修正後・青", "B34   修正後・水色"]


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
            f"{title}     /     表示番号 {a} ～ {b - 1}     /     20 更新毎秒",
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

# 2発の弧が見えるコマを同一座標で6倍にする。
n = 1954
page = np.full((222, 224, 3), [13, 20, 31], "u1")
labels = ["scale=iw*6:ih*6:flags=neighbor"]
for j, m in enumerate(frames["best", n]):
    y = 74 * j
    labels.append(label(16, y * 6 + 13, heads[j] + f"   /   表示番号 {n}"))
    page[y + 8 : y + 72] = m[88:152, 16:240]
subprocess.run(
    cmd
    + raw(224, 222)
    + ["-vf", ",".join(labels), "-frames:v", "1", out / "Compare.png"],
    input=page.tobytes(),
    check=True,
)
