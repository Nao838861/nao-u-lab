"""指定されたB24 ZIPからB27と配色候補を再現。"""

import argparse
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
        root.parent / "b26" / "rebuild.py",
        args.zip.resolve(),
        "--out",
        d,
    ],
    check=True,
)


def run(path, *params, **kwargs):
    subprocess.run([sys.executable, path, *params], cwd=d, check=True, **kwargs)


run(root / "build.py")
if args.test or args.video:
    lua = d / "audit.lua"
    text = lua.read_text("utf-8-sig")
    assert "{101,132," in text
    text = text.replace(
        "{101,132,",
        "{943,944,945,2060,2061,2062,2125,2350,2423,3090,3199,3370,4470,4471,4472,4473,4560,101,132,",
    )
    lua.write_text(text, encoding="utf8")
    run(tools / "audit.py", "base", "b26", "b27")
    run(
        tools / "audit.py",
        "best",
        "ref",
        "b26",
        "fixed11",
        "blue21",
        "cyan2c",
        "pale31",
        "b27",
    )
    run(root / "compare.py")
    assert (root / "results.json").read_text() == (d / "results.json").read_text()
if args.video:
    for t in ["ref", "b26", "b27"]:
        with (d / (t + ".record")).open("wb") as f:
            run(tools / "capture.py", t, stdout=f, timeout=210)
    run(root / "film.py")
print(d / "b27.nes")
