"""等速録画のままの比較と、同一更新で揃えた道中の比較を分けて作る。"""

import subprocess
from pathlib import Path

import numpy as np
from PIL import Image

tags = ("ref", "b25", "b26")
ff = ["ffmpeg", "-hide_banner", "-loglevel", "error", "-y"]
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


def read(tag):
    d = Path("best" + tag)
    dma = np.fromfile(d / "palette.bin", "u1").reshape(-1, 38)[:, :6].copy().view("<u2")
    frame = {u: int(n) for u, i, n in reversed(dma)}
    keys = range(2250, 2610)
    want = {frame[k]: k for k in keys}
    png = {
        int(f.stem): Image.open(f).convert("RGB").tobytes()
        for f in d.glob("*.png")
        if 100 < int(f.stem) < 5477
    }
    check = {frame[i] + j for i in png for j in range(-3, 5)}
    samples = {}
    near = {}
    with subprocess.Popen(
        ff
        + [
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
    ) as stream:
        for n in range(6400):
            raw = stream.stdout.read(256 * 240 * 3)
            assert len(raw) == 256 * 240 * 3
            if n in want:
                samples[want[n]] = raw
            if n in check:
                near[n] = raw
        assert not stream.stdout.read(1) and stream.wait() == 0
    assert len(png) == 64 and all(
        any(near[frame[i] + j] == v for j in range(-3, 5)) for i, v in png.items()
    )
    print(tag, len(png), "matches", frame[2401] + 1)
    for k in [2401, 2408, 2423]:
        Image.frombytes("RGB", (256, 240), samples[k]).save(f"{tag}-{k}.png")
    return samples


samples = [read(t) for t in tags]
with subprocess.Popen(
    ff
    + [
        "-f",
        "rawvideo",
        "-pixel_format",
        "rgb24",
        "-video_size",
        "768x240",
        "-framerate",
        "30",
        "-i",
        "-",
        "-vf",
        scale,
        *opts,
        "laser.mp4",
    ],
    stdin=subprocess.PIPE,
) as stream:
    for k in range(2250, 2610):
        row = np.hstack([np.frombuffer(s[k], "u1").reshape(240, 768) for s in samples])
        stream.stdin.write(row.tobytes())
    stream.stdin.close()
    assert stream.wait() == 0
subprocess.run(ff + ["-i", "b26.avi", "-vf", scale, *opts, "B26.mp4"], check=True)
subprocess.run(
    ff
    + [
        "-i",
        "ref.avi",
        "-i",
        "b26.avi",
        "-filter_complex",
        "[0:v][1:v]hstack=inputs=2," + scale + "[lr]",
        "-map",
        "[lr]",
        "-map",
        "1:a",
        *opts,
        "MMC5-B26.mp4",
    ],
    check=True,
)
