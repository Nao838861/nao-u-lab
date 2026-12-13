"""B24 同梱データから B27 を経て B28 を作る。"""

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
        root.parent / "b27" / "rebuild.py",
        args.zip.resolve(),
        "--out",
        d,
    ],
    check=True,
)


def run(script, *params, **opts):
    subprocess.run([sys.executable, script, *params], cwd=d, check=True, **opts)


# 基準ROMの撃破時から256フレーム。入力を送るだけでメモリは読むのみ。
lua = d / "audit.lua"
lua.write_text(
    lua.read_text("utf-8-sig") + "\n" + (root / "ending.lua").read_text("utf-8-sig"),
    encoding="utf8",
)
audit = d / "long.py"
audit.write_text(
    (tools / "audit.py")
    .read_text("utf-8-sig")
    .replace("5560", "6000")
    .replace("5800)", "6100)"),
    encoding="utf8",
)
run(audit, "best", "ref")
run(audit, "base", "ref")
run(root / "build.py", "bestref", "baseref")
if args.test or args.video:
    run(audit, "best", "b27", "b28")
    run(audit, "base", "b27", "b28")
    run(root / "verify.py")
    assert json.loads((d / "results.json").read_text()) == json.loads(
        (root / "results.json").read_text()
    )
if args.video:
    for tag in ("ref", "b28"):
        with (d / (tag + ".record")).open("wb") as f:
            run(tools / "capture.py", tag, stdout=f, timeout=210)
    run(root / "film.py")
print(d / "b28.nes")
