"""比較動画と等速の試作版動画をFFmpegで出力。"""

import subprocess
from pathlib import Path

import numpy as np
from PIL import Image

out = Path(__file__).resolve().parent / "capture"
out.mkdir(exist_ok=True)
flags = [
    "-c:v",
    "libx264",
    "-crf",
    "14",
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
cmd = ["ffmpeg", "-loglevel", "error", "-y"]
scale = (
    "scale=iw*2:ih*2:flags=neighbor+accurate_rnd:out_color_matrix=bt709,format=yuv420p"
)
subprocess.run(
    cmd
    + [
        "-i",
        "pick.avi",
        "-vf",
        scale,
        *flags,
        "-c:a",
        "aac",
        "-b:a",
        "192k",
        "B30-Laser.mp4",
    ],
    check=True,
)

scenes = [
    ("sky", 4918),
    ("sky", 3543),
    ("sky", 3151),
    ("sky", 2292),
    ("sky", 2504),
    ("sky", 923),
    ("ice", 4918),
    ("ice", 2292),
]
# 左上がMMC5、右上から右下へ1/2/3。コマの中を隠さないよう上部に見出し欄を設ける。
vf = [scale]
for i in range(4):
    x = 12 + (i % 2) * 528
    y = 6 + (i // 2) * 528

    def label(text, when, x=x, y=y):
        vf.append(
            r"drawtext=fontfile='C\:/Windows/Fonts/meiryob.ttc':fontsize=21:"
            f"fontcolor=0xd3e9ff:x={x}:y={y + 4}:text='{text}':enable='{when}'"
        )

    if i == 0:
        label("MMC5   /   PRG736     ・     30 更新 / 秒", "1")
    else:
        label(f"MMC3    {i} ドット     $21  /  $26", "lt(n,480)")
        label(f"MMC3    {i} ドット     リング区間 ・ 色固定", "between(n,480,575)")
        label(f"MMC3    {i} ドット     $31  /  $36", "gte(n,576)")
p = subprocess.Popen(
    cmd
    + [
        "-f",
        "rawvideo",
        "-pix_fmt",
        "rgb24",
        "-s",
        "520x524",
        "-r",
        "30",
        "-i",
        "pipe:0",
        "-vf",
        ",".join(vf),
        *flags,
        out / "Compare.mp4",
    ],
    stdin=subprocess.PIPE,
)
try:
    panel = np.full((524, 520, 3), [15, 21, 29], dtype="u1")
    for key, start in scenes:
        for n in range(start, start + 96):
            for i, tag in enumerate(["ref", key + "1", key + "2", key + "3"]):
                with Image.open(f"best{tag}/{n}.png") as frame:
                    x = (i % 2) * 264
                    y = 20 + (i // 2) * 264
                    panel[y : y + 240, x : x + 256] = np.asarray(frame)
            p.stdin.write(panel.tobytes())
finally:
    p.stdin.close()
    assert p.wait() == 0
