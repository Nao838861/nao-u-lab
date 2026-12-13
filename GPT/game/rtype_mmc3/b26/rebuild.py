"""B24 同梱の正本から B25 と B26 を順に組み立てる。"""

import argparse
import shutil
import subprocess
import sys
from pathlib import Path

root = Path(__file__).resolve().parent
prior = root.parent / "b25"
parser = argparse.ArgumentParser()
parser.add_argument("zip", type=Path)
parser.add_argument("--out", type=Path, default=root / "capture" / "check")
parser.add_argument("--test", action="store_true")
parser.add_argument("--video", action="store_true")
args = parser.parse_args()
out = args.out.resolve()
subprocess.run(
    [sys.executable, prior / "rebuild.py", args.zip.resolve(), "--out", out], check=True
)


def run(script, *args, **options):
    subprocess.run([sys.executable, script, *args], cwd=out, check=True, **options)


for s in root.glob("*.s"):
    shutil.copyfile(s, out / s.name)
run(root / "audio26.py")
if args.test or args.video:
    lua = out / "audit.lua"
    lua.write_text(
        lua.read_text("utf-8-sig") + "\n" + (root / "delta.lua").read_text("utf-8-sig"),
        encoding="utf-8",
    )
    run(prior / "audit.py", "base", "b25", "b26")
    run(prior / "audit.py", "best", "ref", "b25", "b26")
    run(root / "measure.py")
    assert (out / "delta.json").read_text() == (root / "delta.json").read_text()
if args.video:
    for tag in ("ref", "b25", "b26"):
        with (out / (tag + ".record")).open("wb") as f:
            run(prior / "capture.py", tag, stdout=f, timeout=210)
    run(root / "compare.py")
print(out / "b26.nes")
