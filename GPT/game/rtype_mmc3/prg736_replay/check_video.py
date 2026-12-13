"""Mesen の無加工 AVI と endFrame の PNG を同じ画面で検算する。"""
import argparse
import csv
from pathlib import Path
import subprocess

from PIL import Image
from verify import SAMPLES, check


def compare(avi, folder):
    cmd = ["ffmpeg", "-v", "error", "-i", avi, "-map", "0:v", "-fps_mode",
           "passthrough", "-pix_fmt", "rgb24", "-f", "rawvideo", "-"]
    with (folder / "frames.csv").open(encoding="ascii", newline="") as f:
        rows = list(csv.DictReader(f))
    check(len(rows) == 6100, "計測フレーム数の不一致")
    # endFrame の takeScreenshot() は直前の表示画像。両方とも1始まり。
    samples = {frame - 1 for frame in SAMPLES}
    with (folder / "video.csv").open("w", encoding="ascii", newline="") as out:
        table = csv.writer(out)
        table.writerow(["avi_frame", "reads_at_end", "cam_at_end", "screenshot", "rgb_match"])
        with subprocess.Popen(cmd, stdout=subprocess.PIPE) as pipe:
            for i, row in enumerate(rows, start=1):
                raw = pipe.stdout.read(256 * 240 * 3)
                check(len(raw) == 256 * 240 * 3, f"動画の不足 {i}")
                name = ""
                if i in samples:
                    name = f"{i+1}.png"
                    with Image.open(folder / name) as img:
                        check(img.convert("RGB").tobytes() == raw, f"画像の不一致 AVI {i}")
                table.writerow([i, row["reads"], row["cam"], name, "yes" if name else ""])
            check(not pipe.stdout.read(1) and pipe.wait() == 0, "フレーム超過または復号エラー")
    print(f"OK  {len(rows)} frames, {len(samples)} RGB matches")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("avi", type=Path)
    parser.add_argument("folder", type=Path)
    args = parser.parse_args()
    compare(args.avi, args.folder)
