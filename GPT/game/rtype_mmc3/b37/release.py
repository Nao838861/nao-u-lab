"""等速のAVIの全コマをB36と照合し、MP4と配布用ZIPを生成する。"""

import hashlib
import json
from pathlib import Path
import shutil
import subprocess
import zipfile

src = Path(__file__).resolve().parent
out = src / "capture"
out.mkdir(exist_ok=True)


def video_hash(f):
    return (
        subprocess.check_output(
            [
                "ffmpeg",
                "-v",
                "error",
                "-i",
                str(f),
                "-map",
                "0:v",
                "-fps_mode",
                "passthrough",
                "-f",
                "hash",
                "-hash",
                "sha256",
                "-",
            ]
        )
        .decode()
        .strip()
    )


def verify_video(f):
    info = json.loads(
        subprocess.check_output(
            ["ffprobe", "-v", "error", "-show_streams", "-of", "json", str(f)]
        )
    )
    v, a = info["streams"]
    assert int(v["nb_frames"]) == 6400 and abs(float(v["duration"]) - 106.4913) < 0.002
    assert a["codec_type"] == "audio"


for tag in ("final36", "b37laser"):
    verify_video(tag + ".avi")
assert Path("final36.nes").read_bytes() == Path("b36laser.nes").read_bytes()
z = video_hash("b37laser.avi")
print(z)
assert z == video_hash("final36.avi")
video = out / "B37-Blue.mp4"
subprocess.run(
    [
        "ffmpeg",
        "-v",
        "error",
        "-y",
        "-i",
        "b37laser.avi",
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
results = json.loads((src / "results37.json").read_text("utf8"))
with zipfile.ZipFile(out / "RType-B37.zip", "w", zipfile.ZIP_DEFLATED) as archive:
    for tag, color in [("laser", "Blue"), ("uniform", "Aqua")]:
        rom = Path(f"b37{tag}.nes")
        assert hashlib.sha256(rom.read_bytes()).hexdigest() == results[tag]["sha256"]
        f = out / f"B37-{color}.nes"
        shutil.copyfile(rom, f)
        archive.write(f, f.name)
    for f in (video, src / "README.md", src / "results37.json"):
        archive.write(f, f.name)
with zipfile.ZipFile(out / "RType-B37.zip") as archive:
    assert archive.testzip() is None
