"""同一のパッド列で、MMC5とB29・B30の描画と撃破までの状態を照合。"""

import hashlib
import json
from collections import Counter
from pathlib import Path

import numpy as np


def oam(d, n):
    return np.fromfile(d / "oam.bin", "u1", count=n * 256).reshape(n, 64, 4).astype(int)


def entries(o, start, end, lo, hi, shift=0):
    a = o[start - 1 : end]
    ids = np.argwhere((a[:, :, 0] < 239) & (a[:, :, 1] >= lo) & (a[:, :, 1] <= hi))
    return Counter(
        (int(i + start), int(y), int(t + shift), int(p), int(x))
        for i, j in ids
        for y, t, p, x in [a[i, j]]
    )


def check(mode, n, pad):
    dirs = [Path(mode + t) for t in ("ref", "b29", "b30")]
    ref, old, new = [
        np.loadtxt(d / "log.csv", int, delimiter=",", max_rows=n) for d in dirs
    ]
    assert np.array_equal(new[:, 0], np.arange(1, n + 1))
    assert np.array_equal(new[:, 3], np.fromfile(pad, "u1", count=n))
    assert np.array_equal(new[:, 3:18], ref[:, 3:18])
    assert np.array_equal(new[:, 3:23], old[:, 3:23]) and np.array_equal(
        new[:, 24:], old[:, 24:]
    )
    assert not new[:, [7, 14, 16]].any() and not new[:-1, 13].any() and new[-1, 13] == 1
    r, b, c = [oam(d, n) for d in dirs]
    missiles = []
    for start, end in [(1, 1100), (1510, 2100)]:
        expected = entries(r, start, end, 249, 253)
        got = entries(c, start, end, 75, 79, 174)
        assert expected == got, (
            list((expected - got).items())[:4],
            list((got - expected).items())[:4],
        )
        missiles.append(got.total())
    robot = entries(r, 2600, 3480, 139, 204)
    got = entries(c, 2600, 3480, 139, 204)
    shots = entries(r, 2600, 3480, 243, 250)
    actual = entries(c, 2600, 3480, 243, 250)
    assert shots == actual
    # 各コマ共通の絵柄について、位置が同じで色指定だけ異なる分を集計。
    shared_colors = sum(
        1
        for i, y, t, col, x in robot - got
        if any((i, y, t, k, x) in got for k in range(4))
    )
    if mode == "best":
        # PPUから読んだ値で、触手と共用する各象限が元に戻ることも確認。
        trace = np.loadtxt(dirs[2] / "attr.csv", int, delimiter=",")
        phase = trace[:, 2]
        assert set(phase) == set(range(157))
        for index, shift, lo, hi in [
            (3, 0, 72, 134),
            (3, 2, 86, 130),
            (4, 6, 133, 22),
            (5, 0, 135, 151),
            (5, 2, 129, 148),
        ]:
            want = np.where((phase - lo) % 157 < (hi - lo) % 157, 3, 1)
            assert np.array_equal((trace[:, index] >> shift) & 3, want)
        assert (trace[:, 6] == 255).all() and ((trace[:, 7] & 15) == 15).all()
        for j in (2810, 2880, 3047, 3200):
            assert entries(r, j, j, 139, 204) == entries(c, j, j, 139, 204)
    assert np.all(new[-1, 1] <= old[-1, 1])
    print(
        mode,
        missiles,
        "robot",
        robot.total(),
        (robot - got).total(),
        (got - robot).total(),
        "shots",
        shots.total(),
        (shots - actual).total(),
        (actual - shots).total(),
    )
    print(
        "changes",
        [
            (j, int(np.sum(b[j - 1] != c[j - 1])))
            for j in [132, 312, 1422, 2124, 2810, 3640, 4200, 4700, 5114]
        ],
    )
    print("log", new[-1])
    v = np.loadtxt(dirs[2] / "ppu.csv", int, delimiter=",")
    assert np.all((v[:, 2] >= 241) & (v[:, 2] <= 260))
    irq = np.loadtxt(dirs[2] / "irq.csv", int, delimiter=",")
    dots = (irq[:, 2] * 341 + irq[:, 3]).reshape(-1, 8, 4) - (
        np.array([32, 48, 80, 120, 144, 168, 200, 216]) - 1
    )[None, :, None] * 341
    key = np.concatenate([dots[:, :5, 1:3].ravel(), dots[:, 5:, 0].ravel()])
    assert key.min() >= 248 and key.max() < 325
    q, rq = [
        np.fromfile(d / "demo.bin", "u1").reshape(-1, 2407)[700]
        for d in [dirs[2], dirs[0]]
    ]
    assert np.array_equal(q[762:767] + 63, rq[762:767])
    pal = np.fromfile(dirs[2] / "palette.bin", "u1").reshape(-1, 38)
    changes = [
        (int(row[0]) + 256 * int(row[1]), row[6:10].tobytes().hex())
        for row in pal[1:][np.any(pal[1:, 6:10] != pal[:-1, 6:10], axis=1)]
    ]
    changes = [(i, v) for i, v in changes if 0 < i <= 3706]
    assert [i for i, _ in changes] == [144, 204, 256, 3421, 3473, 3706]
    print("shared_colors", shared_colors)
    return {
        "missile_entries": missiles,
        "robot_entries": robot.total(),
        "robot_missing": (robot - got).total(),
        "robot_same_position_different_color": shared_colors,
        "robot_extra": (got - robot).total(),
        "robot_shots": shots.total(),
        "shots_missing": (shots - actual).total(),
        "shots_extra": (actual - shots).total(),
        "palette": changes,
        "updates": n,
        "kill_frames": [int(s[-1, 1]) + 1 for s in (ref, old, new)],
        "score": 5000 + 100 * int(q[-1]),
        "irq_dots": [int(key.min()), int(key.max())],
    }


p = Path("b30.nes").read_bytes()
reference = Path("ref.nes").read_bytes()
for page in (2, 6):
    a = 524304 + 1024 * page + 75 * 16
    b = 16 + 736 * 1024 + 762 * 1024 + (249 - 128) * 16
    assert p[a : a + 80] == reference[b : b + 80]
for y in (14, 16):
    for x in range(12, 20, 2):
        k = 16 + 4 * 8192 + 0x2A8 + 960 + y // 4 * 8 + x // 4
        assert (p[k] >> ((x & 2) + 2 * (y & 2))) & 3 == 3
assert len(p) == 786448 and p[4:7] == bytes([32, 32, 65])
out = {
    "sha256": hashlib.sha256(p).hexdigest(),
    "best": check("best", 5477, "max.pad"),
    "base": check("base", 5786, "final0.pad"),
}
Path("results.json").write_text(json.dumps(out, indent=2) + "\n")
