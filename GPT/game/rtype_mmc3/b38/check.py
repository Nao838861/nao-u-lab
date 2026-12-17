"""更新・敵枠の描画順・横8枚制限をMMC5 PRG736およびB37と照合する。"""

import hashlib
import json
import sys
from pathlib import Path

import numpy as np

from build import base, build, src

root = Path(sys.argv[1]) if len(sys.argv) > 1 else Path.cwd()


def log(d):
    return np.loadtxt(Path(d) / "log.csv", int, delimiter=",")


def timing(d, end):
    a = log(str(d))
    v = np.fromfile(d / "palette.bin", "<u2").reshape(6400, 19)[:, 0]
    same = v[1:][(v[:-1] == v[1:]) & (v[1:] > 0) & (v[1:] < end)]
    return {"kill_frame": int(a[end - 1, 1]) + 1, "repeats": same.tolist()}


def oam(d):
    return np.fromfile(d / "oam.bin", "u1").reshape(-1, 64, 4).astype(int)


def seq(d):
    return (
        np.fromfile(Path("seq" + d, "order.bin"), "u1")
        .reshape(-1, 96)[:3706]
        .astype(int)
    )


def active(x):
    return [
        k - 16 for k in x[48:] if 16 <= k < 26 and (x[8 + k - 16] or x[38 + k - 16])
    ]


def compare_slots(a, b):
    assert len(a) == len(b) == 3706 and np.array_equal(a[:, 0], b[:, 0])
    pairs = [(active(u), active(v)) for u, v in zip(a, b)]
    diff = [j for j, (u, v) in enumerate(pairs, 1) if u != v]
    common = [
        j
        for j, (u, v) in enumerate(pairs, 1)
        if [i for i in u if i in v] != [i for i in v if i in u]
    ]
    return {
        "active_order_diffs": diff,
        "active_order_equal": len(a) - len(diff),
        "common_order_diffs": common,
    }


def mask(q):
    # OAM Yは画面上端から1を引いた値。各行でOAM先頭8枚に入るかを記録。
    y = q[:, 0]
    # 各スプライトの8行のうち先行するエントリーが8枚以上の行を落とす。
    dy = y[:, None, None] + np.arange(8) - y[None, :, None]
    first = np.arange(64)[None, :, None] < np.arange(64)[:, None, None]
    return (first & (dy >= 0) & (dy < 8)).sum(1) < 8


def robot(z):
    out = []
    for n in range(3055, 3078):
        q = z[n - 1]
        ix = np.flatnonzero((q[:, 0] < 239) & (q[:, 1] >= 188) & (q[:, 1] <= 204))
        assert len(ix) == 15 and q[ix[:3], 1].tolist() == [188, 189, 190]
        out.append((q[ix], int(ix[0]), mask(q)[ix]))
    return out


def ceiling(a, b):
    def get(q):
        return {
            (y, x): (tile, attr, i)
            for i, (y, tile, attr, x) in enumerate(q)
            if 240 <= tile <= 242 and y in (33, 47, 61, 169)
        }

    total = [0, 0]
    different = [0, 0]
    attrs = [0, 0]
    for u, v in zip(a[:3500], b[:3500]):
        x, y = get(u), get(v)
        if x.keys() & y.keys():
            m, k = mask(u), mask(v)
            for p in x.keys() & y.keys():
                t = int(p[0] == 169)
                total[t] += 1
                attrs[t] += int(x[p][:2] != y[p][:2])
                different[t] += int(not np.array_equal(m[x[p][2]], k[y[p][2]]))
    return {
        "shared": total,
        "attribute_or_tile_diff": attrs,
        "scanline_diff": different,
    }


def check(route, end):
    old = Path(route + "b37laser")
    ref = Path(route + "ref")
    new = root / (route + "b38laser")
    a, b, c = map(seq, [route + "ref", route + "b37laser", route + "b38laser"])
    assert np.array_equal(a[:, 1:3], c[:, 1:3])
    data = {
        "kill_update": end,
        "MMC5": timing(ref, end),
        "B37": timing(old, end),
        "B38": timing(new, end),
        "selected": int(sum(a[:, 3] != 255)),
        "priority_delta": (np.flatnonzero(a[:, 3] != c[:, 3]) + 1).tolist(),
        "order37": compare_slots(a, b),
        "order38": compare_slots(a, c),
    }
    assert data["order38"]["active_order_equal"] > data["order37"]["active_order_equal"]
    assert not data["order38"]["common_order_diffs"]
    assert data["priority_delta"] == ([] if route == "best" else [3333, 3335, 3337])
    for tag in base:
        d = root / (route + "b38" + tag)
        q = log(str(d))
        assert np.array_equal(log(str(ref))[:end, 3:18], q[:end, 3:18])
        assert q[end - 2, 12] > 0 and q[end - 1, 12] == 0
        assert timing(d, end) == data["B38"]
        assert (d / "oam.bin").read_bytes() == Path(
            "seq" + route + "b38laser", "oam.bin"
        ).read_bytes()
        assert np.all(oam(d)[:3706, 63, 0] >= 239)
        assert not (q[:end, [7, 14, 16]]).any()
        assert np.array_equal(
            q[:end, 3],
            np.fromfile(
                "max.pad" if route == "best" else "final0.pad", "u1", count=end
            ),
        )
        if route == "best":
            assert q[:end, 15].max() == 6
            assert all(np.any((q[:end, 8] == 3) & (q[:end, 11] == k)) for k in (1, 2))
        p = np.loadtxt(d / "ppu.csv", int, delimiter=",")
        assert p[:, 2].min() >= 241 and p[:, 2].max() <= 260
    u, v, w = map(oam, [ref, old, new])
    data["turrets37"] = ceiling(u, v)
    data["turrets38"] = ceiling(u, w)
    data["boss_active_oam_diffs"] = sum(
        not np.array_equal(x[x[:, 0] < 239], y[y[:, 0] < 239])
        for x, y in zip(v[3707:end], w[3707:end])
    )
    assert data["boss_active_oam_diffs"] == 0
    assert data["turrets38"]["scanline_diff"] == [0, 0]
    if route == "best":
        left, m, r = map(robot, (u, v, w))
        assert all(
            np.array_equal(s[0], t[0]) and np.array_equal(t[0], z[0])
            for s, t, z in zip(left, m, r)
        )
        assert all(np.array_equal(s[2], t[2]) for s, t in zip(left, r))
        for label, rows in [("MMC5", left), ("B37", m), ("B38", r)]:
            data[label]["top_visible"] = [
                i for i, x in enumerate(rows, 3055) if x[2][1:3].all()
            ]
    return data


if __name__ == "__main__":
    ref = Path("ref.nes").read_bytes()
    result = {}
    for tag, sha in base.items():
        raw = Path("b37" + tag + ".nes").read_bytes()
        assert hashlib.sha256(raw).hexdigest() == sha
        p = build(raw, ref)
        assert p == (root / ("b38" + tag + ".nes")).read_bytes()
        result[tag] = hashlib.sha256(p).hexdigest()
    for r, end in [("best", 5477), ("base", 5786)]:
        result[r] = check(r, end)
        d = result[r]
        print(
            r, d["B38"], d["priority_delta"], d["turrets38"], d["boss_active_oam_diffs"]
        )
        for k in ("order37", "order38"):
            print(k, len(d[k]["active_order_diffs"]), len(d[k]["common_order_diffs"]))
    (src / "results38.json").write_text(json.dumps(result, indent=2) + "\n", "utf8")
