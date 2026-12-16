"""B30とレーザー試作版で改修の前後を照合し、確認したROMを出力する。"""

import json
import struct
import zipfile
from hashlib import sha256
from pathlib import Path

from compact import compact, get

root = Path(__file__).resolve().parent
out = root / "capture"
out.mkdir(exist_ok=True)
cases = {}
artifacts = {}
for tag, name in [("b30", "B30-Pack.nes"), ("pick", "B30-Laser-Pack.nes")]:
    q, report = compact(Path(tag + ".nes").read_bytes())
    assert q == Path(tag + "pack.nes").read_bytes()
    assert get(q, 10, 0, 8192) == b"\xff" * 8192
    assert report["net"] == 8511
    artifacts[name] = q
    case = {"sha256": sha256(q).hexdigest()}
    for route, kill in [("best", 5477), ("base", 5786)]:
        old = Path(route + tag)
        new = Path(route + tag + "pack")
        counts = [int((d / "bank10.txt").read_text()) for d in (old, new)]
        assert counts[0] > 0 and counts[1] == 0
        for f in ("log.csv", "ppu.csv", "oam.bin", "palette.bin", "frames.bin"):
            data = (new / f).read_bytes()
            assert data and data == (old / f).read_bytes(), (new, f)
        # 最初の endFrame だけはまだ画像がなく、長さ0のレコードになる。
        assert data[:4] == bytes(4)
        offset = 4
        for _ in range(6399):
            size = struct.unpack_from("<I", data, offset)[0]
            assert data[offset + 4 : offset + 12] == b"\x89PNG\r\n\x1a\n"
            offset += size + 4
        assert offset == len(data)
        log = [
            list(map(int, x.split(",")))
            for x in (new / "log.csv").read_text().splitlines()
        ]
        assert (
            log[kill - 2][12] > 0
            and log[kill - 1][12] == 0
            and log[kill - 1][0] == kill
        )
        case[route] = {
            "bank10_before_after": counts,
            "frame_events": 6400,
            "png_frames_equal": 6399,
            "frames_sha256": sha256(data).hexdigest(),
            "kill_update": kill,
            "kill_frame": log[kill - 1][1] + 1,
        }
    cases[name] = case

for name, q in artifacts.items():
    (out / name).write_bytes(q)
info = {
    "saved_bytes": report["net"],
    "free_prg_bank": 10,
    "mask_bytes_saved": {
        b: x["saved"] for b, x in report["mask_before_relocation"].items()
    },
    "transfers": report["transfer"],
    "replay": cases,
}
(root / "results.json").write_text(json.dumps(info, indent=2) + "\n", "utf8")
with zipfile.ZipFile(out / "B30-Pack.zip", "w", zipfile.ZIP_DEFLATED) as z:
    for name in artifacts:
        z.write(out / name, name)
    for name in ("README.md", "results.json"):
        z.write(root / name, name)
with zipfile.ZipFile(out / "B30-Pack.zip") as z:
    assert z.testzip() is None
print(info["saved_bytes"], cases)
