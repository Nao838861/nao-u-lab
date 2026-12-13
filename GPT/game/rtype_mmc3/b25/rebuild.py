"""Windows x64。指定ZIP内の3ファイルのみを作業ディレクトリに取り出す。"""

import argparse, sys, subprocess, zipfile, shutil, hashlib
from pathlib import Path

root = Path(__file__).resolve().parent
parser = argparse.ArgumentParser()
parser.add_argument("zip", type=Path)
parser.add_argument("--out", type=Path, default=root / "capture" / "rebuild")
parser.add_argument("--test", action="store_true")
parser.add_argument("--video", action="store_true")
args = parser.parse_args()
d = args.out.resolve()
d.mkdir(parents=True, exist_ok=False)


def run(name, *params, log=None):
    cmd = [sys.executable, root / (name + ".py"), *params]
    if log:
        with (d / log).open("wb") as w:
            subprocess.run(cmd, cwd=d, check=True, stdout=w, timeout=210)
    else:
        subprocess.run(cmd, cwd=d, check=True)


with zipfile.ZipFile(args.zip) as z:
    for name, digest in [
        ("b24.nes", "bca1373f1f0ccfc03b94022951bdea3b4cfbaf18f4da0afd407c0b395ff6eb2b"),
        ("ref.nes", "a5f7ca633d9624f63366f4c151b101dfd0f4c9019bcb1f2c1d7e5ba1fae01c9d"),
        (
            "final0.pad",
            "eb4a82b7c28b53e83b1900dfffcce6715e3a79a851f500be4642de7a4be77cda",
        ),
    ]:
        x = z.read(name)
        assert hashlib.sha256(x).hexdigest() == digest, name
        (d / name).write_bytes(x)
for ext in ("*.s", "*.lua"):
    for f in root.glob(ext):
        shutil.copyfile(f, d / f.name)
(d / "max.pad").write_bytes(bytes.fromhex((root / "max.hex").read_text()))
run("audit", "base", "ref")
run("build")
if args.test or args.video:
    run("audit", "base", "b24", "b25")
    run("audit", "best", "ref", "b24", "b25")
    run("report")
    assert (root / "results.json").read_bytes() == (d / "results.json").read_bytes()
if args.video:
    for tag in ("ref", "b25"):
        run("capture", tag, log=tag + ".record")
    run("filmcheck")
    run("viewer")
    run("encode")
print(d / "b25.nes")
