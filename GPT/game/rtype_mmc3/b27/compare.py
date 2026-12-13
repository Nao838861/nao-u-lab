"""同じ入力を再生した Mesen の静止画を無加工で表示する。"""

import base64
import hashlib
import json
from pathlib import Path

import numpy as np
from PIL import Image

root = Path(__file__).resolve().parent
variants = ["fixed11", "blue21", "b27", "cyan2c", "pale31"]


def log(mode, tag, count):
    a = np.loadtxt(mode + tag + "/log.csv", int, delimiter=",")[:count]
    assert len(a) == count and np.array_equal(a[:, 0], np.arange(1, count + 1))
    return a


def check(mode, end):
    ref, old = [log(mode, t, end) for t in ("ref", "b26")]
    pad = np.fromfile("max.pad" if mode == "best" else "final0.pad", "u1")[:end]
    out = {}
    for tag in variants if mode == "best" else ["b27"]:
        a = log(mode, tag, end)
        assert np.array_equal(a[:, 3:18], ref[:, 3:18]) and np.array_equal(a[:, 3], pad)
        assert (
            not np.any(a[:, [7, 14, 16]])
            and not a[:-1, 13].any()
            and a[-1, 13] == 1
            and a[-1, 12] == 0
        )
        # 21列目（0始まり）はレーザーの転送件数。復元マスク修正でここだけ変化する。
        assert np.array_equal(a[:, :21], old[:, :21]) and np.array_equal(
            a[:, 22:], old[:, 22:]
        )
        pp = np.loadtxt(mode + tag + "/ppu.csv", int, delimiter=",")
        assert not np.any(pp[pp[:, 0] <= end, 2] < 241)
        b, c = [
            np.fromfile(Path(mode + t) / "oam.bin", "u1").reshape(-1, 4)
            for t in ["b26", tag]
        ]
        if tag in ("b27", "fixed11"):
            assert np.array_equal(b, c)
        else:
            assert np.array_equal(b[:, [0, 1, 3]], c[:, [0, 1, 3]])
            d = b[:, 2] != c[:, 2]
            assert (
                np.isin(b[d, 1], [80, 81, 82]).all()
                and (b[d, 2] == 3).all()
                and (c[d, 2] == 0).all()
            )
        out[tag] = {
            "publish_frame": int(a[-1, 1]) + 1,
            "transfer_count_changes": int(np.sum(a[:, 21] != old[:, 21])),
        }
    return {
        "updates": end,
        "ref_frame": int(ref[-1, 1]) + 1,
        "b26_frame": int(old[-1, 1]) + 1,
        "variants": out,
    }


cases = [944, 4472, 2061, 2423, 3100, 4700, 400, 943, 945, 4471, 4473]
images = {}
for t in ["ref", "b26", *variants]:
    images[t] = {
        k: base64.b64encode(Path(f"best{t}/{k}.png").read_bytes()).decode()
        for k in cases
    }


def pixels(t, k):
    return np.array(Image.open(f"best{t}/{k}.png").convert("RGB"))


def lines(t):
    a = pixels(t, 4472)[96:144, :140, :]
    return int(np.sum((a == [21, 95, 217]).all(2)))


assert lines("b26") > 250 and lines("fixed11") < 100
assert (
    np.count_nonzero(
        np.any(pixels("b26", 944)[56:72] != pixels("fixed11", 944)[56:72], axis=2)
    )
    > 200
)
out = {mode: check(mode, n) for mode, n in [("best", 5477), ("base", 5786)]}
out["sha256"] = {
    t: hashlib.sha256(Path(t + ".nes").read_bytes()).hexdigest() for t in variants
}
out["boss_blue_pixels_same_palette"] = {t: lines(t) for t in ["b26", "fixed11"]}
Path("results.json").write_text(json.dumps(out, indent=2) + "\n")
print(out)
html = (
    (root / "viewer.html")
    .read_text("utf8")
    .replace("/*SCREENS*/null", json.dumps(images))
)
Path("compare.html").write_text(html, encoding="utf8")
