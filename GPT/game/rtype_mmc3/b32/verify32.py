"""MMC5とB31・B32の同じ更新で、砲台の登録と横8枚制限を調べる。"""

import hashlib
import json
import sys
from pathlib import Path

import numpy as np

src = Path(__file__).resolve().parent
sys.path.insert(0, str(src.parent / "b31"))
from verify import images, log, screen


def visible(tag):
    rows = np.fromfile(tag + "/oam.bin", "u1").reshape(-1, 64, 4).astype(int)
    d = {}
    for n, q in enumerate(rows[:3500], 1):
        for i, (y, t, c, x) in enumerate(q):
            if y not in (33, 47, 61, 169) or not 240 <= t <= 242:
                continue
            delta = np.arange(y, y + 8) - q[:i, 0, None]
            take = ((delta >= 0) & (delta < 8)).sum(0) < 8
            d[n, int(y), int(x)] = (int(t), int(c), i, tuple(take))
    return d


def summary(l, r):
    g = l.keys() & r.keys()
    return {
        "mmc5": len(l),
        "mmc3": len(r),
        "common": len(g),
        "same_tile_attr": sum(l[e][:2] == r[e][:2] for e in g),
        "same_index": sum(l[e][2] == r[e][2] for e in g),
        "differing_scanlines": sum(l[e][3] != r[e][3] for e in g),
        "clipped_mmc5": sum(not all(l[e][3]) for e in l),
        "clipped_mmc3": sum(not all(r[e][3]) for e in r),
    }


def run(route, tag, limit):
    old = route + "b31" + tag
    new = route + "b32" + tag
    ref = log(route + "ref")
    # 照合するゲーム更新ログは画面タイミングを含む。全OAMも照合。
    a, b = log(old), log(new)
    assert b[limit - 2, 12] > 0 and b[limit - 1, 12] == 0
    assert np.array_equal(b[:limit, 3:18], ref[:limit, 3:18])
    ppu = np.loadtxt(new + "/ppu.csv", int, delimiter=",")
    assert ppu[:, 2].min() >= 241 and ppu[:, 2].max() <= 260
    trial = {
        "kill_update": limit,
        "kill_frames_mmc5_b31_b32": [int(q[limit - 1, 1] + 1) for q in (ref, a, b)],
        "ppu_last_line": int(ppu[:, 2].max()),
        "warnings": [
            line
            for line in Path(new, "mesen.log").read_text().splitlines()
            if "Uninitialized" in line
        ],
    }
    assert np.array_equal(a, b), (
        len(a),
        len(b),
        np.where((a[:limit] != b[:limit]).any(1))[0][:20],
    )
    assert Path(old, "oam.bin").read_bytes() == Path(new, "oam.bin").read_bytes()
    trial["matching_b31_updates"] = len(b)
    # 台座のある走査線以外、またはボス登場以降の差を別途確認。
    outside = []
    for (n, pic), (j, other) in zip(images(old), images(new), strict=True):
        assert n == j
        if pic == other:
            continue
        ys, _xs = np.where(screen(pic) != screen(other))
        mask = (ys < 32) | ((ys >= 72) & (ys < 168)) | (ys >= 184) | (n >= 3708)
        if mask.any():
            outside.append([n, int(mask.sum()), int(ys[mask][0])])
    trial["other_screen_diffs"] = outside
    states = np.fromfile(new + "/mounts.bin", "u1").reshape(-1, 22)
    kills = np.argwhere(states[:3500, 1:21] == 12)
    assert len(kills) > 0 and states[:, 21].max() <= 20
    assert all(states[n, 21] and 0 in states[n + 1 : n + 12, 21] for n, i in kills)
    trial["removed_ids"] = (kills[:, 1] + 1).tolist()
    trial["pending_updates"] = int((states[:, 21] > 0).sum())
    r = visible(new)
    l = visible(route + "ref")
    for key, ys in [("ceiling", [33, 47, 61]), ("floor", [169])]:
        trial[key] = summary(
            *[{k: v for k, v in t.items() if k[1] in ys} for t in (l, r)]
        )
    return trial


if __name__ == "__main__":
    results = {}
    for variant in ("laser", "std"):
        data = Path("b32" + variant + ".nes").read_bytes()
        assert len(data) == 786448 and data[4:7] == bytes([32, 32, 65])
        obj = {"sha256": hashlib.sha256(data).hexdigest()}
        results[variant] = obj
        for route, n in (("best", 5477), ("base", 5786)):
            obj[route] = run(route, variant, n)
            print(route, variant, obj[route])
    Path("results32.json").write_text(json.dumps(results, indent=2) + "\n", "utf8")
