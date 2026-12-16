"""同じパッド更新でB32と比較。画面差をレーザーの8×8枠内と共有色に分ける。"""

import hashlib
import json
import sys
from pathlib import Path

import numpy as np

src = Path(__file__).resolve().parent
sys.path.insert(0, str(src.parent / "b31"))
from verify import images, log, screen


def read(d, f):
    return Path(d, f).read_bytes()


def oam(d):
    return np.frombuffer(read(d, "oam.bin"), "u1").reshape(-1, 64, 4).astype(int)


def inspect(route, variant):
    old = route + ("b32std" if variant == "b33std" else "b32laser")
    new = route + variant
    count = 5477 if route == "best" else 5786
    a = log(old)
    assert np.array_equal(log(new), a)
    assert np.array_equal(a[:count, 3:18], log(route + "ref")[:count, 3:18])
    assert a[count - 1, 12] == 0 and a[count - 2, 12] > 0
    for name in ("ppu.csv", "beams.bin"):
        assert read(old, name) == read(new, name)
    old_oam = oam(old)
    expected = old_oam.copy()
    beam = np.isin(expected[:, :, 1], [80, 81, 82])
    if variant != "b33mix":
        expected[:, :, 2][beam] &= 0xFC
    assert np.array_equal(expected, oam(new))
    before = np.frombuffer(read(old, "palette.bin"), "u1").reshape(-1, 38)
    after = np.frombuffer(read(new, "palette.bin"), "u1").reshape(-1, 38)
    assert len(before) == len(after) == 6400
    diff = before != after
    if variant == "b33uniform":
        assert np.all(before[diff] == 0x21) and np.all(after[diff] == 0x2C)
        assert set(np.where(diff)[1]) == {8, 12, 16, 20}
    else:
        assert not diff.any()
    stats = np.zeros(4, int)
    # MesenのendFrameで取得するPNGは、直前の映像フレームでDMAしたOAMを表示する。
    ids = before[:, 0].astype(int) + 256 * before[:, 1].astype(int)
    shown = {
        int(ids[i]): int(ids[i - 1]) for i in range(1, len(ids)) if ids[i] != ids[i - 1]
    }
    for (n, pic), (m, other) in zip(images(old), images(new), strict=True):
        assert n == m
        if pic == other:
            continue
        v, w = screen(pic), screen(other)
        ys, xs = np.where(v != w)
        if len(ys) == 0:
            continue
        mask = np.zeros_like(v, dtype=bool)
        j = shown.get(n, 0) - 1
        for y, t, c, x in old_oam[j, beam[j]]:
            mask[y + 1 : y + 9, x : x + 8] = True
        out = ~mask[ys, xs]
        if out.any():
            assert variant == "b33uniform", n
            assert np.all(v[ys[out], xs[out]] == 0x64B0FF) and np.all(
                w[ys[out], xs[out]] == 0x48CDDE
            ), n
        stats += [int((~out).any()), int((~out).sum()), int(out.any()), int(out.sum())]
    return {
        "matching_updates": len(a),
        "kill_update": count,
        "kill_frame": int(a[count - 1, 1] + 1),
        "laser_sprites": int((beam & (old_oam[:, :, 0] < 239)).sum()),
        "changed_sprite_updates": int(stats[0]),
        "changed_sprite_pixels": int(stats[1]),
        "shared_color_updates": int(stats[2]),
        "shared_color_pixels": int(stats[3]),
        "warnings": [
            s
            for s in Path(new, "mesen.log").read_text().splitlines()
            if "Uninitialized" in s
        ],
    }


if __name__ == "__main__":
    result = {}
    for v in ["b33laser", "b33std", "b33uniform"]:
        result[v] = {
            "sha256": hashlib.sha256(Path(v + ".nes").read_bytes()).hexdigest()
        }
        for route in ["best", "base"]:
            result[v][route] = inspect(route, v)
            print(v, route, result[v][route], flush=True)
    Path("results33.json").write_text(json.dumps(result, indent=2) + "\n", "utf8")
