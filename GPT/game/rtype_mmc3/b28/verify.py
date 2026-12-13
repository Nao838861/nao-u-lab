"""撃破更新と、その直後の演出、クリア曲開始を別に比較する。"""

import hashlib
import json
import sys
from pathlib import Path

import numpy as np

prefix = sys.argv[1] if len(sys.argv) > 1 else ""


def load(t, name):
    return np.loadtxt(prefix + t + "/" + name + ".csv", int, delimiter=",")


def ending(t):
    return np.fromfile(prefix + t + "/ending.bin", "u1").reshape(256, 2470)


def blasts(q):
    for row in q[:, 2214:].reshape(-1, 64, 4):
        y, t = row[:, 0], row[:, 1]
        yield row[(y < 240) & (t >= 128) & (t != 227)].tobytes()


def check(mode, end, pad):
    ref, old, new = [mode + t for t in ("ref", "b27", "b28")]
    a, b, c = [load(t, "log")[:end] for t in (ref, old, new)]
    assert np.array_equal(c[:, 0], np.arange(1, end + 1))
    assert np.array_equal(c[:, 3:18], a[:, 3:18])
    assert np.array_equal(c[:, 3], np.fromfile(pad, "u1")[:end])
    assert np.array_equal(b[:-1], c[:-1]) and np.array_equal(b[-1, :23], c[-1, :23])
    assert (
        not c[:-1, 13].any()
        and c[-1, 13] == 1
        and c[-1, 12] == 0
        and not c[:, [7, 14, 16]].any()
    )
    assert np.array_equal(
        *[
            np.fromfile(prefix + t + "/oam.bin", "u1", count=256 * (end - 1))
            for t in [old, new]
        ]
    )
    pp = load(new, "ppu")
    assert np.all((pp[:, 2] >= 241) & (pp[:, 2] <= 260))
    q = ending(new)
    assert np.array_equal(q[:, 11], np.arange(256))
    assert np.all(q[:, 23] == q[0, 23]) and np.all(q[:, 63] == q[0, 63])
    assert np.array_equal(q[:, 2187] == 17, ending(ref)[:, 2187] == 17)
    aa = list(blasts(q))
    bb = list(blasts(ending(ref)))
    assert all(aa[1:158]) and not any(aa[158:])
    # 最後の火花が撃破時の尻尾の先にあるか。バンク58は19節×2バイト×157位相。
    tail = 16 + 58 * 8192 + int(q[0, 63]) * 38
    x, y = Path("b28.nes").read_bytes()[tail + 36 : tail + 38]
    assert aa[157] == bytes([y + 11, 234, 1, x - 4])
    matching = sum(x == y for x, y in zip(aa[1:112], bb[1:112]))
    # 同梱入力は撃破後にも上移動が残る。自機が1枠多いコマは
    # OAMの上限まで同じ順で出し、最後の1枚だけを省く。
    for i in range(1, 112):
        if aa[i] != bb[i]:
            assert mode == "base" and aa[i] == bb[i][:-4] and q[i, 6 + 0x3C] == 252
    assert matching == (111 if mode == "best" else 105)

    def noise(t):
        s = load(t, "sfx")
        return s[(s[:, 0] < 220) & np.isin(s[:, 1], [0x400C, 0x400E]), :3]

    ns = noise(new)
    assert np.array_equal(ns + np.array([1, 0, 0]), noise(ref))
    music = [load(t, "sfx") for t in [old, new]]
    assert np.array_equal(*[x[x[:, 0] >= 220] for x in music])
    return {
        "updates": end,
        "frames": [int(x[-1, 1] + 1) for x in [a, b, c]],
        "same_oam_first_111": matching,
        "tail_phase": int(q[0, 63]),
        "tip_xy": [x, y + 16],
        "noise_writes": len(ns),
        "last_spark": max(i for i, row in enumerate(aa) if row),
        "latest_ppumask": int(pp[:, 2].max()),
    }


result = {
    "sha256": hashlib.sha256(Path("b28.nes").read_bytes()).hexdigest(),
    "best": check("best", 5477, "max.pad"),
    "base": check("base", 5786, "final0.pad"),
}
print(result)
Path("results.json").write_text(json.dumps(result, indent=2) + "\n", encoding="utf8")
