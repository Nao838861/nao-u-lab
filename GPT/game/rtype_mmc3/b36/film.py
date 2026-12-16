"""起動からの等速収録と、経過フレームをそろえたB35/B36の比較。"""

import subprocess
from pathlib import Path

import numpy as np

out = Path(__file__).resolve().parent / "capture"
out.mkdir(exist_ok=True)
cmd = ["ffmpeg", "-y", "-loglevel", "error"]
scale = (
    "scale=iw*2:ih*2:flags=neighbor+accurate_rnd:out_color_matrix=bt709,format=yuv420p"
)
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
    "-c:a",
    "aac",
    "-b:a",
    "192k",
]
for old, src in [("final35", "b35laser"), ("final36", "b36laser")]:
    assert Path(old + ".nes").read_bytes() == Path(src + ".nes").read_bytes()
subprocess.run(
    cmd + ["-i", "final36.avi", "-vf", scale, *codec, out / "B36-Blue.mp4"], check=True
)


def label(x, text, begin=0, end=6399, color="white"):
    return (
        r"drawtext=fontfile='C\:/Windows/Fonts/meiryob.ttc':fontsize=19:"
        f"fontcolor={color}:x={x}:y=12:text='{text}':enable='between(n,{begin},{end})'"
    )


filters = [scale, "pad=iw:ih+46:0:46:color=0x111a2b"]
for j, tag in enumerate(("b35laser", "b36laser")):
    meta = np.fromfile("best" + tag + "/palette.bin", "<u2").reshape(6400, 19)[:, 0]
    same = (meta[1:] == meta[:-1]) & (meta[1:] > 0) & (meta[1:] < 5477)
    cuts = [0, *(np.flatnonzero(same) + 1), 6400]
    x = 512 * j + 16
    filters.append(label(x, tag[:3].upper(), color=("0xe2e8f0", "0x67edcf")[j]))
    for i in range(len(cuts) - 1):
        filters.append(
            label(x + 75, f"撃破までの累積再表示　{i} コマ", cuts[i], cuts[i + 1] - 1)
        )
graph = "[0:v][1:v]hstack=inputs=2," + ",".join(filters) + "[v]"
subprocess.run(
    cmd
    + [
        "-i",
        "final35.avi",
        "-i",
        "final36.avi",
        "-filter_complex",
        graph,
        "-map",
        "[v]",
        "-map",
        "1:a:0",
        *codec,
        out / "Realtime.mp4",
    ],
    check=True,
)
