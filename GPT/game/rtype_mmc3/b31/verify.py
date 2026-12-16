"""入力、ボスHP、反射の候補列と実表示を確認する。"""

import hashlib
import io
import json
import struct
from pathlib import Path

import numpy as np
from PIL import Image


def log(d):
    return np.loadtxt(d + "/log.csv", int, delimiter=",")


def beams(d):
    return np.fromfile(d + "/beams.bin", "u1").reshape(-1, 584)


def images(d):
    meta = np.fromfile(d + "/palette.bin", "u1").reshape(-1, 38)
    with open(d + "/frames.bin", "rb") as f:
        prev = -1
        for v in meta[:, 0].astype(int) + 256 * meta[:, 1].astype(int):
            data = f.read(struct.unpack("<I", f.read(4))[0])
            if data and v != prev:
                yield int(v), data
            prev = v


def screen(data):
    with Image.open(io.BytesIO(data)) as im:
        return (
            np.frombuffer(im.tobytes("raw", "BGRX"), "<u4").reshape(240, 256) & 0xFFFFFF
        )


def around(m):
    # チェビシェフ距離1の範囲。端は画面外に回り込ませない。
    x = m.copy()
    x[:, 1:] |= m[:, :-1]
    x[:, :-1] |= m[:, 1:]
    y = x.copy()
    y[1:] |= x[:-1]
    y[:-1] |= x[1:]
    return y


def score(route, limit, trial):
    # 同じ更新で実際に見えるMMC5の水色の芯の位置を基準にする。
    ref = log(route + "ref")
    tags = ("ref", "pickpack", trial)
    pics = [dict(images(route + t)) for t in tags]
    counts = {}
    for i in range(2, limit):
        if (
            not ref[i - 1, 26]
            or ref[i - 1, 24:26].any()
            or not all(i in x for x in pics)
        ):
            continue
        which = (
            "ring"
            if i < 1627
            else "road"
            if i < 3708
            else "entry"
            if ref[i - 1, 6] < 1334
            else "boss"
        )
        rgb = screen(pics[0][i])
        core = (rgb == 0xB5EBF2) & around(rgb == 0x155FD9)
        core[:28] = False
        core[210:] = False
        if not core.any():
            continue
        # 8×8領域内に青い縁が隣接する芯が複数画素ある位置を使う。
        blocks = core.reshape(30, 8, 32, 8).sum((1, 3))
        core &= (blocks >= 4).repeat(8, axis=0).repeat(8, axis=1)
        if not core.any():
            continue
        row = counts.setdefault(which, np.zeros(6, int))
        hits = []
        for imageset in pics[1:]:
            rgb = screen(imageset[i])
            # スクロール境界で2～3画素ずれるため、1タイルより小さい±3まで数える。
            seen = around(
                around(
                    around((rgb == 0x64B0FF) | (rgb == 0x155FD9) | (rgb == 0xB5EBF2))
                )
            )
            hits.append(np.count_nonzero(seen & core))
        row += [1, int(core.sum()), *hits, int(hits[0] == 0), int(hits[1] == 0)]
    return {
        s: dict(
            zip(
                (
                    "updates",
                    "target_pixels",
                    "old_pixels",
                    "new_pixels",
                    "old_empty",
                    "new_empty",
                ),
                map(int, c),
            )
        )
        for s, c in counts.items()
    }


def check(route, limit, trial, kill=True):
    old = route + "pickpack"
    new = route + trial
    a, b, r = [log(q)[:limit] for q in (old, new, route + "ref")]
    assert len(r) == len(a) == len(b) == limit
    assert np.array_equal(b[:, 3:18], r[:, 3:18])
    assert np.array_equal(a[:, np.r_[3:21, 22, 24:27]], b[:, np.r_[3:21, 22, 24:27]])
    if kill:
        assert b[-1, 12] == 0 and b[-2, 12] > 0
    before, after = [beams(q)[:limit] for q in (old, new)]
    for i, (x, y) in enumerate(zip(before, after)):
        assert np.array_equal(x[:3], y[:3]) and np.array_equal(x[5:8], y[5:8])
        n = x[7]
        assert np.array_equal(
            x[8:296].reshape(3, 96)[:, :n], y[8:296].reshape(3, 96)[:, :n]
        ), (new, i)
    ppu = np.loadtxt(new + "/ppu.csv", int, delimiter=",")
    assert ppu[:, 2].min() >= 241 and ppu[:, 2].max() <= 260
    warnings = [
        x
        for x in Path(new, "mesen.log").read_text().splitlines()
        if "Uninitialized" in x
    ]
    result = {
        "updates": limit,
        "frames_mmc5_old_new": [int(x[-1, 1] + 1) for x in (r, a, b)],
        "ppu_last_line": int(ppu[:, 2].max()),
        "warnings": warnings,
    }
    if route == "near":
        # 下壁で折り返した直後の8×8。B30では丸ごと黒になる。
        rows = []
        for tag in ("ref", "pickpack", trial):
            tile = screen(dict(images("near" + tag))[4030])[176:184, 90:98]
            rows.append(
                int(np.isin(tile, [0x155FD9, 0xB5EBF2, 0x64B0FF]).any(axis=1).sum())
            )
        assert rows[0] > 0 and rows[1] == 0 and rows[2] == 8, rows
        result["bounce_rows_mmc5_old_new"] = rows
    return result


if __name__ == "__main__":
    result = {}
    for tag in ["b31laser", "b31std"]:
        rom = Path(tag + ".nes").read_bytes()
        assert len(rom) == 786448 and rom[4:7] == bytes((32, 32, 65))
        assert rom[16 + 10 * 8192 : 16 + 11 * 8192] == bytes([255]) * 8192
        result[tag] = {"sha256": hashlib.sha256(rom).hexdigest()}
        for route, n in [("best", 5477), ("base", 5786), ("near", 4149)]:
            trial = check(route, n, tag, route != "near")
            if tag == "b31laser":
                trial["screen"] = score(route, n, tag)
            print(tag, route, trial, flush=True)
            result[tag][route] = trial
    Path("results.json").write_text(json.dumps(result, indent=2) + "\n", "utf8")
