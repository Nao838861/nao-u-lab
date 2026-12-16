"""B24 ZIPからB29経由でB30を生成。"""

import argparse
import json
import subprocess
import sys
from pathlib import Path

root = Path(__file__).resolve().parent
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
        root.parent / "b29" / "rebuild.py",
        args.zip.resolve(),
        "--out",
        d,
    ],
    check=True,
)


def run(script, *params, **kw):
    subprocess.run([sys.executable, script, *params], cwd=d, check=True, **kw)


run(root / "build.py")
if args.test or args.video:
    with (d / "audit.lua").open("a", encoding="utf8") as audit:
        audit.write("\n" + (root / "tailcheck.lua").read_text(encoding="utf-8-sig"))
    run("long.py", "best", "b29", "b30")
    run("long.py", "base", "ref", "b29", "b30")
    run(root / "verify.py")
    assert json.loads((d / "results.json").read_text()) == json.loads(
        (root / "results.json").read_text()
    )
if args.video:
    for tag in ("ref", "b29", "b30"):
        with (d / (tag + ".record")).open("wb") as log:
            run(root.parent / "b25" / "capture.py", tag, stdout=log, timeout=220)
    run(root / "film.py")
print(d / "b30.nes")
