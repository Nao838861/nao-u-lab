"""等速録画全6400フレームをMP4に変換し、比較と検証済みROMを同梱。"""

import hashlib
import io
import json
import shutil
import struct
import subprocess
import sys
import zipfile
from pathlib import Path

from PIL import Image

src = Path(__file__).resolve().parent
out = src / "capture"
out.mkdir(exist_ok=True)


root = Path(sys.argv[1]) if len(sys.argv) > 1 else Path.cwd()


def verify_video(f):
    info = json.loads(
        subprocess.check_output(
            ["ffprobe", "-v", "error", "-show_streams", "-of", "json", str(f)]
        )
    )
    v, a = info["streams"]
    assert int(v["nb_frames"]) == 6400 and abs(float(v["duration"]) - 106.4913) < 0.002
    assert a["codec_type"] == "audio"


avi = root / "b38laser.avi"
verify_video(avi)
# 最初の endFrame は空。以降は1フレーム前のAVIとRGBで全画素照合。
with (
    (root / "bestb38laser" / "frames.bin").open("rb") as shots,
    subprocess.Popen(
        [
            "ffmpeg",
            "-v",
            "error",
            "-i",
            str(avi),
            "-map",
            "0:v",
            "-pix_fmt",
            "rgb24",
            "-f",
            "rawvideo",
            "-",
        ],
        stdout=subprocess.PIPE,
    ) as proc,
):
    assert shots.read(4) == bytes(4)
    for n in range(6399):
        png = shots.read(struct.unpack("<I", shots.read(4))[0])
        frame = proc.stdout.read(256 * 240 * 3)
        assert Image.open(io.BytesIO(png)).convert("RGB").tobytes() == frame, n
    assert len(proc.stdout.read()) == 256 * 240 * 3 and not shots.read(1)
    assert proc.wait() == 0
video = out / "B38-Blue.mp4"
subprocess.run(
    [
        "ffmpeg",
        "-v",
        "error",
        "-y",
        "-i",
        str(avi),
        "-vf",
        "scale=iw*2:ih*2:flags=neighbor+accurate_rnd:out_color_matrix=bt709,format=yuv420p",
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
        "-fps_mode",
        "passthrough",
        "-movflags",
        "+faststart",
        "-c:a",
        "aac",
        "-b:a",
        "192k",
        str(video),
    ],
    check=True,
)
verify_video(video)
results = json.loads((src / "results38.json").read_text("utf8"))
with zipfile.ZipFile(out / "RType-B38.zip", "w", zipfile.ZIP_DEFLATED) as archive:
    for tag, color in [("laser", "Blue"), ("uniform", "Aqua")]:
        rom = root / f"b38{tag}.nes"
        assert hashlib.sha256(rom.read_bytes()).hexdigest() == results[tag]
        f = out / f"B38-{color}.nes"
        shutil.copyfile(rom, f)
        archive.write(f, f.name)
    for f in (video, out / "Flicker.html", src / "README.md", src / "results38.json"):
        archive.write(f, f.name)
with zipfile.ZipFile(out / "RType-B38.zip") as archive:
    assert archive.testzip() is None
