import hashlib
import json
from collections import Counter
from pathlib import Path

import numpy as np


def bg(tag):
    i = 16 + 40 * 8192
    return Path(tag + ".nes").read_bytes()[i : i + 8192]


def addr(x, y):
    return 0x2000 + ((x >> 5) & 1) * 1024 + 32 * y + (x & 31)


def check(mode, end):
    data = np.fromfile(mode + "b26/arc.bin", "u1").reshape(3707, 458).astype(int)
    ref, old, new = [
        np.loadtxt(mode + t + "/log.csv", int, delimiter=",")[:end]
        for t in ["ref", "b25", "b26"]
    ]
    pad = np.fromfile("max.pad" if mode == "best" else "final0.pad", "u1")
    for a in (ref, old, new):
        assert np.array_equal(a[:, 3:18], ref[:, 3:18]) and np.array_equal(
            a[:, 3], pad[:end]
        )
        assert (
            not np.any(a[:, [7, 14, 16]])
            and not a[:-1, 13].any()
            and a[-1, 13] == 1
            and a[-1, 12] == 0
        )
    assert np.array_equal(old[:, 22:], new[:, 22:])
    pp = np.loadtxt(mode + "b26/ppu.csv", int, delimiter=",")
    assert not np.any(pp[pp[:, 0] <= end, 2] < 241)
    m, n = bg("b25"), bg("b26")
    prev = {}
    stat = []
    spill = []
    for i, row in enumerate(data, 1):
        count, cam, writes, pending = row[:4]
        if cam < 62:
            continue
        assert writes <= 53 and count <= 63
        raw = row[8:296].reshape(3, 96)[:, :count].T
        cells = {}
        if new[i - 1, 24:].any():
            for x, y, t in raw:
                assert (
                    0 <= x < 32 and 3 <= y <= 27 and (2 <= t <= 40 or 59 <= t <= 61)
                ), (i, x, y, t)
                cells.setdefault((cam + x, y), 192 + t)
        curr = {k: t for k, t in cells.items() if n[k[1] * 256 + k[0]] != 255}
        changed = [(addr(*k), v) for k, v in curr.items() if prev.get(k) != v]
        erase = [(addr(x, y), n[y * 256 + x]) for x, y in prev if (x, y) not in curr]
        actual = [
            (lo + 256 * hi, t) for lo, hi, t in row[296:].reshape(3, 54)[:, :writes].T
        ]
        want = Counter(changed + erase + spill)
        missing = want - Counter(actual)
        assert not Counter(actual) - want and sum(missing.values()) == pending, (
            i,
            actual,
            changed,
            erase,
            missing,
            pending,
        )
        spill = list(missing.elements())
        stat.append(
            {
                "update": i,
                "candidates": count,
                "unique": len(cells),
                "blocked_before": sum(m[y * 256 + x] == 255 for x, y in cells),
                "blocked": len(cells) - len(curr),
                "retained": len(curr) - len(changed),
                "draw": len(changed),
                "restore": len(erase),
                "writes_before": old[i - 1, 21],
                "writes": writes,
                "pending": pending,
            }
        )
        prev = curr
    assert not spill

    def summary(begin, stop):
        rows = [a for a in stat if begin <= a["update"] <= stop]
        return {k: sum(a[k] for a in rows) for k in rows[0] if k != "update"} | {
            "peak": max(a["writes"] for a in rows)
        }

    out = {
        "frames": {
            str(j): [a[j - 1, 1] + 1 for a in (ref, old, new)]
            for j in [1636, 2124, 2401, 3047, 3707, 4377, end]
        },
        "stage": summary(1, 3707),
        "peak_candidates": max(a["candidates"] for a in stat),
    }
    if mode == "best":
        out["sample"] = next(a for a in stat if a["update"] == 2401)
        out["screenshot_area"] = next(a for a in stat if a["update"] == 2423)
        out["nearby"] = summary(2350, 2450)
        out["max_aa"] = summary(2124, 3046)
    print(out, flush=True)
    return out


if __name__ == "__main__":
    result = {k: check(k, end) for k, end in [("best", 5477), ("base", 5786)]}
    result["sha256"] = hashlib.sha256(Path("b26.nes").read_bytes()).hexdigest()
    Path("delta.json").write_text(json.dumps(result, indent=2, default=int) + "\n")
