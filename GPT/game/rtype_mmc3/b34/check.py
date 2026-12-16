"""実行用のタイル番号とCHRを復号し、同じパッド入力の実測値と合わせて検証する。"""

import hashlib
import json
import sys
from pathlib import Path

import numpy as np

from build import BASES, DRAW, START, build, program

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "b31"))
from verify import beams, images, log, screen


def gaps(p):
    bits = np.unpackbits(np.frombuffer(p[START : START + 1024], "u1")).reshape(
        64, 2, 8, 8
    )
    tiles = bits.any(axis=1)
    counts = []
    for n in range(32):
        mask = np.zeros((48, 56), bool)
        for pc in program(p, n):
            x, y, t = p[pc + 4] * 8, p[pc + 18] * 8, p[pc + 31]
            dest = int.from_bytes(p[pc + 33 : pc + 35], "little")
            if dest != 0x8040:
                assert dest in DRAW.values()
                base = 16 + 8192 * (42 + n // 4)
                t = p[base + dest - 0x8000 + 27]
                assert DRAW[t] == dest
            mask[y : y + 8, x : x + 8] = tiles[t]
        counts.append(
            sum(int((z[:, :-2] & ~z[:, 1:-1] & z[:, 2:]).sum()) for z in [mask, mask.T])
        )
    return sum(counts)


def inspect(route, tag):
    old, new = route + "b33" + tag, route + "b34" + tag
    a, b, r = map(log, [old, new, route + "ref"])
    end = 5477 if route == "best" else 5786
    common = min(len(a), len(b))
    # 1は実時間フレーム、21は$76FF（BG差分転送件数）。
    cols = [i for i in range(a.shape[1]) if i not in (1, 21)]
    assert np.array_equal(a[:common, cols], b[:common, cols])
    assert np.array_equal(b[:end, 3:18], r[:end, 3:18])
    assert b[end - 1, 12] == 0 and b[end - 2, 12] > 0
    assert (
        Path(old, "oam.bin").read_bytes()[: common * 256]
        == Path(new, "oam.bin").read_bytes()[: common * 256]
    )
    assert len(Path(new, "palette.bin").read_bytes()) == 6400 * 38
    v, w = beams(old)[:common], beams(new)[:common]
    assert np.array_equal(v[:, 7:200], w[:, 7:200])
    ids = np.flatnonzero(b[:, 24:26].any(axis=1))
    lo, hi = int(ids[0]) + 1, int(ids[-1]) + 3
    changed = []
    outside = []
    for (i, p), (j, q) in zip(images(old), images(new)):
        assert i == j
        if p == q:
            continue
        y, x = np.where(screen(p) != screen(q))
        if not len(x):
            continue
        if lo <= i <= hi:
            changed.append(i)
        else:
            outside.append([i, len(x), int(y.min()), int(y.max())])
    assert len(changed) > 100
    return {
        "matching_updates": common,
        "aa_transfer_max": [int(z[lo - 1 : hi, 21].max()) for z in (a, b)],
        "aa_transfer_sum": [int(z[lo - 1 : hi, 21].sum()) for z in (a, b)],
        "aa_extra_frames": [
            int(z[hi - 1, 1] - z[lo - 1, 1] - (hi - lo)) for z in (a, b)
        ],
        "kill_update": end,
        "kill_frames": {
            k: int(z[end - 1, 1]) + 1 for k, z in [("B33", a), ("B34", b), ("MMC5", r)]
        },
        "changed_aa": [min(changed), max(changed), len(changed)],
        "other_diffs": outside,
        "warnings": [
            s
            for s in Path(new, "mesen.log").read_text().splitlines()
            if "Uninitialized" in s
        ],
    }


if __name__ == "__main__":
    results = {}
    for tag in BASES:
        p, q = [Path(t + tag + ".nes").read_bytes() for t in ["b33", "b34"]]
        assert q == build(p)
        assert gaps(q) == 0
        row = results[tag] = {
            "sha256": hashlib.sha256(q).hexdigest(),
            "gap_counts": [gaps(p), gaps(q)],
        }
        for route in ["best", "base"]:
            row[route] = inspect(route, tag)
            print(tag, route, str(row[route])[:320], flush=True)
    Path("results34.json").write_text(json.dumps(results, indent=2) + "\n", "utf8")
