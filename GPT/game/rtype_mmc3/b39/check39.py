"""入力・OAMの先行枠・実際に隙間を通った画素を確認する。"""

import hashlib
import io
import json
import struct
from pathlib import Path

import numpy as np
from build39 import bases, build, decode, fields, free, poses, src
from PIL import Image


def load(d):
    return np.loadtxt(d / "log.csv", int, delimiter=",")


def oam(d):
    return np.fromfile(d / "oam.bin", "u1").reshape(-1, 64, 4).astype(int)


def ids(d):
    return np.fromfile(d / "palette.bin", "<u2").reshape(6400, 19)[:, 0]


def frames(d, updates):
    last = 0
    result = {}
    with (d / "frames.bin").open("rb") as f:
        for n in ids(d):
            pic = f.read(struct.unpack("<I", f.read(4))[0])
            if last in updates and last not in result:
                result[last] = pic
            last = int(n)
    return result


def pixels(buf):
    return np.asarray(Image.open(io.BytesIO(buf)).convert("RGB"))


def measure(r, end):
    old = Path(r + "b38laser")
    new = Path(r + "b39laser")
    a, b = map(load, [old, new])
    assert len(b) >= end and np.array_equal(a[:end, 3:21], b[:end, 3:21])
    assert b[end - 2, 12] > 0 and b[end - 1, 12] == 0
    assert np.array_equal(
        b[:end, 3], np.fromfile("max.pad" if r == "best" else "final0.pad", "u1", end)
    )
    for tag in bases:
        d = Path(r + "b39" + tag)
        assert np.array_equal(load(d)[:end, :], b[:end, :])
        assert (d / "oam.bin").read_bytes() == (new / "oam.bin").read_bytes()
        ppu = np.loadtxt(d / "ppu.csv", int, delimiter=",")
        assert ppu[:, 2].min() >= 241 and ppu[:, 2].max() <= 260
    v = ids(new)
    lag = v[1:][(v[:-1] == v[1:]) & (v[1:] > 0) & (v[1:] < end)]
    stats = {"kill": end, "frame": int(b[end - 1, 1]) + 1, "repeats": lag.tolist()}
    oa, ob = oam(old), oam(new)
    for i in range(end):
        n = a[i, 23] // 4
        assert b[i, 23] >= a[i, 23] and b[i, 23] <= 252
        mask = (oa[i, :n, 1] == 247) | (oa[i, :n, 1] == 248)
        assert np.array_equal(oa[i, :n][~mask], ob[i, :n][~mask]), i
        assert np.all(np.isin(oa[i, :n][mask] ^ ob[i, :n][mask], [0, 32]))
        assert np.array_equal(
            oa[i, :n][mask][:, [0, 1, 3]], ob[i, :n][mask][:, [0, 1, 3]]
        )
    original = oa[3707 : end - 1]
    assert set(original[:, :, 1][original[:, :, 0] < 239]).isdisjoint(free)
    rom = Path("b39laser.nes").read_bytes()
    ch = decode(rom)
    t, pg, black, attr = poses(rom)
    assert np.all((attr[:, 29] & 3) == 3)
    tiles = ch[pg, t % 64]
    f = fields(rom)
    updates = set(range(4378, end))
    before = frames(old, updates)
    after = frames(new, updates)
    assert before.keys() == after.keys() == updates
    count = np.zeros(8, int)
    for n in sorted(updates):
        i = n - 1
        phase = (b[i, 18] + 1) % 157
        path, age = b[i, 27:29]
        im0 = pixels(before[n])
        im = pixels(after[n])
        face = (im0[:, :, 0] == 254) & (im0[:, :, 1] == 129) & (im0[:, :, 2] == 112)
        total = filled = 0
        if 0 < age < 121:
            grid = f[path, age]
            for y, x in np.argwhere((grid > 0) & ~black[phase]):
                if y < 11:
                    continue
                bubble = ch[125, grid[y, x] - 192] > 0
                area = np.s_[8 * y : 8 * y + 8, 8 * x : 8 * x + 8]
                gap = bubble & (tiles[phase, y, x] == 0) & ~im0[area].any(axis=2)
                total += int(gap.sum())
                patch = im[area]
                ink = (patch == [181, 49, 32]).all(2) | (patch == [228, 229, 148]).all(
                    2
                )
                filled += int((ink & gap).sum())
        eye = np.s_[96:112, 176:192]
        tip = [s for s in ob[i, a[i, 23] // 4 : b[i, 23] // 4] if s[2] == 3]
        visible = False
        if tip:
            ((y, idx, _, x),) = tip
            mask = ch[12 + (idx - 128) // 64, idx % 64] == 1
            region = np.s_[y + 1 : y + 9, x : x + 8]
            visible = bool(
                (
                    mask
                    & (im[region] == [107, 109, 0]).all(2)
                    & (im[region] != im0[region]).any(2)
                ).any()
            )
        count += [
            total,
            filled,
            total > 0,
            filled > 0,
            face[eye].sum(),
            ((im[eye] == [254, 129, 112]).all(axis=2)).sum(),
            bool(tip),
            visible,
        ]
    stats.update(
        zip(
            [
                "gap_pixels",
                "filled_pixels",
                "gap_updates",
                "filled_updates",
                "eye_pink38",
                "eye_pink39",
                "tip_registered",
                "tip_green_visible",
            ],
            count.tolist(),
        )
    )
    for d in (old, new):
        assert (d / "frames.bin").is_file()
    early = set(range(1, 3706))
    assert frames(old, early) == frames(new, early)
    assert np.array_equal(a[:end, 1], b[:end, 1])
    return stats


if __name__ == "__main__":
    result = {}
    for tag, sha in bases.items():
        raw = Path(f"b38{tag}.nes").read_bytes()
        assert hashlib.sha256(raw).hexdigest() == sha
        p = build(raw)
        assert p == Path(f"b39{tag}.nes").read_bytes()
        result[tag] = hashlib.sha256(p).hexdigest()
    for r, end in [("best", 5477), ("base", 5786)]:
        result[r] = measure(r, end)
        print(r, result[r])
    (src / "results39.json").write_text(json.dumps(result, indent=2) + "\n", "utf8")
