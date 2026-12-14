"""指定された B24 の ZIP から B28 と B29 を順に生成する。"""

import argparse
import json
import subprocess
import sys
from pathlib import Path

root = Path(__file__).resolve().parent
tools = root.parent / "b25"
parser = argparse.ArgumentParser()
parser.add_argument("zip", type=Path)
parser.add_argument("--out", type=Path, default=root / "capture" / "check")
parser.add_argument("--test", action="store_true")
parser.add_argument("--video", action="store_true")
args = parser.parse_args()
d = args.out.resolve()
subprocess.run(
    [
        sys.executable,
        root.parent / "b28" / "rebuild.py",
        args.zip.resolve(),
        "--out",
        d,
    ],
    check=True,
)


def run(script, *args, **kw):
    subprocess.run([sys.executable, script, *args], cwd=d, check=True, **kw)


audit = d / "audit.lua"
if args.test or args.video:
    for mode in ["best", "base"]:
        run(d / "long.py", mode, "b28")
audit.write_text(
    (tools / "audit.lua").read_text("utf-8-sig").replace("i==5800", "i==7350")
    + "\n"
    + (root / "end.lua").read_text("utf-8-sig"),
    encoding="utf8",
)
run(d / "long.py", "best", "ref")
run(root / "build.py")
if args.test or args.video:
    run(d / "long.py", "base", "ref", "b29")
    run(d / "long.py", "best", "b29")
    run(root / "verify.py")
    assert json.loads((d / "results.json").read_text()) == json.loads(
        (root / "results.json").read_text()
    )
if args.video:
    for tag in ["ref", "b28", "b29"]:
        with (d / (tag + ".record")).open("wb") as f:
            run(tools / "capture.py", tag, stdout=f, timeout=210)
    run(root / "film.py")
print(d / "b29.nes")
