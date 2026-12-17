"""2入力を同一更新で照合し、B38と同じ黒い隙間を基準に補完量を測る。"""

import hashlib
import json
from pathlib import Path

import numpy as np
from build40 import art, bases, build, decode, frames, load, pixels, pos, poses, src
from check39 import fields, ids, oam


def measure(r, end):
    old, new, ref, baseline = [
        Path(r + k) for k in ("b39laser", "b40laser", "ref", "b38laser")
    ]
    a, b, c = map(load, (old, new, ref))
    assert len(b) >= end and b[end - 2, 12] > 0 and b[end - 1, 12] == 0
    assert np.array_equal(b[:end, 3:18], c[:end, 3:18])
    assert np.array_equal(b[:end, 3:21], a[:end, 3:21])
    assert np.array_equal(b[:end, 30:32], a[:end, 30:32])
    assert np.array_equal(
        b[:end, 3], np.fromfile("max.pad" if r == "best" else "final0.pad", "u1", end)
    )
    for d in [new, Path(r + "b40uniform")]:
        assert np.array_equal(load(d)[:end], b[:end])
        assert (d / "oam.bin").read_bytes() == (new / "oam.bin").read_bytes()
        ppu = np.loadtxt(d / "ppu.csv", int, delimiter=",")
        assert ppu[:, 2].min() >= 241 and ppu[:, 2].max() <= 260
    early = set(range(1, 3706))
    assert frames(old, early) == frames(new, early)
    v = ids(new)
    lag = v[1:][(v[:-1] == v[1:]) & (v[1:] > 0) & (v[1:] < end)]
    stats = {
        "kill": end,
        "frame": int(b[end - 1, 1]) + 1,
        "ref_frame": int(c[end - 1, 1]) + 1,
        "repeats": lag.tolist(),
    }
    rom = Path("b40laser.nes").read_bytes()
    assert rom[pos(1, 0xA87C)] == 96
    tab = np.frombuffer(rom, "u1", 160, pos(4, 0x9F00)).reshape(10, 16)
    cells = [0, 1, 2, 4, 5, 6, 9, 10]
    samples = np.fromfile(new / "core.bin", "u1").reshape(-1, 18).astype(int)
    assert (new / "core.bin").read_bytes() == (
        Path(r + "b40uniform") / "core.bin"
    ).read_bytes()
    u = samples[:, 0] + 256 * samples[:, 1]
    mask = (u >= 4379) & (u < end)
    n = u[mask]
    assert set(n) == set(range(4379, end))
    phase = b[n - 2, 30] + 3 * b[n - 2, 31]
    assert np.array_equal(tab[phase][:, cells], samples[mask, 2:][:, cells])
    stats["core_updates"] = len(n)
    stats["flash_updates"] = int((phase >= 7).sum())
    oa, ob = oam(old), oam(new)

    def core(q):
        y, t, attr, x = q.transpose(2, 0, 1)
        return (
            np.isin(y, [113, 121, 129])
            & np.isin(x, [186, 194, 202])
            & (t >= 128)
            & (t <= 211)
            & (attr <= 3)
        )

    def helper(q):
        return ((q[:, :, 2] & 63) == 33) & (q[:, :, 0] < 239)

    band = slice(4377, end - 1)
    assert not core(ob[band]).any()
    count = core(oa[band]).sum(1)
    stats["maximum_removed"] = int(count.max())
    stats["core_sprites39"] = int(count.sum())
    stats["core_sprites40"] = 0
    for q, k in [(oa, "39"), (ob, "40")]:
        stats["bubble" + k] = int(helper(q[band]).sum())
        stats["at4560_" + k] = int(helper(q)[4559].sum())
    assert (b[band, 23] <= 252).all()
    src38 = Path("b38laser.nes").read_bytes()
    ch = decode(src38)
    t, pg, black, _ = poses(src38)
    tiles = ch[pg, t % 64]
    f = fields(src38)
    updates = set(range(4378, end))
    before, mid, after = [frames(d, updates) for d in [baseline, old, new]]
    counts = np.zeros(6, int)
    peak = (0, 0)
    for n in sorted(updates):
        i = n - 1
        k = (b[i, 18] + 1) % 157
        path, age = b[i, 27:29]
        if not 0 < age < 121:
            continue
        grid = f[path, age]
        im0, im1, im2 = [pixels(q[n]) for q in (before, mid, after)]
        total = 0
        filled = [0, 0]
        for y, x in np.argwhere((grid > 0) & ~black[k]):
            if y < 11:
                continue
            area = np.s_[8 * y : 8 * y + 8, 8 * x : 8 * x + 8]
            gap = (
                (ch[125, grid[y, x] - 192] > 0)
                & (tiles[k, y, x] == 0)
                & ~im0[area].any(2)
            )
            total += int(gap.sum())
            for j, pic in enumerate((im1, im2)):
                patch = pic[area]
                ink = (patch == [181, 49, 32]).all(2) | (patch == [228, 229, 148]).all(
                    2
                )
                filled[j] += int((ink & gap).sum())
        counts += [total, *filled, total > 0, filled[0] > 0, filled[1] > 0]
        peak = max(peak, (filled[1] - filled[0], n))
    stats["peak_gain"], stats["peak_update"] = peak
    # 緑に差し替えた壁の色が登場中や撃破演出中に残っていないことも見る。
    room = set(range(3707, end + 151))
    oldpics = frames(old, room)
    newpics = frames(new, room)
    assert oldpics.keys() == newpics.keys()
    extra = 0
    for n, png in newpics.items():
        if png == oldpics[n]:
            continue
        green = (pixels(png) == [56, 135, 0]).all(2)
        green[112:144, 184:216] = False
        if green.any():
            extra += int((green & ~(pixels(oldpics[n]) == [56, 135, 0]).all(2)).sum())
    stats["new_green_outside_core"] = extra
    assert extra == 0
    assert (
        counts[0] == bases[r]["gap_pixels"] and counts[1] == bases[r]["filled_pixels"]
    )
    stats.update(
        zip(
            [
                "gap_pixels",
                "filled39",
                "filled40",
                "gap_updates",
                "updates39",
                "updates40",
            ],
            counts.tolist(),
        )
    )
    return stats


if __name__ == "__main__":
    result = {}
    images = art()
    for tag in ["laser", "uniform"]:
        p = build(Path(f"b39{tag}.nes").read_bytes(), images)
        assert p == Path(f"b40{tag}.nes").read_bytes()
        result[tag] = hashlib.sha256(p).hexdigest()
    for r, end in [("best", 5477), ("base", 5786)]:
        result[r] = measure(r, end)
        print(r, result[r])
    (src / "results40.json").write_text(json.dumps(result, indent=2) + "\n", "utf8")
